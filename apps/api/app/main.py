"""FastAPI application entrypoint.

Phase 1: Read-Only AI SRE Investigator MVP. See docs/PHASES.md and
docs/SAFETY_RULES.md — this API never performs write, delete, restart,
scale, rollback, or Terraform-apply actions.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session, select

from app.api.routes import (
    app_deployment,
    audit_logs,
    connectors,
    deployments,
    infrastructure,
    investigations,
    kubernetes,
    remediation,
    terraform,
    users,
)
from app.config import get_settings
from app.database import engine, init_db
from app.models.connector import CloudConnector, ConnectorType
from app.models.user import User, UserRole
from app.services.demo_seed import seed_demo_lifecycle
from app.services.deployment_intelligence import seed_deployment_history

settings = get_settings()


def _seed_default_users(session: Session) -> None:
    existing = session.exec(select(User)).first()
    if existing:
        return

    for username, display_name, role in (
        ("local-user", "Local Engineer", UserRole.engineer),
        ("oncall-lead", "On-Call Lead", UserRole.approver),
        ("admin", "Platform Admin", UserRole.admin),
        ("viewer", "Read-Only Viewer", UserRole.viewer),
    ):
        session.add(User(username=username, display_name=display_name, role=role))
    session.commit()


def _seed_default_connectors(session: Session, workspace_id: int) -> None:
    # Per-type check (not "any exist") so adding a new ConnectorType later —
    # as happened when Azure/GCP were added — backfills it on next startup
    # instead of silently skipping existing workspaces forever.
    existing_types = {
        c.type
        for c in session.exec(select(CloudConnector).where(CloudConnector.workspace_id == workspace_id)).all()
    }

    for connector_type, name in (
        (ConnectorType.aws, "AWS (mock)"),
        (ConnectorType.azure, "Azure (mock)"),
        (ConnectorType.gcp, "GCP (mock)"),
        (ConnectorType.kubernetes, "Kubernetes (mock)"),
        (ConnectorType.monitoring, "Monitoring / Logs (mock)"),
    ):
        if connector_type in existing_types:
            continue
        session.add(CloudConnector(workspace_id=workspace_id, type=connector_type, name=name))
    session.commit()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    with Session(engine) as session:
        from app.api.deps import get_or_create_default_workspace

        workspace = get_or_create_default_workspace(session)
        _seed_default_connectors(session, workspace.id)
        _seed_default_users(session)
        seed_deployment_history(session, workspace.id)
        if settings.seed_demo_data:
            await seed_demo_lifecycle(session, workspace.id)
    yield


app = FastAPI(
    title=settings.app_name,
    description="Read-only AI SRE & CloudOps incident investigation API (Phase 1 MVP).",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(investigations.router, prefix=settings.api_prefix)
app.include_router(connectors.router, prefix=settings.api_prefix)
app.include_router(audit_logs.router, prefix=settings.api_prefix)
app.include_router(remediation.router, prefix=settings.api_prefix)
app.include_router(deployments.router, prefix=settings.api_prefix)
app.include_router(terraform.router, prefix=settings.api_prefix)
app.include_router(users.router, prefix=settings.api_prefix)
app.include_router(infrastructure.router, prefix=settings.api_prefix)
app.include_router(app_deployment.router, prefix=settings.api_prefix)
app.include_router(kubernetes.router, prefix=settings.api_prefix)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "read_only_mode": settings.read_only_mode,
        "ai_provider": settings.ai_provider,
        "environment": settings.environment,
        "connector_modes": {
            "aws": settings.aws_connector_mode,
            "kubernetes": settings.kubernetes_connector_mode,
            "monitoring": settings.monitoring_connector_mode,
        },
    }
