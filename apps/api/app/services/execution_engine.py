"""Phase 4: approval-gated, allow-listed, SIMULATED execution engine.

Execution rules, enforced in order:

1. EXECUTION_MODE is hard-locked to "mock" — `assert_mock_execution()`
   raises if anyone edits it. The engine never shells out and never calls
   cloud or Kubernetes APIs.
2. The plan must have an explicit human approval (Phase 4 approval
   workflow) from a user with the approver/admin role.
3. The action type must be in the ALLOWED_ACTIONS allow-list and not in
   the BLOCKED_ACTIONS deny-list.
4. A dry-run record is produced before the simulated execution.
5. Everything is written to the audit log.
"""

from sqlmodel import Session, select

from app.models.remediation import (
    Approval,
    ApprovalDecision,
    Execution,
    ExecutionStatus,
    PlanStatus,
    RemediationAction,
    RemediationPlan,
)
from app.safety.policies import EXECUTION_MODE, assert_mock_execution, is_action_allowed, is_action_blocked
from app.services import audit_logger


class ExecutionRefused(Exception):
    """Raised when safety rules refuse an execution request."""


def _require_approved(session: Session, plan: RemediationPlan) -> Approval:
    approval = session.exec(
        select(Approval)
        .where(Approval.plan_id == plan.id)
        .order_by(Approval.created_at.desc())
    ).first()

    if plan.status not in (PlanStatus.approved, PlanStatus.executed) or not approval or approval.decision != ApprovalDecision.approved:
        raise ExecutionRefused(
            "Plan has no approval. Every execution requires an explicit human approval first."
        )
    return approval


def execute_action(session: Session, plan: RemediationPlan, action: RemediationAction, executed_by: str) -> Execution:
    assert_mock_execution()
    _require_approved(session, plan)

    if action.action_type == "manual":
        raise ExecutionRefused(
            "This is a manual review step for a human engineer. It cannot be executed by the platform."
        )

    if is_action_blocked(action.action_type):
        execution = Execution(
            plan_id=plan.id,
            action_id=action.id,
            executed_by=executed_by,
            status=ExecutionStatus.blocked,
            mode=EXECUTION_MODE,
            output=f"Action '{action.action_type}' is on the blocked-actions list and was refused.",
        )
        session.add(execution)
        session.commit()
        session.refresh(execution)
        raise ExecutionRefused(f"Action '{action.action_type}' is blocked by safety policy.")

    if not is_action_allowed(action.action_type):
        raise ExecutionRefused(
            f"Action '{action.action_type}' is not in the execution allow-list. "
            "Only explicitly allow-listed low-risk actions can be executed."
        )

    dry_run_output = (
        f"[DRY RUN] Would execute: {action.command}\n"
        f"Target: {action.target_resource}\n"
        f"Expected impact: {action.blast_radius}\n"
        f"Rollback: {action.rollback_plan}"
    )
    output = (
        f"[MOCK EXECUTION] Simulated: {action.command}\n"
        "No real infrastructure was contacted or modified. This build's execution "
        "engine is locked to mock mode."
    )

    execution = Execution(
        plan_id=plan.id,
        action_id=action.id,
        executed_by=executed_by,
        status=ExecutionStatus.simulated_success,
        mode=EXECUTION_MODE,
        dry_run_output=dry_run_output,
        output=output,
        details={"action_type": action.action_type, "command": action.command},
    )
    session.add(execution)

    plan.status = PlanStatus.executed
    session.add(plan)
    session.commit()
    session.refresh(execution)

    audit_logger.log_action(
        session,
        actor=executed_by,
        action="remediation.action_executed_mock",
        investigation_id=plan.investigation_id,
        details={
            "plan_id": plan.id,
            "action_id": action.id,
            "action_type": action.action_type,
            "mode": EXECUTION_MODE,
        },
    )
    return execution
