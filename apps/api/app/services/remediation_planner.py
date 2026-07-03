"""Phase 3: Safe remediation planner.

Turns an incident report + its evidence into a structured remediation plan:
ordered actions with exact commands, risk level, blast radius, and a
rollback plan for each. The planner only *proposes*. Nothing here executes
anything — execution (Phase 4) is a separate, approval-gated, allow-listed,
and in this build fully simulated step.
"""

from sqlmodel import Session, select

from app.models.evidence import EvidenceItem
from app.models.remediation import ActionRisk, PlanStatus, RemediationAction, RemediationPlan
from app.models.report import IncidentReport
from app.safety.policies import is_action_allowed


def _evidence_text(evidence: list[EvidenceItem]) -> str:
    return " | ".join(f"{e.title}: {e.summary}" for e in evidence).lower()


def _deployment_config_actions() -> list[dict]:
    return [
        {
            "action_type": "manual",
            "title": "Verify database connection configuration",
            "description": (
                "Compare DB_HOST / connection string and secret values between the current and "
                "previous deployment revisions. Evidence shows the configured value changed."
            ),
            "command": "kubectl -n production get deploy api -o yaml | grep -A2 DB_HOST",
            "target_resource": "deploy/api (namespace: production)",
            "risk": ActionRisk.low,
            "blast_radius": "None — read-only inspection.",
            "rollback_plan": "Not applicable (no change made).",
        },
        {
            "action_type": "rollback_deployment",
            "title": "Roll back to the previous stable revision",
            "description": (
                "If the configuration issue cannot be corrected quickly, roll the 'api' "
                "deployment back to the last revision that passed readiness checks."
            ),
            "command": "kubectl -n production rollout undo deployment/api",
            "target_resource": "deploy/api (namespace: production)",
            "risk": ActionRisk.medium,
            "blast_radius": "Single deployment in the 'production' namespace; brief pod churn during rollout.",
            "rollback_plan": "Re-apply the newer revision with 'kubectl rollout undo --to-revision=<n>' once fixed.",
        },
        {
            "action_type": "restart_deployment",
            "title": "Restart the deployment after configuration is fixed",
            "description": (
                "Only after the connection configuration is corrected, restart the deployment so "
                "all pods pick up the fixed configuration. Restarting before the fix will not help."
            ),
            "command": "kubectl -n production rollout restart deployment/api",
            "target_resource": "deploy/api (namespace: production)",
            "risk": ActionRisk.low,
            "blast_radius": "Single deployment; rolling restart keeps replicas serving during the operation.",
            "rollback_plan": "No rollback needed; restart is non-destructive. Roll back the deployment if symptoms return.",
        },
    ]


def _cpu_saturation_actions() -> list[dict]:
    return [
        {
            "action_type": "manual",
            "title": "Review Auto Scaling policy and cooldown",
            "description": (
                "The ASG did not scale out despite sustained high CPU. Review scaling policy "
                "thresholds and cooldown settings before changing capacity."
            ),
            "command": "aws autoscaling describe-policies --auto-scaling-group-name asg-app-prod",
            "target_resource": "asg-app-prod",
            "risk": ActionRisk.low,
            "blast_radius": "None — read-only inspection.",
            "rollback_plan": "Not applicable (no change made).",
        },
        {
            "action_type": "scale_deployment",
            "title": "Scale out the saturated workload",
            "description": "Add replicas to relieve CPU pressure while the underlying cause is profiled.",
            "command": "kubectl -n production scale deployment/worker --replicas=4",
            "target_resource": "deploy/worker (namespace: production)",
            "risk": ActionRisk.medium,
            "blast_radius": "One deployment; increases cluster resource consumption and cost.",
            "rollback_plan": "Scale back to the previous replica count: 'kubectl scale deployment/worker --replicas=2'.",
        },
    ]


def _generic_actions() -> list[dict]:
    return [
        {
            "action_type": "manual",
            "title": "Manually review flagged resources",
            "description": (
                "Evidence did not match a known remediation pattern with enough confidence to "
                "propose specific commands. Review the warning/critical evidence items manually."
            ),
            "command": None,
            "target_resource": "See evidence list on the incident report",
            "risk": ActionRisk.low,
            "blast_radius": "None — investigation only.",
            "rollback_plan": "Not applicable (no change made).",
        },
    ]


def create_plan(session: Session, report: IncidentReport) -> RemediationPlan:
    evidence = session.exec(
        select(EvidenceItem).where(EvidenceItem.investigation_id == report.investigation_id)
    ).all()
    blob = _evidence_text(evidence)

    if "connection" in blob and ("timed out" in blob or "timeout" in blob) and "rolled out" in blob:
        action_specs = _deployment_config_actions()
        overall_risk = ActionRisk.medium
    elif "cpu" in blob and ("sustained" in blob or "near limit" in blob):
        action_specs = _cpu_saturation_actions()
        overall_risk = ActionRisk.medium
    else:
        action_specs = _generic_actions()
        overall_risk = ActionRisk.low

    plan = RemediationPlan(
        investigation_id=report.investigation_id,
        title=f"Remediation plan: {report.title}",
        problem_summary=report.executive_summary,
        status=PlanStatus.proposed,
        overall_risk=overall_risk,
    )
    session.add(plan)
    session.commit()
    session.refresh(plan)

    for order, spec in enumerate(action_specs):
        session.add(
            RemediationAction(
                plan_id=plan.id,
                order=order,
                executable=is_action_allowed(spec["action_type"]),
                **spec,
            )
        )
    session.commit()
    return plan
