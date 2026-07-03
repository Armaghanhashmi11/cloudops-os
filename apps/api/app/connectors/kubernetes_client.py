"""Real, read-only Kubernetes connector (future phase).

Not implemented in Phase 1. This stub exists so the connector interface is
already in place: when a live Kubernetes integration is added, it must
implement `BaseConnector` exactly like `MockKubernetesConnector`, use a
read-only kubeconfig/service account (RBAC verbs limited to get/list/watch),
and must never restart, scale, evict, patch, or delete cluster resources
per SAFETY_RULES.md.
"""

from app.connectors.base import BaseConnector, EvidenceDraft, InvestigationContext


class KubernetesClientConnector(BaseConnector):
    source_name = "kubernetes"
    read_only = True

    async def collect_evidence(self, context: InvestigationContext) -> list[EvidenceDraft]:
        raise NotImplementedError(
            "Live Kubernetes connector is not implemented in Phase 1. "
            "Set KUBERNETES_CONNECTOR_MODE=mock to use the mock connector."
        )
