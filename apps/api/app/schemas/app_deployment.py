from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.app_deployment import AppDeploymentPlanStatus
from app.models.remediation import ActionRisk


class AppDeploymentGenerateRequest(BaseModel):
    infrastructure_plan_id: int | None = None
    app_name: str
    image: str
    created_by: str = "local-user"


class AppDeploymentDecisionRequest(BaseModel):
    decided_by: str
    approve: bool


class AppDeploymentPlanRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    infrastructure_plan_id: int | None
    app_name: str
    image: str
    target_summary: str
    steps: list[str]
    monitoring_steps: list[str]
    risk_level: ActionRisk
    status: AppDeploymentPlanStatus
    created_by: str
    created_at: datetime
