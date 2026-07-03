"""Read-only Kubernetes routes.

Every route here is a GET. There is no POST, PUT, PATCH, or DELETE route in
this router, and there must never be one — see
tests/test_kubernetes_readonly.py, which asserts this against the live
OpenAPI schema, not just this file.
"""

from fastapi import APIRouter, HTTPException, Query

from app.schemas.kubernetes import (
    KubernetesDeployment,
    KubernetesEvent,
    KubernetesHealth,
    KubernetesInventory,
    KubernetesNamespace,
    KubernetesNode,
    KubernetesPod,
    KubernetesPodLogs,
    KubernetesService,
    KubernetesStatus,
)
from app.services import kubernetes_service
from app.services.kubernetes_inspector import KubernetesConnectionError

router = APIRouter(prefix="/kubernetes", tags=["kubernetes"])


def _list_or_503(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except KubernetesConnectionError as exc:
        raise HTTPException(status_code=503, detail={"reason": exc.reason.value, "message": exc.message}) from exc


@router.get("/status", response_model=KubernetesStatus)
def get_status():
    return kubernetes_service.get_status()


@router.get("/health", response_model=KubernetesHealth)
def get_health():
    return kubernetes_service.get_health()


@router.get("/inventory", response_model=KubernetesInventory)
def get_inventory():
    return kubernetes_service.get_inventory()


@router.get("/namespaces", response_model=list[KubernetesNamespace])
def list_namespaces():
    return _list_or_503(kubernetes_service.list_namespaces)


@router.get("/nodes", response_model=list[KubernetesNode])
def list_nodes():
    return _list_or_503(kubernetes_service.list_nodes)


@router.get("/pods", response_model=list[KubernetesPod])
def list_pods(namespace: str | None = Query(default=None)):
    return _list_or_503(kubernetes_service.list_pods, namespace)


@router.get("/deployments", response_model=list[KubernetesDeployment])
def list_deployments(namespace: str | None = Query(default=None)):
    return _list_or_503(kubernetes_service.list_deployments, namespace)


@router.get("/services", response_model=list[KubernetesService])
def list_services(namespace: str | None = Query(default=None)):
    return _list_or_503(kubernetes_service.list_services, namespace)


@router.get("/events", response_model=list[KubernetesEvent])
def list_events(namespace: str | None = Query(default=None), limit: int = Query(default=50, ge=1, le=50)):
    return _list_or_503(kubernetes_service.list_events, namespace, limit)


@router.get("/pods/{namespace}/{pod_name}/logs", response_model=KubernetesPodLogs)
def get_pod_logs(
    namespace: str,
    pod_name: str,
    tail: int = Query(default=200, ge=1, le=2000),
    container: str | None = Query(default=None),
):
    return _list_or_503(kubernetes_service.get_pod_logs, namespace, pod_name, tail, container)
