from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class ConfidenceLevel(str, Enum):
    low = "low"
    medium = "medium"
    medium_high = "medium-high"
    high = "high"


class RiskLevel(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"


class IncidentReport(SQLModel, table=True):
    """AI-generated, evidence-grounded incident investigation report."""

    id: int | None = Field(default=None, primary_key=True)
    investigation_id: int = Field(foreign_key="investigation.id", index=True, unique=True)

    title: str
    executive_summary: str
    affected_systems: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    timeline: list[dict] = Field(default_factory=list, sa_column=Column(JSON))
    likely_root_cause: str
    confidence: ConfidenceLevel = Field(default=ConfidenceLevel.medium)
    risk_level: RiskLevel = Field(default=RiskLevel.medium)
    recommended_next_steps: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    missing_data: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    safety_notes: list[str] = Field(default_factory=list, sa_column=Column(JSON))

    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
