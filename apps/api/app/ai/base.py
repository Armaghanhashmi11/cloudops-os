"""AI provider abstraction.

The rest of the platform (report generator service) talks to this
interface only. Swapping AI_PROVIDER=mock for AI_PROVIDER=openai must not
require changes anywhere outside this package.

Hard rule (see docs/SAFETY_RULES.md): providers receive only the
`EvidenceDraft` objects collected by connectors — never raw credentials,
never full cloud API responses, and secret-shaped values are redacted
before this call is made.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field

from app.connectors.base import EvidenceDraft


@dataclass
class TimelineEntry:
    timestamp: str  # ISO 8601 string
    description: str
    source: str


@dataclass
class IncidentReportDraft:
    title: str
    executive_summary: str
    affected_systems: list[str]
    timeline: list[TimelineEntry]
    likely_root_cause: str
    confidence: str  # low | medium | medium-high | high
    risk_level: str  # low | medium | high
    recommended_next_steps: list[str]
    missing_data: list[str]
    safety_notes: list[str] = field(default_factory=list)


class BaseAIProvider(ABC):
    @abstractmethod
    async def generate_report(self, question: str, evidence: list[EvidenceDraft]) -> IncidentReportDraft:
        """Analyze collected evidence and produce a structured incident report.

        Implementations must ground every claim in the provided evidence and
        must never assert certainty when evidence is incomplete.
        """
        raise NotImplementedError
