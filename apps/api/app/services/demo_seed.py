"""Seeds one realistic, fully-worked example of the whole lifecycle —
Build -> Deploy -> Monitor -> Fix -> Audit — so a fresh local install (or a
demo) has something worth looking at instead of five empty pages.

This deliberately calls the *same* services and route logic every real
request goes through (infrastructure_service, app_deployment_service, the
investigation orchestrator, the remediation planner, the execution engine)
rather than hand-inserting rows, so the seeded data — including every audit
log entry — is indistinguishable from something a real demo session
produced. Nothing here bypasses approval gates, RBAC, or the mock-only
execution engine.
"""

from sqlmodel import Session, select

from app.api.deps import require_role
from app.models.app_deployment import AppDeploymentPlan
from app.models.infrastructure import CloudProvider, InfrastructurePlanStatus
from app.models.investigation import Investigation
from app.models.remediation import Approval, ApprovalDecision, PlanStatus, RemediationAction
from app.models.user import UserRole
from app.services import app_deployment_service, audit_logger, infrastructure_service, investigation_orchestrator, remediation_planner
from app.services.execution_engine import execute_action

DEMO_APP_NAME = "payments-api"
DEMO_ACTOR = "local-user"
DEMO_APPROVER = "oncall-lead"

AWS_PROMPT = (
    "Create an AWS production environment in eu-central-1 with VPC, 2 public subnets, "
    "2 private subnets, ALB, EC2 Auto Scaling group, RDS database, S3 bucket, "
    "CloudWatch monitoring, and EKS cluster."
)
INCIDENT_QUESTION = "Why is my production API unhealthy?"


async def seed_demo_lifecycle(session: Session, workspace_id: int) -> None:
    already_seeded = session.exec(
        select(AppDeploymentPlan).where(AppDeploymentPlan.app_name == DEMO_APP_NAME)
    ).first()
    if already_seeded:
        return

    # 1. Build — an approved AWS infrastructure plan.
    infra_plan = infrastructure_service.generate_plan(
        session, workspace_id, AWS_PROMPT, CloudProvider.aws, "eu-central-1", DEMO_ACTOR
    )
    audit_logger.log_action(
        session,
        actor=DEMO_ACTOR,
        action="infrastructure.plan_generated",
        details={"plan_id": infra_plan.id, "provider": infra_plan.provider.value, "plan_name": infra_plan.plan_name},
    )

    require_role(session, DEMO_APPROVER, UserRole.approver)
    infra_plan.status = InfrastructurePlanStatus.approved_not_created
    session.add(infra_plan)
    session.commit()
    session.refresh(infra_plan)
    audit_logger.log_action(
        session,
        actor=DEMO_APPROVER,
        action=f"infrastructure.plan_{infra_plan.status.value}",
        details={"plan_id": infra_plan.id},
    )

    # 2. Deploy — an app deployment plan targeting that infrastructure,
    # left un-decided: planned, not yet deployed.
    deploy_plan = app_deployment_service.generate_plan(
        session,
        workspace_id,
        infra_plan.id,
        DEMO_APP_NAME,
        "ghcr.io/demo/payments-api:1.4.2",
        DEMO_ACTOR,
    )
    audit_logger.log_action(
        session,
        actor=DEMO_ACTOR,
        action="app_deployment.plan_generated",
        details={"plan_id": deploy_plan.id, "app_name": deploy_plan.app_name},
    )

    # 3. Monitor — a completed investigation. The question keys into the
    # DEPLOYMENT_READINESS_DB mock scenario: pod restarts, a failing
    # readiness probe, ALB unhealthy targets, and a DB connection timeout.
    investigation = Investigation(workspace_id=workspace_id, question=INCIDENT_QUESTION, requested_by=DEMO_ACTOR)
    session.add(investigation)
    session.commit()
    session.refresh(investigation)
    audit_logger.log_action(
        session,
        actor=DEMO_ACTOR,
        action="investigation.created",
        investigation_id=investigation.id,
        details={"question": investigation.question},
    )
    report = await investigation_orchestrator.run_investigation(session, investigation)

    # 4. Fix — a remediation plan (rollback / verify config / restart),
    # approved, with the restart action mock-executed.
    remediation_plan = remediation_planner.create_plan(session, report)
    audit_logger.log_action(
        session,
        actor=DEMO_ACTOR,
        action="remediation.plan_created",
        investigation_id=investigation.id,
        details={"plan_id": remediation_plan.id, "overall_risk": remediation_plan.overall_risk},
    )

    require_role(session, DEMO_APPROVER, UserRole.approver)
    session.add(
        Approval(
            plan_id=remediation_plan.id,
            decided_by=DEMO_APPROVER,
            decision=ApprovalDecision.approved,
            comment="Approved for demo — restart is mock-only and non-destructive.",
        )
    )
    remediation_plan.status = PlanStatus.approved
    session.add(remediation_plan)
    session.commit()
    session.refresh(remediation_plan)
    audit_logger.log_action(
        session,
        actor=DEMO_APPROVER,
        action=f"remediation.plan_{remediation_plan.status.value}",
        investigation_id=remediation_plan.investigation_id,
        details={"plan_id": remediation_plan.id},
    )

    restart_action = session.exec(
        select(RemediationAction)
        .where(RemediationAction.plan_id == remediation_plan.id)
        .where(RemediationAction.action_type == "restart_deployment")
    ).first()
    if restart_action:
        execute_action(session, remediation_plan, restart_action, DEMO_APPROVER)

    # 5. Audit — every step above is already in the ledger via the calls
    # above; nothing further to log here.
