"""Real, read-only Kubernetes cluster inspector.

Uses the official `kubernetes` Python client exclusively — this file never
shells out to `kubectl` and never calls a mutating Kubernetes API. Every
function here performs a `list_*`, `get_*`, or `read_*_log` call only.

Safety contract (also enforced by tests/test_kubernetes_readonly.py, which
scans this file's source): no `create_*`, `delete_*`, `patch_*`, `replace_*`,
`*_scale`, or `exec` call may ever appear in this module.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from datetime import datetime, timezone
from enum import Enum

from kubernetes import client as k8s_client
from kubernetes import config as k8s_config
from kubernetes.client.exceptions import ApiException
from kubernetes.config.config_exception import ConfigException

from app.config import get_settings

# High restart count, in the last-observed count on the pod status, that is
# treated as a health signal on its own even without a CrashLoopBackOff
# waiting reason.
HIGH_RESTART_THRESHOLD = 5

MAX_EVENTS = 50
MAX_LOG_TAIL_LINES = 2000
DEFAULT_LOG_TAIL_LINES = 200


class KubernetesConnectionErrorReason(str, Enum):
    kubeconfig_missing = "kubeconfig_missing"
    context_invalid = "context_invalid"
    unreachable = "unreachable"
    permission_denied = "permission_denied"
    unknown = "unknown"


class KubernetesConnectionError(Exception):
    """Raised for every connection/config/permission failure. Never raised
    for a genuinely empty result (e.g. a cluster with zero pods) — that is a
    normal, successful read.
    """

    def __init__(self, reason: KubernetesConnectionErrorReason, message: str):
        self.reason = reason
        self.message = message
        super().__init__(message)


@dataclass
class ClientBundle:
    core_v1: k8s_client.CoreV1Api
    apps_v1: k8s_client.AppsV1Api
    networking_v1: k8s_client.NetworkingV1Api
    version_api: k8s_client.VersionApi
    context: str | None


def _resolve_kubeconfig_path() -> str | None:
    settings = get_settings()
    path = settings.kubeconfig or os.environ.get("KUBECONFIG")
    return os.path.expanduser(path) if path else None


def _load_clients() -> ClientBundle:
    """Load kubeconfig and build read-only API clients.

    Raises KubernetesConnectionError (never a raw kubernetes-client
    exception) so every caller gets one consistent, safe-to-display error
    shape.
    """

    settings = get_settings()
    kubeconfig_path = _resolve_kubeconfig_path()

    if kubeconfig_path:
        if not os.path.isfile(kubeconfig_path):
            raise KubernetesConnectionError(
                KubernetesConnectionErrorReason.kubeconfig_missing,
                f"KUBECONFIG points to '{kubeconfig_path}', but that file does not exist.",
            )
    else:
        default_path = os.path.expanduser(os.path.join("~", ".kube", "config"))
        if not os.path.isfile(default_path):
            raise KubernetesConnectionError(
                KubernetesConnectionErrorReason.kubeconfig_missing,
                "No KUBECONFIG is set and the default ~/.kube/config was not found. "
                "Set KUBECONFIG or run this against a cluster with a kubeconfig in place.",
            )

    try:
        k8s_config.load_kube_config(config_file=kubeconfig_path, context=settings.kubernetes_context)
    except ConfigException as exc:
        raise KubernetesConnectionError(
            KubernetesConnectionErrorReason.context_invalid,
            f"Could not load kubeconfig context: {exc}",
        ) from exc

    active_context = settings.kubernetes_context
    try:
        _, current = k8s_config.list_kube_config_contexts(config_file=kubeconfig_path)
        if current:
            active_context = current.get("name", active_context)
    except Exception:  # noqa: BLE001 — context name is cosmetic, never fatal here
        pass

    api_client = k8s_client.ApiClient()
    return ClientBundle(
        core_v1=k8s_client.CoreV1Api(api_client),
        apps_v1=k8s_client.AppsV1Api(api_client),
        networking_v1=k8s_client.NetworkingV1Api(api_client),
        version_api=k8s_client.VersionApi(api_client),
        context=active_context,
    )


def _translate(exc: Exception) -> KubernetesConnectionError:
    if isinstance(exc, KubernetesConnectionError):
        return exc
    if isinstance(exc, ApiException):
        if exc.status in (401, 403):
            return KubernetesConnectionError(
                KubernetesConnectionErrorReason.permission_denied,
                f"The configured context does not have permission for this read "
                f"(HTTP {exc.status}): {exc.reason}",
            )
        return KubernetesConnectionError(
            KubernetesConnectionErrorReason.unreachable,
            f"Kubernetes API server returned HTTP {exc.status}: {exc.reason}",
        )
    # Connection-level failures: DNS, refused connection, timeout, TLS, etc.
    return KubernetesConnectionError(
        KubernetesConnectionErrorReason.unreachable,
        f"Could not reach the Kubernetes API server: {exc}",
    )


def _iso(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


# ---------------------------------------------------------------------------
# Status / connectivity

STATUS_CHECK_TIMEOUT_SECONDS = 5


def get_status() -> dict:
    bundle = _load_clients()
    try:
        version = bundle.version_api.get_code(_request_timeout=STATUS_CHECK_TIMEOUT_SECONDS)
    except Exception as exc:  # noqa: BLE001
        raise _translate(exc) from exc

    return {
        "mode": "kubernetes_readonly",
        "connected": True,
        "context": bundle.context,
        "cluster_version": f"{version.major}.{version.minor}".replace("+", ""),
        "error": None,
    }


# ---------------------------------------------------------------------------
# Namespaces / nodes

def list_namespaces() -> list[dict]:
    bundle = _load_clients()
    try:
        result = bundle.core_v1.list_namespace()
    except Exception as exc:  # noqa: BLE001
        raise _translate(exc) from exc

    return [
        {
            "name": ns.metadata.name,
            "status": ns.status.phase if ns.status else "Unknown",
            "created_at": _iso(ns.metadata.creation_timestamp),
        }
        for ns in result.items
    ]


def list_nodes() -> list[dict]:
    bundle = _load_clients()
    try:
        result = bundle.core_v1.list_node()
    except Exception as exc:  # noqa: BLE001
        raise _translate(exc) from exc

    nodes = []
    for node in result.items:
        conditions = {c.type: c.status for c in (node.status.conditions or [])}
        ready = conditions.get("Ready") == "True"
        allocatable = node.status.allocatable or {}
        nodes.append(
            {
                "name": node.metadata.name,
                "status": "Ready" if ready else "NotReady",
                "kubelet_version": node.status.node_info.kubelet_version if node.status.node_info else None,
                "cpu_allocatable": allocatable.get("cpu"),
                "memory_allocatable": allocatable.get("memory"),
                "created_at": _iso(node.metadata.creation_timestamp),
            }
        )
    return nodes


# ---------------------------------------------------------------------------
# Pods

def _container_issue(pod) -> tuple[str | None, str | None]:
    """Returns (reason, message) for the worst container problem on a pod,
    e.g. CrashLoopBackOff / ImagePullBackOff / OOMKilled. None if healthy."""

    statuses = (pod.status.container_statuses or []) if pod.status else []
    for status in statuses:
        waiting = status.state.waiting if status.state else None
        if waiting and waiting.reason in ("CrashLoopBackOff", "ImagePullBackOff", "ErrImagePull"):
            return waiting.reason, waiting.message
        terminated = status.state.terminated if status.state else None
        if terminated and terminated.reason == "OOMKilled":
            return "OOMKilled", f"Container was OOMKilled (exit code {terminated.exit_code})."
        last_terminated = status.last_state.terminated if status.last_state else None
        if last_terminated and last_terminated.reason == "OOMKilled":
            return "OOMKilled", "Container was previously OOMKilled and has since restarted."
    return None, None


def _pod_to_dict(pod) -> dict:
    statuses = (pod.status.container_statuses or []) if pod.status else []
    restart_count = sum(s.restart_count for s in statuses)
    ready_count = sum(1 for s in statuses if s.ready)
    reason, message = _container_issue(pod)
    return {
        "name": pod.metadata.name,
        "namespace": pod.metadata.namespace,
        "phase": pod.status.phase if pod.status else "Unknown",
        "ready": f"{ready_count}/{len(statuses)}",
        "restart_count": restart_count,
        "node": pod.spec.node_name if pod.spec else None,
        "issue_reason": reason,
        "issue_message": message,
        "created_at": _iso(pod.metadata.creation_timestamp),
    }


def list_pods(namespace: str | None = None) -> list[dict]:
    bundle = _load_clients()
    try:
        result = (
            bundle.core_v1.list_namespaced_pod(namespace)
            if namespace
            else bundle.core_v1.list_pod_for_all_namespaces()
        )
    except Exception as exc:  # noqa: BLE001
        raise _translate(exc) from exc

    return [_pod_to_dict(pod) for pod in result.items]


def get_pod_logs(namespace: str, pod_name: str, tail_lines: int = DEFAULT_LOG_TAIL_LINES, container: str | None = None) -> dict:
    tail_lines = max(1, min(tail_lines, MAX_LOG_TAIL_LINES))
    bundle = _load_clients()
    try:
        # _preload_content=False + manual decode: the client's default
        # deserializer mishandles this endpoint's plain-text response (some
        # versions return the str() repr of the raw bytes instead of the
        # decoded text). Reading the raw HTTPResponse sidesteps that bug.
        response = bundle.core_v1.read_namespaced_pod_log(
            name=pod_name,
            namespace=namespace,
            tail_lines=tail_lines,
            container=container,
            timestamps=True,
            _preload_content=False,
        )
        text = response.data.decode("utf-8", errors="replace")
    except Exception as exc:  # noqa: BLE001
        raise _translate(exc) from exc

    return {
        "namespace": namespace,
        "pod_name": pod_name,
        "container": container,
        "tail_lines": tail_lines,
        "log": text or "",
    }


# ---------------------------------------------------------------------------
# Deployments / services / ingress

def list_deployments(namespace: str | None = None) -> list[dict]:
    bundle = _load_clients()
    try:
        result = (
            bundle.apps_v1.list_namespaced_deployment(namespace)
            if namespace
            else bundle.apps_v1.list_deployment_for_all_namespaces()
        )
    except Exception as exc:  # noqa: BLE001
        raise _translate(exc) from exc

    deployments = []
    for dep in result.items:
        status = dep.status
        deployments.append(
            {
                "name": dep.metadata.name,
                "namespace": dep.metadata.namespace,
                "desired_replicas": dep.spec.replicas if dep.spec else 0,
                "available_replicas": status.available_replicas or 0 if status else 0,
                "ready_replicas": status.ready_replicas or 0 if status else 0,
                "unavailable_replicas": status.unavailable_replicas or 0 if status else 0,
                "created_at": _iso(dep.metadata.creation_timestamp),
            }
        )
    return deployments


def list_services(namespace: str | None = None) -> list[dict]:
    bundle = _load_clients()
    try:
        result = (
            bundle.core_v1.list_namespaced_service(namespace)
            if namespace
            else bundle.core_v1.list_service_for_all_namespaces()
        )
    except Exception as exc:  # noqa: BLE001
        raise _translate(exc) from exc

    services = []
    for svc in result.items:
        ports = [f"{p.port}/{p.protocol}" for p in (svc.spec.ports or [])] if svc.spec else []
        services.append(
            {
                "name": svc.metadata.name,
                "namespace": svc.metadata.namespace,
                "type": svc.spec.type if svc.spec else "Unknown",
                "cluster_ip": svc.spec.cluster_ip if svc.spec else None,
                "ports": ports,
                "created_at": _iso(svc.metadata.creation_timestamp),
            }
        )
    return services


def list_ingress(namespace: str | None = None) -> list[dict]:
    bundle = _load_clients()
    try:
        result = (
            bundle.networking_v1.list_namespaced_ingress(namespace)
            if namespace
            else bundle.networking_v1.list_ingress_for_all_namespaces()
        )
    except Exception as exc:  # noqa: BLE001
        raise _translate(exc) from exc

    ingresses = []
    for ing in result.items:
        hosts = [rule.host for rule in (ing.spec.rules or []) if rule.host] if ing.spec else []
        ingresses.append(
            {
                "name": ing.metadata.name,
                "namespace": ing.metadata.namespace,
                "hosts": hosts,
                "created_at": _iso(ing.metadata.creation_timestamp),
            }
        )
    return ingresses


# ---------------------------------------------------------------------------
# Events

def list_events(namespace: str | None = None, limit: int = MAX_EVENTS) -> list[dict]:
    bundle = _load_clients()
    try:
        result = (
            bundle.core_v1.list_namespaced_event(namespace)
            if namespace
            else bundle.core_v1.list_event_for_all_namespaces()
        )
    except Exception as exc:  # noqa: BLE001
        raise _translate(exc) from exc

    events = [
        {
            "namespace": event.metadata.namespace,
            "type": event.type,
            "reason": event.reason,
            "message": event.message,
            "involved_object": f"{event.involved_object.kind}/{event.involved_object.name}" if event.involved_object else None,
            "count": event.count or 1,
            "last_seen": _iso(event.last_timestamp or event.event_time),
        }
        for event in result.items
    ]
    events.sort(key=lambda e: e["last_seen"] or "", reverse=True)
    return events[: max(1, min(limit, MAX_EVENTS))]


# ---------------------------------------------------------------------------
# Health findings — derived from pods/deployments/events already fetched.
# No extra API calls; this is pure computation over already-read-only data.

def is_pod_unhealthy(pod: dict) -> bool:
    """The single source of truth for 'is this pod a problem' — used both to
    decide which findings to emit and to compute unhealthy_pod_count, so the
    two numbers can never drift apart."""

    if pod["issue_reason"] is not None:
        return True
    if pod["restart_count"] >= HIGH_RESTART_THRESHOLD:
        return True
    if pod["phase"] in ("Pending", "Failed"):
        return True
    if pod["phase"] == "Running":
        ready, total = pod["ready"].split("/")
        if total != "0" and ready != total:
            return True
    return False


def _event_resource_key(event: dict) -> str:
    """Matches a pod-level finding's resource key ('namespace/name') when the
    event's involved object is a Pod, so the same pod doesn't get counted
    twice under two differently-formatted resource strings."""

    involved = event["involved_object"] or "unknown"
    name = involved.split("/", 1)[1] if involved.startswith("Pod/") else involved
    return f"{event['namespace']}/{name}"


def compute_health_findings(pods: list[dict], deployments: list[dict], events: list[dict]) -> list[dict]:
    findings: list[dict] = []

    for pod in pods:
        ref = f"{pod['namespace']}/{pod['name']}"
        if pod["issue_reason"] in ("CrashLoopBackOff", "ImagePullBackOff", "ErrImagePull", "OOMKilled"):
            findings.append(
                {
                    "severity": "critical",
                    "kind": pod["issue_reason"],
                    "resource": ref,
                    "message": pod["issue_message"] or f"Pod {ref} is in {pod['issue_reason']}.",
                }
            )
        elif pod["restart_count"] >= HIGH_RESTART_THRESHOLD:
            findings.append(
                {
                    "severity": "warning",
                    "kind": "HighRestartCount",
                    "resource": ref,
                    "message": f"Pod {ref} has restarted {pod['restart_count']} times.",
                }
            )

        if pod["phase"] == "Pending":
            findings.append(
                {"severity": "warning", "kind": "Pending", "resource": ref, "message": f"Pod {ref} is stuck Pending."}
            )
        elif pod["phase"] == "Failed":
            findings.append(
                {"severity": "critical", "kind": "Failed", "resource": ref, "message": f"Pod {ref} is in Failed phase."}
            )
        elif pod["phase"] == "Running":
            ready, total = pod["ready"].split("/")
            if total != "0" and ready != total:
                findings.append(
                    {
                        "severity": "warning",
                        "kind": "NotReady",
                        "resource": ref,
                        "message": f"Pod {ref} is Running but only {pod['ready']} containers are ready.",
                    }
                )

    for dep in deployments:
        ref = f"{dep['namespace']}/{dep['name']}"
        if dep["unavailable_replicas"] > 0:
            findings.append(
                {
                    "severity": "warning",
                    "kind": "DeploymentUnavailableReplicas",
                    "resource": ref,
                    "message": f"Deployment {ref} has {dep['unavailable_replicas']} unavailable replica(s) "
                    f"({dep['available_replicas']}/{dep['desired_replicas']} available).",
                }
            )

    for event in events:
        if event["type"] == "Warning" and event["reason"] in ("Unhealthy", "ProbeWarning", "FailedMount", "BackOff"):
            findings.append(
                {
                    "severity": "warning",
                    "kind": event["reason"],
                    "resource": _event_resource_key(event),
                    "message": event["message"],
                }
            )

    return findings


def get_health() -> dict:
    """Aggregate health view. Unlike the resource-list functions, this never
    raises on a connection failure — it returns connected=False with an
    empty finding set so the page can always render a status."""

    try:
        pods = list_pods()
        deployments = list_deployments()
        events = list_events()
    except KubernetesConnectionError as exc:
        return {
            "connected": False,
            "error": {"reason": exc.reason.value, "message": exc.message},
            "unhealthy_pod_count": 0,
            "restart_count_total": 0,
            "findings": [],
        }

    findings = compute_health_findings(pods, deployments, events)
    return {
        "connected": True,
        "error": None,
        "unhealthy_pod_count": sum(1 for p in pods if is_pod_unhealthy(p)),
        "restart_count_total": sum(p["restart_count"] for p in pods),
        "findings": findings,
    }


# ---------------------------------------------------------------------------
# Inventory — single aggregate call for the frontend page.

def get_inventory() -> dict:
    try:
        status = get_status()
        namespaces = list_namespaces()
        nodes = list_nodes()
        pods = list_pods()
        deployments = list_deployments()
        services = list_services()
        events = list_events()
    except KubernetesConnectionError as exc:
        return {
            "status": {
                "mode": "kubernetes_readonly",
                "connected": False,
                "context": None,
                "cluster_version": None,
                "error": {"reason": exc.reason.value, "message": exc.message},
            },
            "counts": {"namespace_count": 0, "node_count": 0, "pod_count": 0, "unhealthy_pod_count": 0, "restart_count_total": 0},
            "namespaces": [],
            "nodes": [],
            "pods": [],
            "deployments": [],
            "services": [],
            "events": [],
            "health_findings": [],
        }

    findings = compute_health_findings(pods, deployments, events)

    return {
        "status": status,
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
