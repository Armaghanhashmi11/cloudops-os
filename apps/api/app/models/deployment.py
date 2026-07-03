from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class DeploymentStatus(str, Enum):
    success = "success"
    failed = "failed"
    rolled_back = "rolled_back"
    in_progress = "in_progress"


class DeploymentEvent(SQLModel, table=True):
    """Phase 5: a deployment observed from a (mock) CI/CD connector."""

    id: int | None = Field(default=None, primary_key=True)
    workspace_id: int = Field(foreign_key="workspace.id", index=True)
    service: str
    environment: str = Field(default="production")
    revision: str
    previous_revision: str | None = None
    status: DeploymentStatus = Field(default=DeploymentStatus.success)
    triggered_by: str
    pipeline: str
    commit_message: str | None = None
    risk_score: int = Field(default=0, description="0-100 heuristic release risk")
    risk_factors: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    deployed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
