from datetime import datetime, timezone

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class CorrelationFinding(SQLModel, table=True):
    """Phase 2: a causal link the correlation engine found between two or
    more evidence items (e.g. "deployment happened before pod restarts").

    Findings are always derived from stored evidence — never invented — and
    each one carries the evidence item IDs it is based on.
    """

    id: int | None = Field(default=None, primary_key=True)
    investigation_id: int = Field(foreign_key="investigation.id", index=True)
    rule: str = Field(description='Correlation rule that fired, e.g. "deployment_precedes_restarts"')
    description: str
    confidence: str = Field(default="medium", description="low | medium | medium-high | high")
    evidence_ids: list[int] = Field(default_factory=list, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
