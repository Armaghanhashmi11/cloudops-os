from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.api.deps import get_or_create_default_workspace, require_role
from app.database import get_session
from app.models.app_deployment import AppDeploymentPlan, AppDeploymentPlanStatus
from app.models.user import UserRole
from app.schemas.app_deployment import (
    AppDeploymentDecisionRequest,
    AppDeploymentGenerateRequest,
    AppDeploymentPlanRead,
)
from app.services import app_deployment_service, audit_logger

router = APIRouter(prefix="/app-deployment-plans", tags=["app-deployment"])


@router.get("", response_model=list[AppDeploymentPlanRead])
def list_plans(session: Session = Depends(get_session)):
    return session.exec(select(AppDeploymentPlan).order_by(AppDeploymentPlan.created_at.desc())).all()


@router.post("", response_model=AppDeploymentPlanRead, status_code=201)
def generate(payload: AppDeploymentGenerateRequest, session: Session = Depends(get_session)):
    workspace = get_or_create_default_workspace(session)
    plan = app_deployment_service.generate_plan(
        session,
        workspace.id,
        payload.infrastructure_plan_id,
        payload.app_name.strip(),
        payload.image.strip(),
        payload.created_by,
    )
    audit_logger.log_action(
        session,
        actor=payload.created_by,
        action="app_deployment.plan_generated",
        details={"plan_id": plan.id, "app_name": plan.app_name},
    )
    return plan


@router.post("/{plan_id}/decision", response_model=AppDeploymentPlanRead)
def decide(plan_id: int, payload: AppDeploymentDecisionRequest, session: Session = Depends(get_session)):
    plan = session.get(AppDeploymentPlan, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="App deployment plan not found")
    if plan.status != AppDeploymentPlanStatus.planned_not_created:
        raise HTTPException(status_code=409, detail=f"Plan is already '{plan.status.value}'.")

    require_role(session, payload.decided_by, UserRole.approver)

    plan.status = (
        AppDeploymentPlanStatus.approved_not_created if payload.approve else AppDeploymentPlanStatus.rejected
    )
    session.add(plan)
    session.commit()
    session.refresh(plan)

    audit_logger.log_action(
        session,
        actor=payload.decided_by,
        action=f"app_deployment.plan_{plan.status.value}",
        details={"plan_id": plan.id},
    )
    return plan
