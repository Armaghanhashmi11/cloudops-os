from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.evidence import EvidenceSeverity


class EvidenceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    source: str
    resource_type: str
    resource_id: str
    severity: EvidenceSeverity
    event_timestamp: datetime | None
    title: str
    summary: str
    raw_data: dict
