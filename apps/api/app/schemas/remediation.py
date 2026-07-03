from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.remediation import ActionRisk, ApprovalDecision, ExecutionStatus, PlanStatus


class ActionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order: int
    action_type: str
    title: str
    description: str
    command: str | None
    target_resource: str
    risk: ActionRisk
    blast_radius: str
    rollback_plan: str
    executable: bool


class ApprovalRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    decided_by: str
    decision: ApprovalDecision
    comment: str | None
    created_at: datetime


class ExecutionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    action_id: int
    executed_by: str
    status: ExecutionStatus
    mode: str
    dry_run_output: str | None
    output: str | None
    created_at: datetime


class PlanRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    investigation_id: int
    title: str
    problem_summary: str
    status: PlanStatus
    overall_risk: ActionRisk
    requires_approval: bool
    created_by: str
    created_at: datetime


class PlanDetail(PlanRead):
    actions: list[ActionRead] = []
    approvals: list[ApprovalRead] = []
    executions: list[ExecutionRead] = []


class ApprovalCreate(BaseModel):
    decided_by: str
    decision: ApprovalDecision
    comment: str | None = None


class ExecuteRequest(BaseModel):
    action_id: int
    executed_by: str
