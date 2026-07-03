from datetime import datetime, timezone
from enum import Enum

from sqlmodel import Field, SQLModel


class UserRole(str, Enum):
    viewer = "viewer"        # read reports and evidence
    engineer = "engineer"    # create investigations and remediation plans
    approver = "approver"    # approve/reject remediation and terraform plans
    admin = "admin"          # everything above


class User(SQLModel, table=True):
    """Phase 8: minimal local user with a role, enough to enforce RBAC on
    approval endpoints. Real auth (SSO/SAML/OIDC) replaces this in the
    enterprise build; the role checks stay the same.
    """

    id: int | None = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    display_name: str
    role: UserRole = Field(default=UserRole.viewer)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


# Role hierarchy used by permission checks: a role grants everything the
# roles before it grant.
ROLE_ORDER = [UserRole.viewer, UserRole.engineer, UserRole.approver, UserRole.admin]


def role_at_least(role: UserRole, minimum: UserRole) -> bool:
    return ROLE_ORDER.index(role) >= ROLE_ORDER.index(minimum)
