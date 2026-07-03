# Phase-by-Phase Roadmap

## Rule

Do not build all phases at once. Build the platform in controlled phases. Every phase must be production-minded, secure, testable, and useful by itself.

---

## Phase 0: Product Foundation and Repo Setup

### Goal

Create a professional project structure, documentation, local development setup, and basic UI/backend skeleton.

### Deliverables

- Monorepo or clean multi-service repo.
- Backend API service.
- Frontend dashboard.
- Database setup.
- Auth placeholder.
- Environment configuration.
- Logging framework.
- Basic audit log model.
- Clear README.

### Recommended Stack

- Frontend: Next.js + TypeScript + Tailwind CSS
- Backend: FastAPI + Python
- Database: PostgreSQL
- Queue: Redis + Celery or RQ
- AI layer: provider abstraction for OpenAI/Claude/local model later
- Cloud SDKs: boto3 for AWS, Kubernetes Python client
- Deployment: Docker Compose for local development

---

## Phase 1: Read-Only AI SRE Investigator MVP

### Goal

Build the first serious professional MVP: a read-only investigation platform that can analyze AWS and Kubernetes state and produce a root-cause-style incident report.

### Features

- Connect AWS using read-only credentials or role.
- Connect Kubernetes using read-only kubeconfig/service account.
- Fetch AWS EC2, ALB, ASG, RDS, Lambda, CloudWatch, Route53, Security Groups basic status.
- Fetch Kubernetes namespaces, deployments, pods, events, services, ingress, logs.
- Ask natural language questions.
- Generate an incident investigation report.
- Show evidence, affected services, likely root cause, confidence score, and next steps.

### Example Questions

- Why is production unhealthy?
- Why are pods restarting?
- Why is the load balancer returning 5xx?
- What changed recently?
- Why is latency high?
- Which service is most likely causing the issue?

### Strict Limits

- Read-only only.
- No changes to infrastructure.
- No command execution on servers.
- No Terraform apply.
- No Kubernetes restart/scale/rollback.

---

## Phase 2: Incident Timeline and Correlation Engine

### Goal

Make investigation more professional by building a timeline engine that correlates cloud events, Kubernetes events, logs, metrics, and deployments.

### Features

- Incident timeline view.
- Recent deployment detection.
- Kubernetes event correlation.
- CloudWatch metric spike detection.
- ALB 4xx/5xx correlation.
- Pod restart and CrashLoopBackOff analysis.
- Compare current state with previous known healthy state.
- Confidence-based root cause summary.

### Output Example

- 13:02 — GitHub deployment completed.
- 13:05 — New pods started.
- 13:07 — Readiness probe failures began.
- 13:09 — ALB target health dropped.
- 13:10 — 5xx errors increased.
- Likely root cause: deployment introduced failing readiness path or environment misconfiguration.

---

## Phase 3: Safe Remediation Planner

### Goal

Generate safe remediation plans without executing them.

### Features

- Suggest rollback.
- Suggest scaling replicas.
- Suggest restarting deployment.
- Suggest fixing security group rule.
- Suggest increasing disk space.
- Suggest clearing old Docker logs.
- Suggest database connection pool tuning.
- Show exact commands/IaC changes.
- Show blast radius and risk level.
- Require human approval for any execution.

### Important

At this phase the system only prepares a plan. It must not apply the plan automatically.

---

## Phase 4: Approval-Based Controlled Execution

### Goal

Allow the platform to execute only approved low-risk remediation actions.

### Features

- Approval workflow.
- RBAC.
- Audit logs.
- Dry run before execution.
- Rollback instructions.
- Restricted command/action registry.
- Execution logs.

### Allowed Example Actions

- Restart Kubernetes deployment.
- Scale Kubernetes deployment.
- Roll back to previous Kubernetes deployment revision.
- Re-run failed CI/CD job.
- Trigger approved Terraform plan only after review.

### Blocked by Default

- Delete database.
- Delete S3 bucket.
- Open all inbound traffic to 0.0.0.0/0.
- Terminate production instances.
- Disable backups.
- Disable logging/monitoring.
- Delete Kubernetes namespace.

---

## Phase 5: Deployment Intelligence and CI/CD Integration

### Goal

Connect incidents to deployments and make release operations safer.

### Features

- GitHub/GitLab/Jenkins integration.
- Deployment history.
- Failed pipeline analysis.
- Release risk summary.
- Post-deployment health checks.
- Auto-generated release incident report.
- Rollback recommendation.

---

## Phase 6: Infrastructure Automation with Terraform

### Goal

Add prompt-to-infrastructure and infrastructure change automation for professional users.

### Features

- Generate Terraform modules from approved requirements.
- Run terraform fmt/validate/plan.
- Produce cost and security warnings.
- Require approval before apply.
- Store generated IaC in Git.
- Create pull requests instead of direct apply.
- Detect drift.

### Professional Flow

Prompt -> requirements extraction -> architecture plan -> Terraform code -> validation -> plan -> PR -> review -> approval -> apply.

---

## Phase 7: Multi-Cloud Expansion

### Goal

Expand from AWS/Kubernetes to Azure and GCP.

### Azure Features

- Resource Groups
- VNets
- VMs
- AKS
- Azure Monitor
- Azure DevOps
- Application Gateway

### GCP Features

- VPC
- Compute Engine
- GKE
- Cloud Run
- Cloud Logging
- Cloud Monitoring

---

## Phase 8: Enterprise and Funding-Ready Version

### Goal

Make the platform serious for companies, pilots, funding, accelerators, and cloud provider partnerships.

### Features

- Self-hosted deployment.
- Private cloud deployment.
- SSO/SAML/OIDC.
- RBAC.
- Tenant isolation.
- Audit logs.
- Policy engine.
- Compliance reports.
- Marketplace packaging for AWS/Azure/GCP.
- Security review documentation.
- SOC2/GDPR-aware architecture.
