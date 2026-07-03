from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.api.deps import get_or_create_default_workspace, require_role
from app.database import get_session
from app.models.terraform import TerraformPlan, TerraformPlanStatus
from app.models.user import UserRole
from app.schemas.terraform import TerraformDecisionRequest, TerraformGenerateRequest, TerraformPlanRead
from app.services import audit_logger, terraform_service

router = APIRouter(prefix="/terraform-plans", tags=["terraform"])


@router.get("", response_model=list[TerraformPlanRead])
def list_plans(session: Session = Depends(get_session)):
    return session.exec(select(TerraformPlan).order_by(TerraformPlan.created_at.desc())).all()


@router.post("", response_model=TerraformPlanRead, status_code=201)
def generate(payload: TerraformGenerateRequest, session: Session = Depends(get_session)):
    workspace = get_or_create_default_workspace(session)
    plan = terraform_service.generate_plan(session, workspace.id, payload.prompt.strip(), payload.created_by)
    audit_logger.log_action(
        session,
        actor=payload.created_by,
        action="terraform.plan_generated",
        details={"plan_id": plan.id, "module": plan.module_name},
    )
    return plan


@router.post("/{plan_id}/decision", response_model=TerraformPlanRead)
def decide(plan_id: int, payload: TerraformDecisionRequest, session: Session = Depends(get_session)):
    plan = session.get(TerraformPlan, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Terraform plan not found")
    if plan.status != TerraformPlanStatus.awaiting_review:
        raise HTTPException(status_code=409, detail=f"Plan is already '{plan.status.value}'.")

    require_role(session, payload.decided_by, UserRole.approver)

    plan.status = (
        TerraformPlanStatus.approved_not_applied if payload.approve else TerraformPlanStatus.rejected
    )
    session.add(plan)
    session.commit()
    session.refresh(plan)

    audit_logger.log_action(
        session,
        actor=payload.decided_by,
        action=f"terraform.plan_{plan.status.value}",
        details={"plan_id": plan.id},
    )
    return plan
