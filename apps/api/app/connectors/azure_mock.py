"""Phase 7: Mock Azure connector.

Simulates read-only evidence a real Azure connector would fetch from
Resource Groups, VMs, AKS, Application Gateway, and Azure Monitor. Only
contributes evidence when the question suggests Azure resources are in
scope, so multi-cloud noise doesn't dilute AWS/Kubernetes investigations.
"""

from datetime import datetime, timedelta, timezone

from app.connectors.base import BaseConnector, EvidenceDraft, InvestigationContext

_AZURE_KEYWORDS = ("azure", "aks", "vm ", "application gateway", "app gateway", "resource group")


class MockAzureConnector(BaseConnector):
    source_name = "azure"
    read_only = True

    async def collect_evidence(self, context: InvestigationContext) -> list[EvidenceDraft]:
        question = context.question.lower()
        if not any(keyword in question for keyword in _AZURE_KEYWORDS):
            return []

        now = datetime.now(timezone.utc)
        return [
            EvidenceDraft(
                source=self.source_name,
                resource_type="aks_cluster",
                resource_id="aks-prod-weu",
                title="AKS node pool has one NotReady node",
                summary="Node pool 'userpool1' in cluster 'aks-prod-weu' reports 1 of 3 nodes NotReady for 12 minutes.",
                severity="warning",
                event_timestamp=now - timedelta(minutes=12),
                raw_data={"ready_nodes": 2, "total_nodes": 3, "region": "westeurope"},
            ),
            EvidenceDraft(
                source=self.source_name,
                resource_type="application_gateway",
                resource_id="agw-prod",
                title="Application Gateway backend health degraded",
                summary="Backend pool 'api-pool' shows 1 unhealthy backend out of 3.",
                severity="warning",
                event_timestamp=now - timedelta(minutes=9),
                raw_data={"healthy_backends": 2, "unhealthy_backends": 1},
            ),
            EvidenceDraft(
                source=self.source_name,
                resource_type="azure_monitor_metric",
                resource_id="vm-app-prod-1",
                title="VM CPU within normal range",
                summary="VM 'vm-app-prod-1' CPU averaged 31% over the last 30 minutes, consistent with baseline.",
                severity="info",
                event_timestamp=now - timedelta(minutes=3),
                raw_data={"cpu_pct": 31},
            ),
        ]
