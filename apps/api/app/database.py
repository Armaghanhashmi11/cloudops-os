"""Database engine and session management (SQLModel over SQLite/PostgreSQL).

Defaults to a local SQLite file so the platform runs with zero external
dependencies. Set DATABASE_URL to a PostgreSQL DSN (see docker-compose.yml)
for a production-like local setup.
"""

from collections.abc import Generator

from sqlmodel import Session, SQLModel, create_engine

from app.config import get_settings

settings = get_settings()

connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, echo=False, connect_args=connect_args)


def init_db() -> None:
    # Import models so their tables are registered on the shared metadata
    # before create_all runs.
    from app.models import (  # noqa: F401
        app_deployment,
        audit_log,
        connector,
        correlation,
        deployment,
        evidence,
        infrastructure,
        investigation,
        remediation,
        report,
        terraform,
        user,
        workspace,
    )

    SQLModel.metadata.create_all(engine)


def get_session() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session
