from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel

from app.models.remediation import ActionRisk


class CloudProvider(str, Enum):
    aws = "aws"
    azure = "azure"
    gcp = "gcp"
    kubernetes = "kubernetes"
    local_kubernetes = "local_kubernetes"


class InfrastructurePlanStatus(str, Enum):
    planned_not_created = "planned_not_created"
    approved_not_created = "approved_not_created"
    rejected = "rejected"
    # There is deliberately no "created"/"applied" status in this build.
    # Real provisioning requires a reviewed, PR-based pipeline and is out of
    # scope here — see docs/SAFETY_RULES.md.


class InfrastructurePlan(SQLModel, table=True):
    """Build Infrastructure: a natural-language prompt turned into a
    structured, provider-specific architecture plan. Generation and review
    only — this platform never provisions real cloud resources.
    """

    id: int | None = Field(default=None, primary_key=True)
    workspace_id: int = Field(foreign_key="workspace.id", index=True)
    prompt: str
    provider: CloudProvider
    region: str
    plan_name: str
    architecture: dict = Field(default_factory=dict, sa_column=Column(JSON))
    diagram: dict = Field(default_factory=dict, sa_column=Column(JSON))
    estimated_cost_monthly_usd: float = Field(default=0)
    risk_level: ActionRisk = Field(default=ActionRisk.medium)
    security_warnings: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    deployment_steps: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    console_steps: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    terraform_code: str = Field(default="")
    kubernetes_yaml: str | None = Field(default=None)
    cli_commands: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    status: InfrastructurePlanStatus = Field(default=InfrastructurePlanStatus.planned_not_created)
    created_by: str = Field(default="local-user")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
