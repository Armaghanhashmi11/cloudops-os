from datetime import datetime

from pydantic import BaseModel, ConfigDict


class CorrelationFindingRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    rule: str
    description: str
    confidence: str
    evidence_ids: list[int]
    created_at: datetime
