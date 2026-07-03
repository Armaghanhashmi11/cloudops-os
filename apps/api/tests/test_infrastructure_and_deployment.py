"""Tests for Build Infrastructure and Deploy Application — both are
generation + review only, always land at (or transition from)
`planned_not_created`, and never create real resources."""


def test_infrastructure_plan_generation_and_review_flow(client):
    resp = client.post(
        "/api/infrastructure-plans",
        json={
            "prompt": (
                "Create an AWS production environment in eu-central-1 with VPC, 2 public subnets, "
                "2 private subnets, ALB, EC2 Auto Scaling group, RDS database, S3 bucket, "
                "CloudWatch monitoring, and EKS cluster."
            ),
            "provider": "aws",
            "region": "eu-central-1",
            "created_by": "local-user",
        },
    )
    assert resp.status_code == 201
    plan = resp.json()
    assert plan["status"] == "planned_not_created"
    assert "load_balancer" in plan["architecture"]
    assert "database" in plan["architecture"]
    assert "kubernetes" in plan["architecture"]
    assert plan["estimated_cost_monthly_usd"] > 0
    assert "Create EKS cluster" in plan["console_steps"]
    assert any("simulated" in w.lower() for w in plan["security_warnings"])
    assert plan["kubernetes_yaml"] is not None

    decided = client.post(
        f"/api/infrastructure-plans/{plan['id']}/decision",
        json={"decided_by": "admin", "approve": True},
    ).json()
    assert decided["status"] == "approved_not_created"


def test_infrastructure_plan_placeholder_console_flow_for_azure(client):
    plan = client.post(
        "/api/infrastructure-plans",
        json={"prompt": "Create a virtual network with a VM", "provider": "azure", "region": "westeurope"},
    ).json()
    assert "Open Azure Portal" in plan["console_steps"]


def test_infrastructure_has_no_apply_endpoint(client):
    paths = client.get("/openapi.json").json()["paths"]
    assert not any("apply" in path for path in paths)


def test_app_deployment_plan_targets_infrastructure_plan(client):
    infra = client.post(
        "/api/infrastructure-plans",
        json={"prompt": "Create an EKS cluster", "provider": "aws", "region": "eu-central-1"},
    ).json()

    resp = client.post(
        "/api/app-deployment-plans",
        json={"infrastructure_plan_id": infra["id"], "app_name": "checkout", "image": "checkout:1.0.0"},
    )
    assert resp.status_code == 201
    plan = resp.json()
    assert plan["status"] == "planned_not_created"
    assert any("kubernetes" in s.lower() or "manifest" in s.lower() for s in plan["steps"])

    decided = client.post(
        f"/api/app-deployment-plans/{plan['id']}/decision",
        json={"decided_by": "oncall-lead", "approve": False},
    ).json()
    assert decided["status"] == "rejected"


def test_app_deployment_without_infrastructure_target_still_plans(client):
    resp = client.post(
        "/api/app-deployment-plans",
        json={"app_name": "standalone", "image": "standalone:latest"},
    )
    assert resp.status_code == 201
    plan = resp.json()
    assert plan["infrastructure_plan_id"] is None
    assert plan["status"] == "planned_not_created"
