from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.api.deps import require_role
from app.database import get_session
from app.models.remediation import (
    Approval,
    ApprovalDecision,
    Execution,
    PlanStatus,
    RemediationAction,
    RemediationPlan,
)
from app.models.report import IncidentReport
from app.models.user import UserRole
from app.schemas.remediation import ApprovalCreate, ExecuteRequest, ExecutionRead, PlanDetail, PlanRead
from app.services import audit_logger, remediation_planner
from app.services.execution_engine import ExecutionRefused, execute_action

router = APIRouter(prefix="/remediation-plans", tags=["remediation"])


@router.get("", response_model=list[PlanRead])
def list_plans(session: Session = Depends(get_session)):
    return session.exec(select(RemediationPlan).order_by(RemediationPlan.created_at.desc())).all()


@router.post("/from-investigation/{investigation_id}", response_model=PlanRead, status_code=201)
def create_plan(investigation_id: int, session: Session = Depends(get_session)):
    report = session.exec(
        select(IncidentReport).where(IncidentReport.investigation_id == investigation_id)
    ).first()
    if not report:
        raise HTTPException(status_code=404, detail="No incident report exists for this investigation yet.")

    plan = remediation_planner.create_plan(session, report)
    audit_logger.log_action(
        session,
        actor=plan.created_by,
        action="remediation.plan_created",
        investigation_id=investigation_id,
        details={"plan_id": plan.id, "overall_risk": plan.overall_risk},
    )
    return plan


def _plan_or_404(session: Session, plan_id: int) -> RemediationPlan:
    plan = session.get(RemediationPlan, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Remediation plan not found")
    return plan


@router.get("/{plan_id}", response_model=PlanDetail)
def get_plan(plan_id: int, session: Session = Depends(get_session)):
    plan = _plan_or_404(session, plan_id)
    actions = session.exec(
        select(RemediationAction).where(RemediationAction.plan_id == plan_id).order_by(RemediationAction.order)
    ).all()
    approvals = session.exec(select(Approval).where(Approval.plan_id == plan_id)).all()
    executions = session.exec(select(Execution).where(Execution.plan_id == plan_id)).all()
    return PlanDetail(**plan.model_dump(), actions=actions, approvals=approvals, executions=executions)


@router.post("/{plan_id}/approvals", response_model=PlanDetail)
def decide_plan(plan_id: int, payload: ApprovalCreate, session: Session = Depends(get_session)):
    plan = _plan_or_404(session, plan_id)
    if plan.status not in (PlanStatus.proposed,):
        raise HTTPException(status_code=409, detail=f"Plan is already '{plan.status.value}'.")

    # Phase 8 RBAC: only approver/admin roles can decide on a plan.
    require_role(session, payload.decided_by, UserRole.approver)

    approval = Approval(
        plan_id=plan_id,
        decided_by=payload.decided_by,
        decision=payload.decision,
        comment=payload.comment,
    )
    session.add(approval)
    plan.status = PlanStatus.approved if payload.decision == ApprovalDecision.approved else PlanStatus.rejected
    session.add(plan)
    session.commit()

    audit_logger.log_action(
        session,
        actor=payload.decided_by,
        action=f"remediation.plan_{plan.status.value}",
        investigation_id=plan.investigation_id,
        details={"plan_id": plan_id, "comment": payload.comment},
    )
    return get_plan(plan_id, session)


@router.post("/{plan_id}/execute", response_model=ExecutionRead)
def execute_plan_action(plan_id: int, payload: ExecuteRequest, session: Session = Depends(get_session)):
    plan = _plan_or_404(session, plan_id)
    action = session.get(RemediationAction, payload.action_id)
    if not action or action.plan_id != plan_id:
        raise HTTPException(status_code=404, detail="Action not found on this plan")

    # Executing also requires an elevated role, not just the approval itself.
    require_role(session, payload.executed_by, UserRole.approver)

    try:
        return execute_action(session, plan, action, payload.executed_by)
    except ExecutionRefused as exc:
        raise HTTPException(status_code=403, detail=str(exc))
