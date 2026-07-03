from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.connector import ConnectorMode, ConnectorStatus, ConnectorType


class ConnectorCreate(BaseModel):
    workspace_id: int | None = None
    type: ConnectorType
    name: str
    mode: ConnectorMode = ConnectorMode.mock
    metadata: dict | None = None


class ConnectorRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    workspace_id: int
    type: ConnectorType
    name: str
    mode: ConnectorMode
    status: ConnectorStatus
    read_only: bool
    created_at: datetime
