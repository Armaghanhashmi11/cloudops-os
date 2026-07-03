from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.deployment import DeploymentStatus


class DeploymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    service: str
    environment: str
    revision: str
    previous_revision: str | None
    status: DeploymentStatus
    triggered_by: str
    pipeline: str
    commit_message: str | None
    risk_score: int
    risk_factors: list[str]
    deployed_at: datetime
