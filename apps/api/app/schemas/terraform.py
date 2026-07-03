from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.terraform import TerraformPlanStatus


class TerraformGenerateRequest(BaseModel):
    prompt: str
    created_by: str = "local-user"


class TerraformDecisionRequest(BaseModel):
    decided_by: str
    approve: bool


class TerraformPlanRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    prompt: str
    module_name: str
    terraform_code: str
    validate_output: str
    plan_output: str
    cost_warnings: list[str]
    security_warnings: list[str]
    status: TerraformPlanStatus
    created_by: str
    created_at: datetime
