from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.infrastructure import CloudProvider, InfrastructurePlanStatus
from app.models.remediation import ActionRisk


class InfrastructureGenerateRequest(BaseModel):
    prompt: str
    provider: CloudProvider
    region: str = "eu-central-1"
    created_by: str = "local-user"


class InfrastructureDecisionRequest(BaseModel):
    decided_by: str
    approve: bool


class InfrastructurePlanRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    prompt: str
    provider: CloudProvider
    region: str
    plan_name: str
    architecture: dict[str, list[str]]
    diagram: dict
    estimated_cost_monthly_usd: float
    risk_level: ActionRisk
    security_warnings: list[str]
    deployment_steps: list[str]
    console_steps: list[str]
    terraform_code: str
    kubernetes_yaml: str | None
    cli_commands: list[str]
    status: InfrastructurePlanStatus
    created_by: str
    created_at: datetime
