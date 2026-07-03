import json

from fastapi import APIRouter, Depends
from sqlmodel import Session, select

from app.api.deps import get_or_create_default_workspace
from app.database import get_session
from app.models.connector import CloudConnector
from app.schemas.connector import ConnectorCreate, ConnectorRead

router = APIRouter(prefix="/connectors", tags=["connectors"])


@router.get("", response_model=list[ConnectorRead])
def list_connectors(session: Session = Depends(get_session)):
    return session.exec(select(CloudConnector)).all()


@router.post("", response_model=ConnectorRead, status_code=201)
def create_connector(payload: ConnectorCreate, session: Session = Depends(get_session)):
    workspace_id = payload.workspace_id or get_or_create_default_workspace(session).id

    connector = CloudConnector(
        workspace_id=workspace_id,
        type=payload.type,
        name=payload.name,
        mode=payload.mode,
        metadata_json=json.dumps(payload.metadata) if payload.metadata else None,
    )
    session.add(connector)
    session.commit()
    session.refresh(connector)
    return connector
