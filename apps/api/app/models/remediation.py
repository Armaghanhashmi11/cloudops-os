from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class PlanStatus(str, Enum):
    proposed = "proposed"
    approved = "approved"
    rejected = "rejected"
    executed = "executed"  # mock execution only — see ExecutionMode


class ActionRisk(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"


class RemediationPlan(SQLModel, table=True):
    """Phase 3: a remediation plan derived from an incident report.

    A plan is only ever a *proposal*. Nothing in it runs without an explicit
    approval (Phase 4), and even then execution is simulated in this build.
    """

    id: int | None = Field(default=None, primary_key=True)
    investigation_id: int = Field(foreign_key="investigation.id", index=True)
    title: str
    problem_summary: str
    status: PlanStatus = Field(default=PlanStatus.proposed)
    overall_risk: ActionRisk = Field(default=ActionRisk.medium)
    requires_approval: bool = Field(default=True)  # always True; kept explicit for the UI
    created_by: str = Field(default="local-user")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class RemediationAction(SQLModel, table=True):
    """A single step inside a remediation plan."""

    id: int | None = Field(default=None, primary_key=True)
    plan_id: int = Field(foreign_key="remediationplan.id", index=True)
    order: int = Field(default=0)
    action_type: str = Field(description='Allow-list key, e.g. "restart_deployment" — or "manual" for human-only steps')
    title: str
    description: str
    command: str | None = Field(default=None, description="Exact command shown for review; never auto-executed")
    target_resource: str
    risk: ActionRisk = Field(default=ActionRisk.medium)
    blast_radius: str = Field(description='e.g. "single deployment in one namespace"')
    rollback_plan: str
    executable: bool = Field(default=False, description="True only if in the Phase 4 allow-list")


class ApprovalDecision(str, Enum):
    approved = "approved"
    rejected = "rejected"


class Approval(SQLModel, table=True):
    """Phase 4: an explicit human decision on a remediation plan."""

    id: int | None = Field(default=None, primary_key=True)
    plan_id: int = Field(foreign_key="remediationplan.id", index=True)
    decided_by: str
    decision: ApprovalDecision
    comment: str | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ExecutionStatus(str, Enum):
    dry_run_ok = "dry_run_ok"
    simulated_success = "simulated_success"
    blocked = "blocked"
    failed = "failed"


class Execution(SQLModel, table=True):
    """Phase 4: record of a (simulated) execution of one approved action.

    EXECUTION_MODE is hard-locked to "mock" in this build: the executor
    never shells out, never calls cloud APIs, and records exactly what it
    *would* have run.
    """

    id: int | None = Field(default=None, primary_key=True)
    plan_id: int = Field(foreign_key="remediationplan.id", index=True)
    action_id: int = Field(foreign_key="remediationaction.id", index=True)
    executed_by: str
    status: ExecutionStatus
    mode: str = Field(default="mock")
    dry_run_output: str | None = None
    output: str | None = None
    details: dict = Field(default_factory=dict, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
