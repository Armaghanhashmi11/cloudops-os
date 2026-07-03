from datetime import datetime, timezone
from enum import Enum

from sqlmodel import Field, SQLModel


class InvestigationStatus(str, Enum):
    pending = "pending"
    running = "running"
    completed = "completed"
    failed = "failed"


class Investigation(SQLModel, table=True):
    """A single natural-language incident investigation request."""

    id: int | None = Field(default=None, primary_key=True)
    workspace_id: int = Field(foreign_key="workspace.id", index=True)
    question: str
    requested_by: str = Field(default="local-user")
    status: InvestigationStatus = Field(default=InvestigationStatus.pending)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    completed_at: datetime | None = None
