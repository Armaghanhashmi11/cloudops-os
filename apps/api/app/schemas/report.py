from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.report import ConfidenceLevel, RiskLevel


class TimelineEntryRead(BaseModel):
    timestamp: str
    description: str
    source: str


class ReportRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    investigation_id: int
    title: str
    executive_summary: str
    affected_systems: list[str]
    timeline: list[dict]
    likely_root_cause: str
    confidence: ConfidenceLevel
    risk_level: RiskLevel
    recommended_next_steps: list[str]
    missing_data: list[str]
    safety_notes: list[str]
    created_at: datetime
