"""Evidence collection service.

Fans out to every active connector (AWS, Kubernetes, monitoring), redacts
anything that looks like a secret, and persists the results as
`EvidenceItem` rows tied to the investigation.
"""

from sqlmodel import Session

from app.connectors.base import InvestigationContext
from app.connectors.registry import get_active_connectors
from app.models.evidence import EvidenceItem
from app.safety.redaction import redact_dict


async def collect_evidence(session: Session, context: InvestigationContext) -> list[EvidenceItem]:
    collected: list[EvidenceItem] = []

    for connector in get_active_connectors():
        drafts = await connector.collect_evidence(context)
        for draft in drafts:
            item = EvidenceItem(
                investigation_id=context.investigation_id,
                source=draft.source,
                resource_type=draft.resource_type,
                resource_id=draft.resource_id,
                severity=draft.severity,
                event_timestamp=draft.event_timestamp,
                title=draft.title,
                summary=draft.summary,
                raw_data=redact_dict(draft.raw_data),
            )
            session.add(item)
            collected.append(item)

    session.commit()
    for item in collected:
        session.refresh(item)

    return collected
