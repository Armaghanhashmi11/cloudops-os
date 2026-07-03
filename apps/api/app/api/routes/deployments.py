from fastapi import APIRouter, Depends
from sqlmodel import Session, select

from app.database import get_session
from app.models.deployment import DeploymentEvent
from app.schemas.deployment import DeploymentRead

router = APIRouter(prefix="/deployments", tags=["deployments"])


@router.get("", response_model=list[DeploymentRead])
def list_deployments(session: Session = Depends(get_session)):
    return session.exec(select(DeploymentEvent).order_by(DeploymentEvent.deployed_at.desc())).all()
