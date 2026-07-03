"""Safety policy registry.

Phase 1 does not execute any actions, but the policy registry is defined
now so remediation planning in later phases (Phase 3+) has a single,
auditable source of truth for what is blocked by default. See
docs/SAFETY_RULES.md for the full rationale.
"""

from enum import Enum


class RiskLevel(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"


# Actions that must never be executed automatically, regardless of
# confidence or approval UI state, without a separate, explicit
# break-glass procedure outside this platform.
BLOCKED_ACTIONS: list[str] = [
    "delete_database",
    "drop_table",
    "delete_s3_bucket",
    "delete_kubernetes_namespace",
    "delete_persistent_volume",
    "terminate_instance",
    "disable_backups",
    "disable_monitoring",
    "disable_logging",
    "disable_encryption",
    "open_security_group_to_world",
    "rotate_production_secret",
    "delete_terraform_state",
    "force_terraform_apply",
]

# Investigation flow remains strictly read-only: connectors only ever read.
# This flag is checked by the orchestrator as a hard stop, independent of
# BLOCKED_ACTIONS.
PHASE_1_READ_ONLY = True

# Phase 4 allow-list: the ONLY action types the execution engine will even
# consider, and only after an explicit human approval on the containing
# plan. Everything not listed here is refused, in addition to the
# BLOCKED_ACTIONS deny-list above.
ALLOWED_ACTIONS: dict[str, RiskLevel] = {
    "restart_deployment": RiskLevel.low,
    "scale_deployment": RiskLevel.medium,
    "rollback_deployment": RiskLevel.medium,
    "rerun_ci_job": RiskLevel.low,
}

# Execution mode for this build. Hard-locked to "mock": the execution
# engine never shells out, never calls cloud/Kubernetes APIs, and only
# records what it *would* have run. Switching to a real executor requires a
# deliberate code change here, not a config flag — that is intentional.
EXECUTION_MODE = "mock"


def is_action_blocked(action_name: str) -> bool:
    return action_name in BLOCKED_ACTIONS


def is_action_allowed(action_name: str) -> bool:
    return action_name in ALLOWED_ACTIONS and not is_action_blocked(action_name)


def assert_read_only() -> None:
    """Hard safety gate for the investigation flow: connectors and the
    orchestrator must never leave read-only mode.
    """

    if not PHASE_1_READ_ONLY:
        raise RuntimeError(
            "The investigation flow does not support write/execute actions. "
            "This is a deliberate safety limit, not a bug."
        )


def assert_mock_execution() -> None:
    """Hard safety gate for the execution engine: this build only supports
    simulated execution."""

    if EXECUTION_MODE != "mock":
        raise RuntimeError(
            "Real execution is not supported in this build. EXECUTION_MODE is "
            "hard-locked to 'mock'; a real executor requires a reviewed code change."
        )
