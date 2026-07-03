from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


class Workspace(SQLModel, table=True):
    """A workspace groups connectors, investigations, and audit history for
    one environment (e.g. "production", "staging")."""

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    description: str | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
