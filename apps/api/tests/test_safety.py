from app.safety.policies import BLOCKED_ACTIONS, PHASE_1_READ_ONLY, assert_read_only, is_action_blocked
from app.safety.redaction import redact_dict


def test_phase_1_is_hard_locked_to_read_only():
    assert PHASE_1_READ_ONLY is True
    assert_read_only()  # must not raise


def test_dangerous_actions_are_blocked_by_default():
    for action in ("delete_database", "terminate_instance", "delete_kubernetes_namespace"):
        assert is_action_blocked(action)
    assert len(BLOCKED_ACTIONS) > 0


def test_redaction_masks_secret_shaped_values():
    raw = {
        "db_password": "hunter2hunter2hunter2hunter2",
        "note": "connection refused",
        "nested": {"api_key": "sk-abcdefghijklmnopqrstuvwx"},
    }
    redacted = redact_dict(raw)
    assert redacted["db_password"] == "[REDACTED]"
    assert redacted["nested"]["api_key"] == "[REDACTED]"
    assert redacted["note"] == "connection refused"


def test_api_exposes_no_write_or_execute_endpoints(client):
    openapi = client.get("/openapi.json").json()
    paths = openapi["paths"]

    for path, methods in paths.items():
        assert "delete" not in methods, f"Unexpected DELETE endpoint: {path}"
        assert "put" not in methods, f"Unexpected PUT endpoint: {path}"
        if "patch" in methods:
            raise AssertionError(f"Unexpected PATCH endpoint: {path}")
