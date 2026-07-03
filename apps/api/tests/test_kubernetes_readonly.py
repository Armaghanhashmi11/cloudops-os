"""Phase 9: real, read-only Kubernetes cluster inspector.

Covers: mock mode still works by default, every failure mode fails safely
(never a 500, never a hang), every Kubernetes route is GET-only, and the
connector/inspector source never calls a mutating Kubernetes API or shells
out to kubectl.
"""

import inspect
import os
import tempfile

import pytest

from app.config import get_settings
from app.connectors import kubernetes_client
from app.services import kubernetes_inspector


@pytest.fixture()
def k8s_readonly_env(monkeypatch):
    """Switches the app to KUBERNETES_CONNECTOR_MODE=kubernetes_readonly for
    one test, then restores mock mode for every test after it. Settings are
    cached (functools.lru_cache), so the cache must be cleared on both ends
    or this leaks into unrelated tests."""

    monkeypatch.setenv("KUBERNETES_CONNECTOR_MODE", "kubernetes_readonly")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


# ---------------------------------------------------------------------------
# Mock mode (default) still works

def test_mock_mode_is_the_default(client):
    resp = client.get("/api/health")
    assert resp.json()["connector_modes"]["kubernetes"] == "mock"


def test_mock_mode_status_and_inventory(client):
    status = client.get("/api/kubernetes/status")
    assert status.status_code == 200
    body = status.json()
    assert body["mode"] == "mock"
    assert body["connected"] is True
    assert body["error"] is None

    inventory = client.get("/api/kubernetes/inventory")
    assert inventory.status_code == 200
    inv = inventory.json()
    assert inv["counts"]["pod_count"] > 0
    assert inv["counts"]["unhealthy_pod_count"] >= 1
    assert any(f["kind"] == "CrashLoopBackOff" for f in inv["health_findings"])


def test_mock_mode_pod_logs(client):
    resp = client.get("/api/kubernetes/pods/production/api-7d9f9c6b7-x2kq1/logs?tail=10")
    assert resp.status_code == 200
    assert "log" in resp.json()


def test_mock_mode_investigation_uses_mock_kubernetes_evidence(client):
    created = client.post("/api/investigations", json={"question": "Why is my pod restarting?"}).json()
    report = client.post(f"/api/investigations/{created['id']}/run")
    assert report.status_code == 200
    detail = client.get(f"/api/investigations/{created['id']}").json()
    assert any(e["source"] == "kubernetes" for e in detail["evidence"])


# ---------------------------------------------------------------------------
# Safe failure

def test_missing_kubeconfig_fails_safely(client, k8s_readonly_env, monkeypatch):
    monkeypatch.setenv("KUBECONFIG", os.path.join(tempfile.gettempdir(), "definitely-does-not-exist.yaml"))
    get_settings.cache_clear()

    status = client.get("/api/kubernetes/status")
    assert status.status_code == 200  # status never 500s or hangs — it reports disconnected
    body = status.json()
    assert body["connected"] is False
    assert body["error"]["reason"] == "kubeconfig_missing"

    namespaces = client.get("/api/kubernetes/namespaces")
    assert namespaces.status_code == 503
    assert namespaces.json()["detail"]["reason"] == "kubeconfig_missing"


def test_invalid_kubeconfig_fails_safely(client, k8s_readonly_env, monkeypatch, tmp_path):
    bad_kubeconfig = tmp_path / "bad-kubeconfig.yaml"
    bad_kubeconfig.write_text("not: a\nvalid: kubeconfig\n")
    monkeypatch.setenv("KUBECONFIG", str(bad_kubeconfig))
    get_settings.cache_clear()

    status = client.get("/api/kubernetes/status")
    assert status.status_code == 200
    body = status.json()
    assert body["connected"] is False
    assert body["error"]["reason"] == "context_invalid"


_UNREACHABLE_KUBECONFIG = """\
apiVersion: v1
kind: Config
clusters:
- cluster:
    server: https://127.0.0.1:1
    insecure-skip-tls-verify: true
  name: unreachable-cluster
contexts:
- context:
    cluster: unreachable-cluster
    user: unreachable-user
  name: unreachable-context
current-context: unreachable-context
users:
- name: unreachable-user
  user:
    token: fake-token-not-a-real-credential
"""


def test_unreachable_cluster_fails_safely(client, k8s_readonly_env, monkeypatch, tmp_path):
    kubeconfig = tmp_path / "unreachable-kubeconfig.yaml"
    kubeconfig.write_text(_UNREACHABLE_KUBECONFIG)
    monkeypatch.setenv("KUBECONFIG", str(kubeconfig))
    get_settings.cache_clear()

    status = client.get("/api/kubernetes/status")
    assert status.status_code == 200
    body = status.json()
    assert body["connected"] is False
    assert body["error"]["reason"] == "unreachable"


def test_investigation_degrades_gracefully_when_cluster_unreachable(client, k8s_readonly_env, monkeypatch):
    monkeypatch.setenv("KUBECONFIG", os.path.join(tempfile.gettempdir(), "definitely-does-not-exist.yaml"))
    get_settings.cache_clear()

    created = client.post("/api/investigations", json={"question": "Why is my Kubernetes app unhealthy?"}).json()
    report = client.post(f"/api/investigations/{created['id']}/run")
    assert report.status_code == 200  # the whole investigation must not fail just because K8s is unreachable

    detail = client.get(f"/api/investigations/{created['id']}").json()
    k8s_evidence = [e for e in detail["evidence"] if e["source"] == "kubernetes"]
    assert len(k8s_evidence) == 1
    assert k8s_evidence[0]["resource_type"] == "cluster_connection"
    assert "kubeconfig_missing" in k8s_evidence[0]["summary"]


# ---------------------------------------------------------------------------
# Route surface

def test_all_kubernetes_routes_are_get_only(client):
    paths = client.get("/openapi.json").json()["paths"]
    kubernetes_paths = {path: methods for path, methods in paths.items() if "/kubernetes" in path}
    assert len(kubernetes_paths) >= 10

    for path, methods in kubernetes_paths.items():
        assert set(methods.keys()) == {"get"}, f"{path} exposes non-GET methods: {list(methods.keys())}"


def test_no_kubernetes_mutation_endpoint_exists(client):
    paths = client.get("/openapi.json").json()["paths"]
    kubernetes_paths = [p for p in paths if "/kubernetes" in p]
    forbidden = ("create", "update", "delete", "patch", "replace", "apply", "scale", "rollout", "exec", "portforward")
    for path in kubernetes_paths:
        lowered = path.lower()
        assert not any(word in lowered for word in forbidden), f"Unexpected mutating-looking path: {path}"


# ---------------------------------------------------------------------------
# Source-level safety guarantees — these must hold no matter what the tests
# above happen to exercise at runtime, so they're checked statically too.

def test_inspector_never_calls_mutating_kubernetes_apis():
    source = inspect.getsource(kubernetes_inspector)
    forbidden_prefixes = (
        ".create_", ".delete_", ".patch_", ".replace_",
        ".connect_", ".delete_collection",
    )
    for prefix in forbidden_prefixes:
        assert prefix not in source, f"kubernetes_inspector.py must never call a method containing '{prefix}'"


def test_connector_never_calls_mutating_kubernetes_apis():
    source = inspect.getsource(kubernetes_client)
    forbidden_prefixes = (".create_", ".delete_", ".patch_", ".replace_", ".connect_")
    for prefix in forbidden_prefixes:
        assert prefix not in source, f"kubernetes_client.py must never call a method containing '{prefix}'"


def test_no_kubectl_or_subprocess_invocation_anywhere_in_kubernetes_code():
    """No shell-out mechanism may be imported or called. This intentionally
    does not ban the word 'kubectl' outright — the modules' own docstrings
    say 'never shells out to kubectl', which would be a false positive."""

    for module in (kubernetes_inspector, kubernetes_client):
        source = inspect.getsource(module)
        for forbidden in ("import subprocess", "os.system(", "os.popen(", "Popen(", "subprocess.run", "subprocess.call"):
            assert forbidden not in source, f"{module.__name__} must never contain '{forbidden}'"
