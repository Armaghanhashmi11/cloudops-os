from pydantic import BaseModel


class KubernetesErrorDetail(BaseModel):
    reason: str
    message: str


class KubernetesStatus(BaseModel):
    mode: str
    connected: bool
    context: str | None = None
    cluster_version: str | None = None
    error: KubernetesErrorDetail | None = None


class KubernetesNamespace(BaseModel):
    name: str
    status: str
    created_at: str | None = None


class KubernetesNode(BaseModel):
    name: str
    status: str
    kubelet_version: str | None = None
    cpu_allocatable: str | None = None
    memory_allocatable: str | None = None
    created_at: str | None = None


class KubernetesPod(BaseModel):
    name: str
    namespace: str
    phase: str
    ready: str
    restart_count: int
    node: str | None = None
    issue_reason: str | None = None
    issue_message: str | None = None
    created_at: str | None = None


class KubernetesDeployment(BaseModel):
    name: str
    namespace: str
    desired_replicas: int
    available_replicas: int
    ready_replicas: int
    unavailable_replicas: int
    created_at: str | None = None


class KubernetesService(BaseModel):
    name: str
    namespace: str
    type: str
    cluster_ip: str | None = None
    ports: list[str]
    created_at: str | None = None


class KubernetesEvent(BaseModel):
    namespace: str | None = None
    type: str | None = None
    reason: str | None = None
    message: str | None = None
    involved_object: str | None = None
    count: int
    last_seen: str | None = None


class KubernetesHealthFinding(BaseModel):
    severity: str
    kind: str
    resource: str
    message: str


class KubernetesHealth(BaseModel):
    connected: bool
    error: KubernetesErrorDetail | None = None
    unhealthy_pod_count: int
    restart_count_total: int
    findings: list[KubernetesHealthFinding]


class KubernetesCounts(BaseModel):
    namespace_count: int
    node_count: int
    pod_count: int
    unhealthy_pod_count: int
    restart_count_total: int


class KubernetesInventory(BaseModel):
    status: KubernetesStatus
    counts: KubernetesCounts
    namespaces: list[KubernetesNamespace]
    nodes: list[KubernetesNode]
    pods: list[KubernetesPod]
    deployments: list[KubernetesDeployment]
    services: list[KubernetesService]
    events: list[KubernetesEvent]
    health_findings: list[KubernetesHealthFinding]


class KubernetesPodLogs(BaseModel):
    namespace: str
    pod_name: str
    container: str | None = None
    tail_lines: int
    log: str
