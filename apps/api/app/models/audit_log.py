from datetime import datetime, timezone

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class AuditLog(SQLModel, table=True):
    """Immutable record of who did what, when.

    Every investigation request and every piece of AI-generated output is
    logged here so the platform remains explainable and auditable, per
    SAFETY_RULES.md.
    """

    id: int | None = Field(default=None, primary_key=True)
    actor: str = Field(default="local-user")
    action: str = Field(description='e.g. "investigation.created", "investigation.report_generated"')
    investigation_id: int | None = Field(default=None, foreign_key="investigation.id", index=True)
    details: dict = Field(default_factory=dict, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
