from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.api.deps import get_or_create_default_workspace, require_role
from app.database import get_session
from app.models.infrastructure import InfrastructurePlan, InfrastructurePlanStatus
from app.models.user import UserRole
from app.schemas.infrastructure import (
    InfrastructureDecisionRequest,
    InfrastructureGenerateRequest,
    InfrastructurePlanRead,
)
from app.services import audit_logger, infrastructure_service

router = APIRouter(prefix="/infrastructure-plans", tags=["infrastructure"])


@router.get("", response_model=list[InfrastructurePlanRead])
def list_plans(session: Session = Depends(get_session)):
    return session.exec(select(InfrastructurePlan).order_by(InfrastructurePlan.created_at.desc())).all()


@router.post("", response_model=InfrastructurePlanRead, status_code=201)
def generate(payload: InfrastructureGenerateRequest, session: Session = Depends(get_session)):
    workspace = get_or_create_default_workspace(session)
    plan = infrastructure_service.generate_plan(
        session,
        workspace.id,
        payload.prompt.strip(),
        payload.provider,
        payload.region.strip() or "eu-central-1",
        payload.created_by,
    )
    audit_logger.log_action(
        session,
        actor=payload.created_by,
        action="infrastructure.plan_generated",
        details={"plan_id": plan.id, "provider": plan.provider.value, "plan_name": plan.plan_name},
    )
    return plan


@router.post("/{plan_id}/decision", response_model=InfrastructurePlanRead)
def decide(plan_id: int, payload: InfrastructureDecisionRequest, session: Session = Depends(get_session)):
    plan = session.get(InfrastructurePlan, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Infrastructure plan not found")
    if plan.status != InfrastructurePlanStatus.planned_not_created:
        raise HTTPException(status_code=409, detail=f"Plan is already '{plan.status.value}'.")

    require_role(session, payload.decided_by, UserRole.approver)

    plan.status = (
        InfrastructurePlanStatus.approved_not_created if payload.approve else InfrastructurePlanStatus.rejected
    )
    session.add(plan)
    session.commit()
    session.refresh(plan)

    audit_logger.log_action(
        session,
        actor=payload.decided_by,
        action=f"infrastructure.plan_{plan.status.value}",
        details={"plan_id": plan.id},
    )
    return plan
