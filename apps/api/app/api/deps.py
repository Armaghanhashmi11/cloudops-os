from fastapi import HTTPException
from sqlmodel import Session, select

from app.models.user import User, UserRole, role_at_least
from app.models.workspace import Workspace

DEFAULT_WORKSPACE_NAME = "default"


def require_role(session: Session, username: str, minimum: UserRole) -> User:
    """Phase 8 RBAC check: look the user up and verify their role grants at
    least `minimum`. Raises 403 otherwise."""

    user = session.exec(select(User).where(User.username == username)).first()
    if not user:
        raise HTTPException(status_code=403, detail=f"Unknown user '{username}'.")
    if not role_at_least(user.role, minimum):
        raise HTTPException(
            status_code=403,
            detail=f"User '{username}' has role '{user.role.value}' but '{minimum.value}' is required.",
        )
    return user


def get_or_create_default_workspace(session: Session) -> Workspace:
    workspace = session.exec(select(Workspace).where(Workspace.name == DEFAULT_WORKSPACE_NAME)).first()
    if workspace:
        return workspace

    workspace = Workspace(
        name=DEFAULT_WORKSPACE_NAME,
        description="Default local workspace (auto-created).",
    )
    session.add(workspace)
    session.commit()
    session.refresh(workspace)
    return workspace
