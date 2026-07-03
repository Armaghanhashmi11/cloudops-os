"""Deploy Application: a mock plan for shipping an app onto a previously
built (mock) infrastructure plan. Tailors its steps to whether the target
infrastructure includes Kubernetes or is a plain compute/load-balancer
setup — but never builds an image, pushes a registry, or applies anything
for real.
"""

from sqlmodel import Session

from app.models.app_deployment import AppDeploymentPlan, AppDeploymentPlanStatus
from app.models.infrastructure import InfrastructurePlan
from app.models.remediation import ActionRisk


def generate_plan(
    session: Session,
    workspace_id: int,
    infrastructure_plan_id: int | None,
    app_name: str,
    image: str,
    created_by: str,
) -> AppDeploymentPlan:
    infra_plan = session.get(InfrastructurePlan, infrastructure_plan_id) if infrastructure_plan_id else None
    has_kubernetes = bool(infra_plan and "kubernetes" in infra_plan.architecture)

    if infra_plan:
        target_summary = f"{infra_plan.provider.value} · {infra_plan.region} · {infra_plan.plan_name}"
    else:
        target_summary = "No infrastructure plan selected — targeting a generic mock environment"

    steps = [
        f"Build container image {image}",
        f"Push {image} to the container registry",
    ]
    if has_kubernetes:
        steps += [
            "Apply Kubernetes Deployment and Service manifests",
            "Roll out via the Ingress controller",
        ]
    else:
        steps += [
            "Update the Auto Scaling launch template with the new image/artifact",
            "Attach new instances to the load balancer target group",
        ]
    steps.append("Run post-deploy health checks against the app's readiness endpoint")

    monitoring_steps = [
        "Attach CloudWatch / Prometheus metrics for the new service",
        "Configure liveness and readiness probes" if has_kubernetes else "Configure ALB target group health check",
        "Enable centralized log shipping for the application",
    ]

    risk_level = ActionRisk.low
    if infra_plan and ("prod" in infra_plan.plan_name.lower() or "prod" in infra_plan.region.lower()):
        risk_level = ActionRisk.medium

    plan = AppDeploymentPlan(
        workspace_id=workspace_id,
        infrastructure_plan_id=infrastructure_plan_id,
        app_name=app_name,
        image=image,
        target_summary=target_summary,
        steps=steps,
        monitoring_steps=monitoring_steps,
        risk_level=risk_level,
        status=AppDeploymentPlanStatus.planned_not_created,
        created_by=created_by,
    )
    session.add(plan)
    session.commit()
    session.refresh(plan)
    return plan
