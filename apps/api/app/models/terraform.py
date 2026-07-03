from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class TerraformPlanStatus(str, Enum):
    awaiting_review = "awaiting_review"
    approved_not_applied = "approved_not_applied"
    rejected = "rejected"
    # There is deliberately no "applied" status in this build. Apply requires
    # a real Terraform integration behind a PR-based review flow (Phase 6
    # professional flow) and is out of scope here.


class TerraformPlan(SQLModel, table=True):
    """Phase 6: a generated Terraform module plus its (mock) validate/plan
    output. Generation and review only — this platform never runs
    `terraform apply`.
    """

    id: int | None = Field(default=None, primary_key=True)
    workspace_id: int = Field(foreign_key="workspace.id", index=True)
    prompt: str
    module_name: str
    terraform_code: str
    validate_output: str
    plan_output: str
    cost_warnings: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    security_warnings: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    status: TerraformPlanStatus = Field(default=TerraformPlanStatus.awaiting_review)
    created_by: str = Field(default="local-user")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
