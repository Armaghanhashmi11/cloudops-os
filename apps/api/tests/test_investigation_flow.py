def _create_and_run(client, question: str) -> dict:
    create_resp = client.post("/api/investigations", json={"question": question})
    assert create_resp.status_code == 201
    investigation = create_resp.json()
    assert investigation["status"] == "pending"

    run_resp = client.post(f"/api/investigations/{investigation['id']}/run")
    assert run_resp.status_code == 200
    return {"investigation": investigation, "report": run_resp.json()}


def test_deployment_incident_scenario_produces_grounded_report(client):
    result = _create_and_run(client, "Why is my production API unhealthy?")
    report = result["report"]

    assert report["title"] == "Production API unhealthy"
    assert report["confidence"] in ("high", "medium-high")
    assert "deployment" in report["likely_root_cause"].lower()
    assert len(report["affected_systems"]) > 0
    assert len(report["timeline"]) > 0
    assert any("no automatic remediation" in note.lower() for note in report["safety_notes"])


def test_healthy_scenario_does_not_fabricate_an_incident(client):
    result = _create_and_run(client, "Is everything fine right now?")
    report = result["report"]

    assert report["title"] == "No significant incident detected"
    assert report["confidence"] == "low"
    assert report["risk_level"] == "low"


def test_investigation_detail_includes_evidence_and_report(client):
    result = _create_and_run(client, "Why are Kubernetes pods restarting?")
    investigation_id = result["investigation"]["id"]

    detail_resp = client.get(f"/api/investigations/{investigation_id}")
    assert detail_resp.status_code == 200
    detail = detail_resp.json()

    assert detail["status"] == "completed"
    assert len(detail["evidence"]) > 0
    assert detail["report"]["id"] == result["report"]["id"]
    # Every evidence source is one of the three Phase 1 mock connectors.
    assert {e["source"] for e in detail["evidence"]} <= {"aws", "kubernetes", "monitoring"}


def test_investigation_flow_writes_audit_log_entries(client):
    result = _create_and_run(client, "Why is the load balancer showing unhealthy targets?")
    investigation_id = result["investigation"]["id"]

    audit_resp = client.get("/api/audit-logs")
    assert audit_resp.status_code == 200
    entries = [e for e in audit_resp.json() if e["investigation_id"] == investigation_id]
    actions = {e["action"] for e in entries}

    assert "investigation.created" in actions
    assert "investigation.started" in actions
    assert "investigation.evidence_collected" in actions
    assert "investigation.report_generated" in actions


def test_unknown_investigation_returns_404(client):
    assert client.get("/api/investigations/999999").status_code == 404
    assert client.post("/api/investigations/999999/run").status_code == 404
