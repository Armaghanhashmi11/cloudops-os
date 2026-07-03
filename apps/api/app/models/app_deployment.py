from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel

from app.models.remediation import ActionRisk


class AppDeploymentPlanStatus(str, Enum):
    planned_not_created = "planned_not_created"
    approved_not_created = "approved_not_created"
    rejected = "rejected"


class AppDeploymentPlan(SQLModel, table=True):
    """Deploy Application: a mock plan for shipping an app onto a previously
    built (mock) infrastructure plan. Generation and review only — this
    platform never builds images, pushes registries, or applies manifests.
    """

    id: int | None = Field(default=None, primary_key=True)
    workspace_id: int = Field(foreign_key="workspace.id", index=True)
    infrastructure_plan_id: int | None = Field(default=None, foreign_key="infrastructureplan.id", index=True)
    app_name: str
    image: str
    target_summary: str
    steps: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    monitoring_steps: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    risk_level: ActionRisk = Field(default=ActionRisk.low)
    status: AppDeploymentPlanStatus = Field(default=AppDeploymentPlanStatus.planned_not_created)
    created_by: str = Field(default="local-user")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
