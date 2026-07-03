from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.api.deps import get_or_create_default_workspace
from app.database import get_session
from app.models.correlation import CorrelationFinding
from app.models.evidence import EvidenceItem
from app.models.investigation import Investigation
from app.models.report import IncidentReport
from app.schemas.investigation import InvestigationCreate, InvestigationDetail, InvestigationRead
from app.schemas.report import ReportRead
from app.services import audit_logger, investigation_orchestrator

router = APIRouter(prefix="/investigations", tags=["investigations"])


@router.post("", response_model=InvestigationRead, status_code=201)
def create_investigation(payload: InvestigationCreate, session: Session = Depends(get_session)):
    workspace_id = payload.workspace_id or get_or_create_default_workspace(session).id

    investigation = Investigation(workspace_id=workspace_id, question=payload.question.strip())
    session.add(investigation)
    session.commit()
    session.refresh(investigation)

    audit_logger.log_action(
        session,
        actor=investigation.requested_by,
        action="investigation.created",
        investigation_id=investigation.id,
        details={"question": investigation.question},
    )
    return investigation


@router.get("", response_model=list[InvestigationRead])
def list_investigations(session: Session = Depends(get_session)):
    return session.exec(select(Investigation).order_by(Investigation.created_at.desc())).all()


@router.get("/{investigation_id}", response_model=InvestigationDetail)
def get_investigation(investigation_id: int, session: Session = Depends(get_session)):
    investigation = session.get(Investigation, investigation_id)
    if not investigation:
        raise HTTPException(status_code=404, detail="Investigation not found")

    evidence = session.exec(
        select(EvidenceItem).where(EvidenceItem.investigation_id == investigation_id)
    ).all()
    report = session.exec(
        select(IncidentReport).where(IncidentReport.investigation_id == investigation_id)
    ).first()
    correlations = session.exec(
        select(CorrelationFinding).where(CorrelationFinding.investigation_id == investigation_id)
    ).all()

    return InvestigationDetail(
        **investigation.model_dump(), evidence=evidence, report=report, correlations=correlations
    )


@router.post("/{investigation_id}/run", response_model=ReportRead)
async def run_investigation(investigation_id: int, session: Session = Depends(get_session)):
    investigation = session.get(Investigation, investigation_id)
    if not investigation:
        raise HTTPException(status_code=404, detail="Investigation not found")

    report = await investigation_orchestrator.run_investigation(session, investigation)
    return report
