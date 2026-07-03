from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class EvidenceSeverity(str, Enum):
    info = "info"
    warning = "warning"
    critical = "critical"


class EvidenceItem(SQLModel, table=True):
    """A single fact collected from a connector during investigation.

    The AI report generator is only allowed to reason over EvidenceItems
    that exist in the database — it must never invent cloud state.
    """

    id: int | None = Field(default=None, primary_key=True)
    investigation_id: int = Field(foreign_key="investigation.id", index=True)
    source: str = Field(description='e.g. "aws", "kubernetes", "monitoring"')
    resource_type: str = Field(description='e.g. "ec2_instance", "pod", "alb_target_group"')
    resource_id: str
    severity: EvidenceSeverity = Field(default=EvidenceSeverity.info)
    event_timestamp: datetime | None = None
    title: str
    summary: str
    raw_data: dict = Field(default_factory=dict, sa_column=Column(JSON))
