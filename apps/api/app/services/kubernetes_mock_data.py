"""Static mock Kubernetes cluster snapshot.

Shaped identically to what `kubernetes_inspector.py` returns from a real
cluster, so the `/api/kubernetes/*` routes and the frontend page work the
same way regardless of KUBERNETES_CONNECTOR_MODE. This is demo data only —
no live cluster is ever contacted in mock mode.
"""

from datetime import datetime, timedelta, timezone

from app.services.kubernetes_inspector import compute_health_findings, is_pod_unhealthy

_NOW = lambda: datetime.now(timezone.utc)  # noqa: E731


def _ago(minutes: int) -> str:
    return (_NOW() - timedelta(minutes=minutes)).isoformat()


MOCK_CONTEXT = "kind-cloudops-demo"
MOCK_CLUSTER_VERSION = "1.29 (mock)"

_NAMESPACES = [
    {"name": "production", "status": "Active", "created_at": _ago(60 * 24 * 30)},
    {"name": "staging", "status": "Active", "created_at": _ago(60 * 24 * 30)},
    {"name": "ingress-nginx", "status": "Active", "created_at": _ago(60 * 24 * 30)},
    {"name": "kube-system", "status": "Active", "created_at": _ago(60 * 24 * 90)},
]

_NODES = [
    {"name": "cloudops-demo-control-plane", "status": "Ready", "kubelet_version": "v1.29.2", "cpu_allocatable": "4", "memory_allocatable": "8Gi", "created_at": _ago(60 * 24 * 30)},
    {"name": "cloudops-demo-worker", "status": "Ready", "kubelet_version": "v1.29.2", "cpu_allocatable": "4", "memory_allocatable": "8Gi", "created_at": _ago(60 * 24 * 30)},
    {"name": "cloudops-demo-worker2", "status": "Ready", "kubelet_version": "v1.29.2", "cpu_allocatable": "4", "memory_allocatable": "8Gi", "created_at": _ago(60 * 24 * 30)},
]

_PODS = [
    {
        "name": "api-7d9f9c6b7-x2kq1", "namespace": "production", "phase": "Running", "ready": "0/1",
        "restart_count": 6, "node": "cloudops-demo-worker", "issue_reason": "CrashLoopBackOff",
        "issue_message": "Back-off restarting failed container", "created_at": _ago(20),
    },
    {
        "name": "api-7d9f9c6b7-m91pl", "namespace": "production", "phase": "Running", "ready": "1/1",
        "restart_count": 0, "node": "cloudops-demo-worker2", "issue_reason": None, "issue_message": None,
        "created_at": _ago(20),
    },
    {
        "name": "worker-6c8d7f5-abc12", "namespace": "production", "phase": "Running", "ready": "1/1",
        "restart_count": 0, "node": "cloudops-demo-worker", "issue_reason": None, "issue_message": None,
        "created_at": _ago(60 * 24),
    },
    {
        "name": "ingress-nginx-controller-9f8b6", "namespace": "ingress-nginx", "phase": "Running", "ready": "1/1",
        "restart_count": 0, "node": "cloudops-demo-worker", "issue_reason": None, "issue_message": None,
        "created_at": _ago(60 * 24 * 30),
    },
    {
        "name": "checkout-5f6d8c9-p1a2b", "namespace": "staging", "phase": "Running", "ready": "1/1",
        "restart_count": 0, "node": "cloudops-demo-worker2", "issue_reason": None, "issue_message": None,
        "created_at": _ago(60 * 5),
    },
    {
        "name": "checkout-5f6d8c9-q3c4d", "namespace": "staging", "phase": "Pending", "ready": "0/1",
        "restart_count": 0, "node": None, "issue_reason": None, "issue_message": None,
        "created_at": _ago(4),
    },
]

_DEPLOYMENTS = [
    {"name": "api", "namespace": "production", "desired_replicas": 2, "available_replicas": 1, "ready_replicas": 1, "unavailable_replicas": 1, "created_at": _ago(60 * 24 * 10)},
    {"name": "worker", "namespace": "production", "desired_replicas": 1, "available_replicas": 1, "ready_replicas": 1, "unavailable_replicas": 0, "created_at": _ago(60 * 24 * 10)},
    {"name": "checkout", "namespace": "staging", "desired_replicas": 2, "available_replicas": 1, "ready_replicas": 1, "unavailable_replicas": 1, "created_at": _ago(60 * 24 * 2)},
]

_SERVICES = [
    {"name": "api", "namespace": "production", "type": "ClusterIP", "cluster_ip": "10.96.10.11", "ports": ["80/TCP"], "created_at": _ago(60 * 24 * 10)},
    {"name": "worker", "namespace": "production", "type": "ClusterIP", "cluster_ip": "10.96.10.12", "ports": ["8080/TCP"], "created_at": _ago(60 * 24 * 10)},
    {"name": "checkout", "namespace": "staging", "type": "ClusterIP", "cluster_ip": "10.96.20.11", "ports": ["80/TCP"], "created_at": _ago(60 * 24 * 2)},
    {"name": "ingress-nginx-controller", "namespace": "ingress-nginx", "type": "LoadBalancer", "cluster_ip": "10.96.0.1", "ports": ["80/TCP", "443/TCP"], "created_at": _ago(60 * 24 * 30)},
]

_EVENTS = [
    {
        "namespace": "production", "type": "Warning", "reason": "BackOff",
        "message": "Back-off restarting failed container api in pod api-7d9f9c6b7-x2kq1_production(...)",
        "involved_object": "Pod/api-7d9f9c6b7-x2kq1", "count": 11, "last_seen": _ago(2),
    },
    {
        "namespace": "production", "type": "Warning", "reason": "Unhealthy",
        "message": "Readiness probe failed: dial tcp: connect: connection refused",
        "involved_object": "Pod/api-7d9f9c6b7-x2kq1", "count": 9, "last_seen": _ago(3),
    },
    {
        "namespace": "staging", "type": "Warning", "reason": "FailedScheduling",
        "message": "0/3 nodes are available: 3 Insufficient cpu.",
        "involved_object": "Pod/checkout-5f6d8c9-q3c4d", "count": 4, "last_seen": _ago(4),
    },
    {
        "namespace": "production", "type": "Normal", "reason": "Scheduled",
        "message": "Successfully assigned production/api-7d9f9c6b7-m91pl to cloudops-demo-worker2",
        "involved_object": "Pod/api-7d9f9c6b7-m91pl", "count": 1, "last_seen": _ago(20),
    },
]


def get_status() -> dict:
    return {"mode": "mock", "connected": True, "context": MOCK_CONTEXT, "cluster_version": MOCK_CLUSTER_VERSION, "error": None}


def list_namespaces() -> list[dict]:
    return list(_NAMESPACES)


def list_nodes() -> list[dict]:
    return list(_NODES)


def list_pods(namespace: str | None = None) -> list[dict]:
    return [p for p in _PODS if namespace is None or p["namespace"] == namespace]


def list_deployments(namespace: str | None = None) -> list[dict]:
    return [d for d in _DEPLOYMENTS if namespace is None or d["namespace"] == namespace]


def list_services(namespace: str | None = None) -> list[dict]:
    return [s for s in _SERVICES if namespace is None or s["namespace"] == namespace]


def list_ingress(namespace: str | None = None) -> list[dict]:
    ingresses = [{"name": "ingress-nginx-controller", "namespace": "ingress-nginx", "hosts": ["demo.cloudops.local"], "created_at": _ago(60 * 24 * 30)}]
    return [i for i in ingresses if namespace is None or i["namespace"] == namespace]


def list_events(namespace: str | None = None, limit: int = 50) -> list[dict]:
    events = [e for e in _EVENTS if namespace is None or e["namespace"] == namespace]
    return events[:limit]


def get_pod_logs(namespace: str, pod_name: str, tail_lines: int = 200, container: str | None = None) -> dict:
    pod = next((p for p in _PODS if p["namespace"] == namespace and p["name"] == pod_name), None)
    if pod and pod["issue_reason"] == "CrashLoopBackOff":
        lines = [
            f"{_ago(6)} INFO  starting api server on :8080",
            f"{_ago(5)} INFO  connecting to db-config.internal:5432",
            f"{_ago(5)} ERROR connection to server at db-config.internal timed out",
            f"{_ago(5)} FATAL unable to establish database connection, exiting",
        ]
    else:
        lines = [
            f"{_ago(3)} INFO  handled GET /healthz 200 2ms",
            f"{_ago(2)} INFO  handled GET /healthz 200 1ms",
            f"{_ago(1)} INFO  handled GET /healthz 200 1ms",
        ]
    text = "\n".join(lines[-tail_lines:])
    return {"namespace": namespace, "pod_name": pod_name, "container": container, "tail_lines": tail_lines, "log": text}


def get_health() -> dict:
    pods, deployments, events = list_pods(), list_deployments(), list_events()
    findings = compute_health_findings(pods, deployments, events)
    return {
        "connected": True,
        "error": None,
        "unhealthy_pod_count": sum(1 for p in pods if is_pod_unhealthy(p)),
        "restart_count_total": sum(p["restart_count"] for p in pods),
        "findings": findings,
    }


def get_inventory() -> dict:
    pods, deployments, events = list_pods(), list_deployments(), list_events()
    findings = compute_health_findings(pods, deployments, events)
    namespaces, nodes, services = list_namespaces(), list_nodes(), list_services()

    return {
        "status": get_status(),
        "counts": {
            "namespace_count": len(namespaces),
            "node_count": len(nodes),
            "pod_count": len(pods),
            "unhealthy_pod_count": sum(1 for p in pods if is_pod_unhealthy(p)),
            "restart_count_total": sum(p["restart_count"] for p in pods),
        },
        "namespaces": namespaces,
        "nodes": nodes,
        "pods": pods,
        "deployments": deployments,
        "services": services,
        "events": events,
        "health_findings": findings,
    }
