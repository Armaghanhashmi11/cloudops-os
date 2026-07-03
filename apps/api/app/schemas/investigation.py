from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.investigation import InvestigationStatus
from app.schemas.correlation import CorrelationFindingRead
from app.schemas.evidence import EvidenceRead
from app.schemas.report import ReportRead


class InvestigationCreate(BaseModel):
    question: str
    workspace_id: int | None = None


class InvestigationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    workspace_id: int
    question: str
    requested_by: str
    status: InvestigationStatus
    created_at: datetime
    completed_at: datetime | None


class InvestigationDetail(InvestigationRead):
    evidence: list[EvidenceRead] = []
    report: ReportRead | None = None
    correlations: list[CorrelationFindingRead] = []
