def test_health_reports_read_only_mode(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["read_only_mode"] is True


def test_connectors_are_seeded_as_mock(client):
    response = client.get("/api/connectors")
    assert response.status_code == 200
    connectors = response.json()
    assert len(connectors) == 5
    types = {c["type"] for c in connectors}
    assert types == {"aws", "azure", "gcp", "kubernetes", "monitoring"}
    assert all(c["mode"] == "mock" for c in connectors)
    assert all(c["read_only"] is True for c in connectors)
