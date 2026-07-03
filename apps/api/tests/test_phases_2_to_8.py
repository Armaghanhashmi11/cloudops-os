"""Tests for Phase 2-8 functionality: correlation, remediation planning,
approval-gated mock execution, deployments, terraform, RBAC."""


def _run_incident_investigation(client) -> dict:
    inv = client.post("/api/investigations", json={"question": "Why is my production API unhealthy?"}).json()
    client.post(f"/api/investigations/{inv['id']}/run")
    return client.get(f"/api/investigations/{inv['id']}").json()


# ---- Phase 2: correlation engine -----------------------------------------

def test_correlation_findings_are_generated_and_grounded(client):
    detail = _run_incident_investigation(client)
    correlations = detail["correlations"]

    assert len(correlations) > 0
    rules = {c["rule"] for c in correlations}
    assert "deployment_precedes_restarts" in rules

    evidence_ids = {e["id"] for e in detail["evidence"]}
    for finding in correlations:
        # every finding must reference real stored evidence
        assert set(finding["evidence_ids"]) <= evidence_ids
        assert len(finding["evidence_ids"]) >= 2


# ---- Phase 3: remediation planner ------------------------------------------

def test_remediation_plan_is_proposed_with_risk_and_rollback(client):
    detail = _run_incident_investigation(client)
    plan = client.post(f"/api/remediation-plans/from-investigation/{detail['id']}").json()

    assert plan["status"] == "proposed"
    assert plan["requires_approval"] is True

    plan_detail = client.get(f"/api/remediation-plans/{plan['id']}").json()
    assert len(plan_detail["actions"]) >= 2
    for action in plan_detail["actions"]:
        assert action["risk"] in ("low", "medium", "high")
        assert action["blast_radius"]
        assert action["rollback_plan"]

    # the rollback action must be flagged executable (allow-listed),
    # manual review steps must not be
    by_type = {a["action_type"]: a for a in plan_detail["actions"]}
    assert by_type["rollback_deployment"]["executable"] is True
    assert by_type["manual"]["executable"] is False


# ---- Phase 4: approval workflow + mock execution ---------------------------

def _create_plan(client) -> dict:
    detail = _run_incident_investigation(client)
    plan = client.post(f"/api/remediation-plans/from-investigation/{detail['id']}").json()
    return client.get(f"/api/remediation-plans/{plan['id']}").json()


def test_execution_refused_without_approval(client):
    plan = _create_plan(client)
    executable = next(a for a in plan["actions"] if a["executable"])

    resp = client.post(
        f"/api/remediation-plans/{plan['id']}/execute",
        json={"action_id": executable["id"], "executed_by": "oncall-lead"},
    )
    assert resp.status_code == 403
    assert "approval" in resp.json()["detail"].lower()


def test_approval_requires_approver_role(client):
    plan = _create_plan(client)

    # 'local-user' is an engineer, not an approver
    resp = client.post(
        f"/api/remediation-plans/{plan['id']}/approvals",
        json={"decided_by": "local-user", "decision": "approved"},
    )
    assert resp.status_code == 403

    # 'oncall-lead' is an approver
    resp = client.post(
        f"/api/remediation-plans/{plan['id']}/approvals",
        json={"decided_by": "oncall-lead", "decision": "approved", "comment": "Verified evidence."},
    )
    assert resp.status_code == 200
    assert resp.json()["status"] == "approved"


def test_approved_action_executes_in_mock_mode_only(client):
    plan = _create_plan(client)
    client.post(
        f"/api/remediation-plans/{plan['id']}/approvals",
        json={"decided_by": "oncall-lead", "decision": "approved"},
    )
    executable = next(a for a in plan["actions"] if a["executable"])

    resp = client.post(
        f"/api/remediation-plans/{plan['id']}/execute",
        json={"action_id": executable["id"], "executed_by": "oncall-lead"},
    )
    assert resp.status_code == 200
    execution = resp.json()
    assert execution["mode"] == "mock"
    assert execution["status"] == "simulated_success"
    assert "no real infrastructure" in execution["output"].lower()
    assert "[DRY RUN]" in execution["dry_run_output"]


def test_manual_actions_cannot_be_executed_even_after_approval(client):
    plan = _create_plan(client)
    client.post(
        f"/api/remediation-plans/{plan['id']}/approvals",
        json={"decided_by": "oncall-lead", "decision": "approved"},
    )
    manual = next(a for a in plan["actions"] if a["action_type"] == "manual")

    resp = client.post(
        f"/api/remediation-plans/{plan['id']}/execute",
        json={"action_id": manual["id"], "executed_by": "oncall-lead"},
    )
    assert resp.status_code == 403


def test_rejected_plan_cannot_be_executed(client):
    plan = _create_plan(client)
    client.post(
        f"/api/remediation-plans/{plan['id']}/approvals",
        json={"decided_by": "oncall-lead", "decision": "rejected", "comment": "Fix config manually first."},
    )
    executable = next(a for a in plan["actions"] if a["executable"])

    resp = client.post(
        f"/api/remediation-plans/{plan['id']}/execute",
        json={"action_id": executable["id"], "executed_by": "oncall-lead"},
    )
    assert resp.status_code == 403


# ---- Phase 5: deployment intelligence ---------------------------------------

def test_deployment_history_is_seeded_with_risk_scores(client):
    deployments = client.get("/api/deployments").json()
    assert len(deployments) >= 4
    for deployment in deployments:
        assert 0 <= deployment["risk_score"] <= 100
        assert len(deployment["risk_factors"]) > 0

    config_release = next(d for d in deployments if "config" in (d["commit_message"] or "").lower())
    assert config_release["risk_score"] > 20  # config changes are flagged as risky


# ---- Phase 6: terraform (never apply) ---------------------------------------

def test_terraform_generation_and_review_flow(client):
    resp = client.post(
        "/api/terraform-plans",
        json={"prompt": "Create an encrypted S3 bucket for backups", "created_by": "local-user"},
    )
    assert resp.status_code == 201
    plan = resp.json()
    assert plan["status"] == "awaiting_review"
    assert "aws_s3_bucket" in plan["terraform_code"]
    assert "server_side_encryption" in plan["terraform_code"]
    assert any("apply" in w.lower() for w in plan["security_warnings"])

    # approval marks it approved_not_applied — there is no applied state
    decided = client.post(
        f"/api/terraform-plans/{plan['id']}/decision",
        json={"decided_by": "admin", "approve": True},
    ).json()
    assert decided["status"] == "approved_not_applied"


def test_terraform_has_no_apply_endpoint(client):
    paths = client.get("/openapi.json").json()["paths"]
    assert not any("apply" in path for path in paths)


# ---- Phase 7: multi-cloud connectors ----------------------------------------

def test_azure_evidence_appears_only_for_azure_questions(client):
    inv = client.post("/api/investigations", json={"question": "Why is my Azure AKS cluster degraded?"}).json()
    client.post(f"/api/investigations/{inv['id']}/run")
    detail = client.get(f"/api/investigations/{inv['id']}").json()
    sources = {e["source"] for e in detail["evidence"]}
    assert "azure" in sources

    detail_aws = _run_incident_investigation(client)
    aws_sources = {e["source"] for e in detail_aws["evidence"]}
    assert "azure" not in aws_sources
    assert "gcp" not in aws_sources


# ---- Phase 8: RBAC -----------------------------------------------------------

def test_default_users_are_seeded_with_roles(client):
    users = client.get("/api/users").json()
    roles = {u["username"]: u["role"] for u in users}
    assert roles["admin"] == "admin"
    assert roles["oncall-lead"] == "approver"
    assert roles["local-user"] == "engineer"
    assert roles["viewer"] == "viewer"


def test_viewer_cannot_approve_anything(client):
    plan = _create_plan(client)
    resp = client.post(
        f"/api/remediation-plans/{plan['id']}/approvals",
        json={"decided_by": "viewer", "decision": "approved"},
    )
    assert resp.status_code == 403
