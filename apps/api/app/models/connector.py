from datetime import datetime, timezone
from enum import Enum

from sqlmodel import Field, SQLModel


class ConnectorType(str, Enum):
    aws = "aws"
    azure = "azure"
    gcp = "gcp"
    kubernetes = "kubernetes"
    monitoring = "monitoring"


class ConnectorMode(str, Enum):
    mock = "mock"
    live = "live"


class ConnectorStatus(str, Enum):
    connected = "connected"
    not_configured = "not_configured"
    error = "error"


class CloudConnector(SQLModel, table=True):
    """Configuration record for a connector.

    Phase 1 never stores real credentials here. Only non-sensitive metadata
    (region, cluster name, connector mode) is persisted. When live
    connectors are introduced, credentials must be sourced from a secrets
    manager / encrypted vault, never from this table in plaintext.
    """

    id: int | None = Field(default=None, primary_key=True)
    workspace_id: int = Field(foreign_key="workspace.id", index=True)
    type: ConnectorType
    name: str
    mode: ConnectorMode = Field(default=ConnectorMode.mock)
    status: ConnectorStatus = Field(default=ConnectorStatus.connected)
    read_only: bool = Field(default=True)
    metadata_json: str | None = Field(default=None, description="Non-secret JSON metadata (region, cluster, etc.)")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
