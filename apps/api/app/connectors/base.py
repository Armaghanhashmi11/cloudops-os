"""Connector interfaces shared by every evidence source.

Every connector (AWS, Kubernetes, monitoring, and future Azure/GCP/CI
connectors) implements `BaseConnector.collect_evidence`. This keeps the
evidence collection service, the orchestrator, and the report generator
completely decoupled from *how* evidence is gathered — mock connectors and
real read-only SDK-backed connectors are interchangeable.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any


@dataclass
class InvestigationContext:
    """Everything a connector needs to decide what evidence to fetch.

    `question` is passed through as plain text only. Connectors must never
    receive or transmit credentials as part of this context.
    """

    investigation_id: int
    workspace_id: int
    question: str


@dataclass
class EvidenceDraft:
    """A single unpersisted evidence fact returned by a connector.

    The evidence collection service converts these into `EvidenceItem`
    database rows.
    """

    source: str
    resource_type: str
    resource_id: str
    title: str
    summary: str
    severity: str = "info"  # info | warning | critical
    event_timestamp: datetime | None = None
    raw_data: dict[str, Any] = field(default_factory=dict)


class BaseConnector(ABC):
    """Common contract for all read-only evidence connectors."""

    source_name: str
    read_only: bool = True

    @abstractmethod
    async def collect_evidence(self, context: InvestigationContext) -> list[EvidenceDraft]:
        """Return evidence relevant to the investigation question.

        Implementations must never perform write, delete, restart, scale,
        or execute operations. This method is read-only by contract.
        """
        raise NotImplementedError
