"""Build Infrastructure: turns a natural-language prompt into a structured,
provider-specific architecture plan — network, compute, load balancer,
database, storage, Kubernetes, IAM/security, monitoring — plus a cost
estimate, security warnings, a diagram, console-style steps, mock Terraform,
mock Kubernetes YAML, and mock CLI commands.

This module never talks to a real cloud API. Every plan is produced from
keyword matching against the prompt and static templates, and every plan is
created with status `planned_not_created`. There is no code path anywhere
in this platform that provisions real infrastructure.
"""

import re

from sqlmodel import Session

from app.models.infrastructure import CloudProvider, InfrastructurePlan, InfrastructurePlanStatus
from app.models.remediation import ActionRisk

_K8S_TEMPLATE = """apiVersion: apps/v1
kind: Deployment
metadata:
  name: {name}
  labels:
    app: {name}
spec:
  replicas: 3
  selector:
    matchLabels:
      app: {name}
  template:
    metadata:
      labels:
        app: {name}
    spec:
      containers:
        - name: {name}
          image: {name}:latest
          ports:
            - containerPort: 8080
---
apiVersion: v1
kind: Service
metadata:
  name: {name}
spec:
  selector:
    app: {name}
  ports:
    - port: 80
      targetPort: 8080
  type: ClusterIP
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: {name}
spec:
  rules:
    - http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: {name}
                port:
                  number: 80
"""

# Per-layer mock Terraform blocks, keyed by architecture section then
# provider. Falls back to the AWS block when a provider-specific one is not
# modeled yet — the point is an illustrative, review-only artifact, not a
# production-grade module for every cloud.
_TERRAFORM_BLOCKS: dict[str, dict[CloudProvider, str]] = {
    "network": {
        CloudProvider.aws: 'resource "aws_vpc" "main" {\n  cidr_block           = "10.0.0.0/16"\n  enable_dns_support   = true\n}\n',
        CloudProvider.azure: 'resource "azurerm_virtual_network" "main" {\n  address_space       = ["10.0.0.0/16"]\n  location            = var.location\n}\n',
        CloudProvider.gcp: 'resource "google_compute_network" "main" {\n  auto_create_subnetworks = false\n}\n',
    },
    "iam_security": {
        CloudProvider.aws: 'resource "aws_security_group" "app" {\n  name   = "app-sg"\n  vpc_id = aws_vpc.main.id\n}\n',
        CloudProvider.azure: 'resource "azurerm_network_security_group" "app" {\n  name                = "app-nsg"\n  location            = var.location\n}\n',
        CloudProvider.gcp: 'resource "google_compute_firewall" "app" {\n  name    = "app-fw"\n  network = google_compute_network.main.name\n}\n',
    },
    "load_balancer": {
        CloudProvider.aws: 'resource "aws_lb" "app" {\n  name               = "app-alb"\n  load_balancer_type = "application"\n  internal           = false\n}\n',
        CloudProvider.azure: 'resource "azurerm_lb" "app" {\n  name     = "app-lb"\n  location = var.location\n  sku      = "Standard"\n}\n',
        CloudProvider.gcp: 'resource "google_compute_forwarding_rule" "app" {\n  name = "app-lb"\n}\n',
    },
    "compute": {
        CloudProvider.aws: 'resource "aws_autoscaling_group" "app" {\n  name     = "app-asg"\n  min_size = 2\n  max_size = 6\n}\n',
        CloudProvider.azure: 'resource "azurerm_linux_virtual_machine_scale_set" "app" {\n  name     = "app-vmss"\n  sku      = "Standard_B2s"\n  instances = 2\n}\n',
        CloudProvider.gcp: 'resource "google_compute_instance_group_manager" "app" {\n  name               = "app-mig"\n  base_instance_name = "app"\n  target_size        = 2\n}\n',
    },
    "database": {
        CloudProvider.aws: 'resource "aws_db_instance" "app" {\n  engine            = "postgres"\n  instance_class    = "db.t3.medium"\n  multi_az          = true\n  storage_encrypted = true\n}\n',
        CloudProvider.azure: 'resource "azurerm_postgresql_flexible_server" "app" {\n  name     = "app-db"\n  sku_name = "GP_Standard_D2s_v3"\n}\n',
        CloudProvider.gcp: 'resource "google_sql_database_instance" "app" {\n  name             = "app-db"\n  database_version = "POSTGRES_15"\n}\n',
    },
    "storage": {
        CloudProvider.aws: 'resource "aws_s3_bucket" "app" {\n  bucket = "app-artifacts"\n}\n\nresource "aws_s3_bucket_public_access_block" "app" {\n  bucket                  = aws_s3_bucket.app.id\n  block_public_acls       = true\n  block_public_policy     = true\n}\n',
        CloudProvider.azure: 'resource "azurerm_storage_account" "app" {\n  name                     = "appartifacts"\n  account_replication_type = "GRS"\n}\n',
        CloudProvider.gcp: 'resource "google_storage_bucket" "app" {\n  name                        = "app-artifacts"\n  uniform_bucket_level_access = true\n}\n',
    },
    "monitoring": {
        CloudProvider.aws: 'resource "aws_cloudwatch_metric_alarm" "high_cpu" {\n  alarm_name          = "high-cpu"\n  metric_name         = "CPUUtilization"\n  comparison_operator = "GreaterThanThreshold"\n}\n',
        CloudProvider.azure: 'resource "azurerm_monitor_metric_alert" "high_cpu" {\n  name     = "high-cpu"\n  scopes   = [azurerm_linux_virtual_machine_scale_set.app.id]\n}\n',
        CloudProvider.gcp: 'resource "google_monitoring_alert_policy" "high_cpu" {\n  display_name = "high-cpu"\n}\n',
    },
    "kubernetes": {
        CloudProvider.aws: 'resource "aws_eks_cluster" "app" {\n  name     = "app-cluster"\n  role_arn = aws_iam_role.eks.arn\n}\n',
        CloudProvider.azure: 'resource "azurerm_kubernetes_cluster" "app" {\n  name                = "app-cluster"\n  default_node_pool {\n    node_count = 3\n  }\n}\n',
        CloudProvider.gcp: 'resource "google_container_cluster" "app" {\n  name               = "app-cluster"\n  initial_node_count = 3\n}\n',
    },
}

_CONSOLE_STEPS_PLACEHOLDER: dict[CloudProvider, list[str]] = {
    CloudProvider.azure: [
        "Open Azure Portal",
        "Create a Resource Group",
        "Create a Virtual Network and subnets",
        "Create Network Security Groups",
        "Create a Virtual Machine Scale Set or App Service",
        "Create an Azure Load Balancer / Application Gateway",
        "Provision an Azure Database (PostgreSQL/SQL)",
        "Enable Azure Monitor and Log Analytics",
        "Create an AKS cluster if requested",
        "Placeholder flow — full Azure console steps are not yet modeled in this build.",
    ],
    CloudProvider.gcp: [
        "Open Google Cloud Console",
        "Create or select a Project",
        "Create a VPC network and subnets",
        "Create firewall rules",
        "Create a Managed Instance Group or Compute Engine VM",
        "Create a Cloud Load Balancer",
        "Provision a Cloud SQL instance",
        "Enable Cloud Monitoring and Logging",
        "Create a GKE cluster if requested",
        "Placeholder flow — full GCP console steps are not yet modeled in this build.",
    ],
    CloudProvider.kubernetes: [
        "Open the cluster dashboard (kubectl / Lens / cloud console)",
        "Create a namespace",
        "Apply the Deployment and Service manifests",
        "Configure an Ingress or LoadBalancer Service",
        "Attach a PersistentVolumeClaim if storage is required",
        "Enable metrics-server / Prometheus for monitoring",
    ],
    CloudProvider.local_kubernetes: [
        "Open your local cluster dashboard (kind / minikube / Docker Desktop)",
        "Create a namespace",
        "Apply the Deployment and Service manifests",
        "Expose the service via a NodePort or port-forward",
        "Enable metrics-server for local monitoring",
    ],
}


def _slug(prompt: str) -> str:
    words = re.findall(r"[a-z0-9]+", prompt.lower())[:5]
    return "-".join(words) or "infrastructure-plan"


def _any(lowered: str, *keywords: str) -> bool:
    return any(keyword in lowered for keyword in keywords)


def _build_terraform(provider: CloudProvider, sections: list[str]) -> str:
    if provider in (CloudProvider.kubernetes, CloudProvider.local_kubernetes):
        return (
            "# Terraform is not the primary tool for a pure Kubernetes workload in this build.\n"
            "# See the Kubernetes YAML tab for the generated manifests.\n"
        )

    header = f"# [MOCK] Generated Terraform for {provider.value} — review only, never applied by this platform.\n\n"
    blocks = []
    for section in sections:
        block_map = _TERRAFORM_BLOCKS.get(section)
        if not block_map:
            continue
        blocks.append(block_map.get(provider) or block_map[CloudProvider.aws])
    if not blocks:
        blocks.append("# No matching resources were generated from this prompt.\n")
    return header + "\n".join(blocks)


def generate_plan(
    session: Session,
    workspace_id: int,
    prompt: str,
    provider: CloudProvider,
    region: str,
    created_by: str,
) -> InfrastructurePlan:
    lowered = prompt.lower()

    has_public_subnet = _any(lowered, "public subnet")
    has_private_subnet = _any(lowered, "private subnet")
    has_network = _any(lowered, "vpc", "network", "subnet") or not has_public_subnet
    has_lb = _any(lowered, "alb", "load balancer", "elb", "application gateway")
    has_compute = _any(lowered, "ec2", "auto scaling", "asg", "instance", "vm", "compute", "virtual machine")
    has_database = _any(lowered, "rds", "database", "db", "postgres", "mysql", "sql")
    has_storage = _any(lowered, "s3", "bucket", "storage", "blob")
    has_monitoring = _any(lowered, "cloudwatch", "monitoring", "observability") or _any(lowered, "logs", "metrics")
    has_kubernetes = _any(lowered, "eks", "aks", "gke", "kubernetes", "k8s", "cluster") or provider in (
        CloudProvider.kubernetes,
        CloudProvider.local_kubernetes,
    )
    has_iam = _any(lowered, "iam", "security group", "role", "policy") or has_compute or has_database

    architecture: dict[str, list[str]] = {}
    cost = 0.0
    security_warnings: list[str] = []
    deployment_steps: list[str] = []
    aws_console_steps: list[str] = []
    cli_commands: list[str] = []
    network_chain: list[str] = []
    kubernetes_chain: list[str] | None = None
    kubernetes_yaml: str | None = None

    if has_network:
        subnets = []
        if has_public_subnet or not has_private_subnet:
            subnets.append("2 public subnets")
        if has_private_subnet:
            subnets.append("2 private subnets")
        architecture["network"] = [f"VPC in {region}", *subnets, "Internet gateway", "Route tables"]
        deployment_steps += ["Create VPC", "Create public/private subnets", "Attach internet gateway", "Configure route tables"]
        aws_console_steps += ["Open VPC console", "Create VPC", "Create public/private subnets", "Attach internet gateway", "Configure route tables"]
        cli_commands.append(f"aws ec2 create-vpc --cidr-block 10.0.0.0/16 --region {region}")
        network_chain.append("Internet")
        if has_private_subnet:
            security_warnings.append("Private subnets need a NAT gateway for outbound internet access — add one explicitly.")

    if has_iam:
        architecture["iam_security"] = ["Security groups scoped to required ports only", "IAM roles with least-privilege policies"]
        deployment_steps.append("Create security groups")
        aws_console_steps.append("Create security groups")
        security_warnings.append("Review security group ingress before use — never open 0.0.0.0/0 except the load balancer's public listener.")

    if has_lb:
        architecture["load_balancer"] = ["Application Load Balancer (public)", "HTTPS listener", "Target group with health checks"]
        cost += 22
        deployment_steps += ["Create ALB", "Attach target group"]
        aws_console_steps += ["Create ALB", "Attach target group"]
        cli_commands.append("aws elbv2 create-load-balancer --name app-alb --type application")
        network_chain.append("Load Balancer")
        network_chain.append("Public Subnet")

    if has_compute:
        architecture["compute"] = ["EC2 Auto Scaling group (min 2, max 6)", "t3.medium instances", "Encrypted root volumes"]
        cost += 60
        deployment_steps.append("Launch EC2 Auto Scaling group")
        aws_console_steps.append("Launch EC2")
        cli_commands.append("aws autoscaling create-auto-scaling-group --auto-scaling-group-name app-asg --min-size 2 --max-size 6")
        if "Public Subnet" not in network_chain:
            network_chain.append("Public Subnet")
        network_chain.append("EC2 / App")

    if has_database:
        architecture["database"] = ["RDS PostgreSQL (Multi-AZ)", "Automated backups, 7-day retention", "Encrypted storage"]
        cost += 90
        deployment_steps.append("Configure RDS")
        aws_console_steps.append("Configure RDS")
        cli_commands.append("aws rds create-db-instance --db-instance-identifier app-db --engine postgres --multi-az")
        security_warnings.append("RDS must stay private — no public accessibility, restrictive security group only.")
        if has_private_subnet:
            network_chain.append("Private Subnet")
        network_chain.append("Database")

    if has_storage:
        architecture["storage"] = ["S3 bucket (versioned, encrypted)", "Public access blocked"]
        cost += 8
        deployment_steps.append("Create S3 bucket")
        aws_console_steps.append("Create S3 bucket")
        cli_commands.append(f"aws s3api create-bucket --bucket app-artifacts --region {region}")

    if has_monitoring:
        architecture["monitoring"] = ["CloudWatch dashboards", "CloudWatch alarms (CPU, latency, 5xx)", "Log groups, 30-day retention"]
        cost += 15
        deployment_steps.append("Configure CloudWatch")
        aws_console_steps.append("Configure CloudWatch")
        cli_commands.append("aws cloudwatch put-metric-alarm --alarm-name high-cpu --metric-name CPUUtilization")

    if has_kubernetes:
        architecture["kubernetes"] = ["Managed Kubernetes cluster (3 nodes)", "Cluster autoscaler", "Ingress controller"]
        cost += 73
        deployment_steps.append("Create Kubernetes cluster")
        aws_console_steps.append("Create EKS cluster")
        cli_commands.append(
            "eksctl create cluster --name app-cluster --nodes 3" if provider == CloudProvider.aws else "kubectl config current-context"
        )
        kubernetes_chain = ["Cluster", "Nodes", "Pods", "Service", "Ingress"]
        node_name = re.sub(r"[^a-z0-9]", "", _slug(prompt))[:20] or "app"
        kubernetes_yaml = _K8S_TEMPLATE.format(name=node_name)

    if not architecture:
        architecture["network"] = [f"VPC in {region}", "2 public subnets"]
        deployment_steps = ["Create VPC", "Create public subnets"]
        aws_console_steps = ["Open VPC console", "Create VPC", "Create public subnets"]
        security_warnings.append("The prompt didn't match a specific resource — a minimal VPC-only plan was generated. Refine the prompt for more detail.")
        network_chain = ["Internet", "Public Subnet"]

    security_warnings.append("This is a simulated plan only. No AWS/Azure/GCP/Kubernetes resources have been created.")

    risk_level = ActionRisk.low
    if has_compute or has_lb:
        risk_level = ActionRisk.medium
    if has_database or has_kubernetes:
        risk_level = ActionRisk.high

    console_steps = aws_console_steps if provider == CloudProvider.aws else _CONSOLE_STEPS_PLACEHOLDER[provider]
    terraform_code = _build_terraform(provider, list(architecture.keys()))
    cli_commands.append("terraform plan  # review only — this build never runs terraform apply")

    plan = InfrastructurePlan(
        workspace_id=workspace_id,
        prompt=prompt,
        provider=provider,
        region=region,
        plan_name=f"{_slug(prompt)}-{region}",
        architecture=architecture,
        diagram={"network_chain": network_chain or ["Internet"], "kubernetes_chain": kubernetes_chain},
        estimated_cost_monthly_usd=round(cost, 2),
        risk_level=risk_level,
        security_warnings=security_warnings,
        deployment_steps=deployment_steps,
        console_steps=console_steps,
        terraform_code=terraform_code,
        kubernetes_yaml=kubernetes_yaml,
        cli_commands=cli_commands,
        status=InfrastructurePlanStatus.planned_not_created,
        created_by=created_by,
    )
    session.add(plan)
    session.commit()
    session.refresh(plan)
    return plan
