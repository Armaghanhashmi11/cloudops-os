"""Audit logging service.

Every investigation lifecycle step is recorded here per SAFETY_RULES.md, so
the platform stays explainable and auditable: who asked what, what data was
accessed, what the AI concluded, and (in later phases) who approved or
rejected any suggested action.
"""

from sqlmodel import Session

from app.models.audit_log import AuditLog


def log_action(
    session: Session,
    *,
    actor: str,
    action: str,
    investigation_id: int | None = None,
    details: dict | None = None,
) -> AuditLog:
    entry = AuditLog(
        actor=actor,
        action=action,
        investigation_id=investigation_id,
        details=details or {},
    )
    session.add(entry)
    session.commit()
    session.refresh(entry)
    return entry
