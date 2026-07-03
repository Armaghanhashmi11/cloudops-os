"""Investigation orchestrator.

The single entrypoint that ties together evidence collection, report
generation, and audit logging for one investigation request. This is the
only place that sequences the full read-only investigation flow described
in ARCHITECTURE.md:

    Frontend -> Backend API -> Investigation Service -> Connectors
    -> Evidence Store -> AI Report Generator -> Incident Report
"""

from datetime import datetime, timezone

from sqlmodel import Session

from app.connectors.base import InvestigationContext
from app.models.investigation import Investigation, InvestigationStatus
from app.models.report import IncidentReport
from app.safety.policies import assert_read_only
from app.services import audit_logger, correlation_engine, evidence_collector, report_generator


async def run_investigation(session: Session, investigation: Investigation) -> IncidentReport:
    assert_read_only()

    investigation.status = InvestigationStatus.running
    session.add(investigation)
    session.commit()
    session.refresh(investigation)

    audit_logger.log_action(
        session,
        actor=investigation.requested_by,
        action="investigation.started",
        investigation_id=investigation.id,
        details={"question": investigation.question},
    )

    try:
        context = InvestigationContext(
            investigation_id=investigation.id,
            workspace_id=investigation.workspace_id,
            question=investigation.question,
        )
        evidence_items = await evidence_collector.collect_evidence(session, context)

        audit_logger.log_action(
            session,
            actor=investigation.requested_by,
            action="investigation.evidence_collected",
            investigation_id=investigation.id,
            details={"evidence_count": len(evidence_items)},
        )

        findings = correlation_engine.run_correlation(session, investigation.id, evidence_items)
        if findings:
            audit_logger.log_action(
                session,
                actor=investigation.requested_by,
                action="investigation.correlations_found",
                investigation_id=investigation.id,
                details={"rules": [f.rule for f in findings]},
            )

        report = await report_generator.generate_report(
            session,
            investigation_id=investigation.id,
            question=investigation.question,
            evidence_items=evidence_items,
        )

        investigation.status = InvestigationStatus.completed
        investigation.completed_at = datetime.now(timezone.utc)
        session.add(investigation)
        session.commit()

        audit_logger.log_action(
            session,
            actor=investigation.requested_by,
            action="investigation.report_generated",
            investigation_id=investigation.id,
            details={
                "confidence": report.confidence,
                "risk_level": report.risk_level,
                "title": report.title,
            },
        )

        return report

    except Exception as exc:
        investigation.status = InvestigationStatus.failed
        session.add(investigation)
        session.commit()

        audit_logger.log_action(
            session,
            actor=investigation.requested_by,
            action="investigation.failed",
            investigation_id=investigation.id,
            details={"error": str(exc)},
        )
        raise
