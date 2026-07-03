"""Mode-dispatch layer for the Kubernetes read-only feature.

Routes call only this module — never `kubernetes_inspector` or
`kubernetes_mock_data` directly — so the mock/real switch lives in exactly
one place, keyed off `KUBERNETES_CONNECTOR_MODE`.
"""

from app.config import get_settings
from app.services import kubernetes_inspector, kubernetes_mock_data


def _use_real() -> bool:
    return get_settings().kubernetes_connector_mode == "kubernetes_readonly"


def get_status() -> dict:
    if not _use_real():
        return kubernetes_mock_data.get_status()
    try:
        return kubernetes_inspector.get_status()
    except kubernetes_inspector.KubernetesConnectionError as exc:
        return {
            "mode": "kubernetes_readonly",
            "connected": False,
            "context": None,
            "cluster_version": None,
            "error": {"reason": exc.reason.value, "message": exc.message},
        }


def get_health() -> dict:
    return kubernetes_mock_data.get_health() if not _use_real() else kubernetes_inspector.get_health()


def get_inventory() -> dict:
    return kubernetes_mock_data.get_inventory() if not _use_real() else kubernetes_inspector.get_inventory()


def list_namespaces() -> list[dict]:
    return kubernetes_mock_data.list_namespaces() if not _use_real() else kubernetes_inspector.list_namespaces()


def list_nodes() -> list[dict]:
    return kubernetes_mock_data.list_nodes() if not _use_real() else kubernetes_inspector.list_nodes()


def list_pods(namespace: str | None = None) -> list[dict]:
    return (
        kubernetes_mock_data.list_pods(namespace)
        if not _use_real()
        else kubernetes_inspector.list_pods(namespace)
    )


def list_deployments(namespace: str | None = None) -> list[dict]:
    return (
        kubernetes_mock_data.list_deployments(namespace)
        if not _use_real()
        else kubernetes_inspector.list_deployments(namespace)
    )


def list_services(namespace: str | None = None) -> list[dict]:
    return (
        kubernetes_mock_data.list_services(namespace)
        if not _use_real()
        else kubernetes_inspector.list_services(namespace)
    )


def list_events(namespace: str | None = None, limit: int = 50) -> list[dict]:
    return (
        kubernetes_mock_data.list_events(namespace, limit)
        if not _use_real()
        else kubernetes_inspector.list_events(namespace, limit)
    )


def get_pod_logs(namespace: str, pod_name: str, tail_lines: int = 200, container: str | None = None) -> dict:
    return (
        kubernetes_mock_data.get_pod_logs(namespace, pod_name, tail_lines, container)
        if not _use_real()
        else kubernetes_inspector.get_pod_logs(namespace, pod_name, tail_lines, container)
    )
