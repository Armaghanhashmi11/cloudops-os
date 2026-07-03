"""Report generation service.

Converts persisted `EvidenceItem` rows back into the connector-layer
`EvidenceDraft` shape the AI provider expects, calls the configured AI
provider, and persists the resulting `IncidentReport`.
"""

from sqlmodel import Session

from app.ai.registry import get_ai_provider
from app.connectors.base import EvidenceDraft
from app.models.evidence import EvidenceItem
from app.models.report import IncidentReport


def _to_evidence_draft(item: EvidenceItem) -> EvidenceDraft:
    return EvidenceDraft(
        source=item.source,
        resource_type=item.resource_type,
        resource_id=item.resource_id,
        title=item.title,
        summary=item.summary,
        severity=item.severity.value if hasattr(item.severity, "value") else str(item.severity),
        event_timestamp=item.event_timestamp,
        raw_data=item.raw_data,
    )


async def generate_report(
    session: Session, *, investigation_id: int, question: str, evidence_items: list[EvidenceItem]
) -> IncidentReport:
    provider = get_ai_provider()
    drafts = [_to_evidence_draft(item) for item in evidence_items]
    draft_report = await provider.generate_report(question, drafts)

    report = IncidentReport(
        investigation_id=investigation_id,
        title=draft_report.title,
        executive_summary=draft_report.executive_summary,
        affected_systems=draft_report.affected_systems,
        timeline=[
            {"timestamp": entry.timestamp, "description": entry.description, "source": entry.source}
            for entry in draft_report.timeline
        ],
        likely_root_cause=draft_report.likely_root_cause,
        confidence=draft_report.confidence,
        risk_level=draft_report.risk_level,
        recommended_next_steps=draft_report.recommended_next_steps,
        missing_data=draft_report.missing_data,
        safety_notes=draft_report.safety_notes,
    )
    session.add(report)
    session.commit()
    session.refresh(report)
    return report
