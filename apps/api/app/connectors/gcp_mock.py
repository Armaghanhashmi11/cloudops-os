"""Phase 7: Mock GCP connector.

Simulates read-only evidence a real GCP connector would fetch from Compute
Engine, GKE, Cloud Run, Cloud Logging, and Cloud Monitoring. Only
contributes evidence when the question suggests GCP resources are in scope.
"""

from datetime import datetime, timedelta, timezone

from app.connectors.base import BaseConnector, EvidenceDraft, InvestigationContext

_GCP_KEYWORDS = ("gcp", "gke", "cloud run", "compute engine", "google cloud")


class MockGCPConnector(BaseConnector):
    source_name = "gcp"
    read_only = True

    async def collect_evidence(self, context: InvestigationContext) -> list[EvidenceDraft]:
        question = context.question.lower()
        if not any(keyword in question for keyword in _GCP_KEYWORDS):
            return []

        now = datetime.now(timezone.utc)
        return [
            EvidenceDraft(
                source=self.source_name,
                resource_type="gke_cluster",
                resource_id="gke-prod-euw1",
                title="GKE workload restarting",
                summary="Workload 'checkout' in cluster 'gke-prod-euw1' restarted 4 times in the last 15 minutes.",
                severity="critical",
                event_timestamp=now - timedelta(minutes=15),
                raw_data={"restart_count": 4, "namespace": "prod"},
            ),
            EvidenceDraft(
                source=self.source_name,
                resource_type="cloud_run_service",
                resource_id="svc-payments",
                title="Cloud Run 5xx ratio elevated",
                summary="Service 'svc-payments' 5xx ratio rose to 3.1% from a 0.1% baseline.",
                severity="warning",
                event_timestamp=now - timedelta(minutes=11),
                raw_data={"baseline_5xx_pct": 0.1, "current_5xx_pct": 3.1},
            ),
            EvidenceDraft(
                source=self.source_name,
                resource_type="cloud_logging",
                resource_id="projects/prod/logs/run.googleapis.com",
                title="Cloud Logging shows upstream connect errors",
                summary="Recent log entries show 'upstream connect error or disconnect/reset before headers'.",
                severity="warning",
                event_timestamp=now - timedelta(minutes=11),
                raw_data={"occurrences": 23},
            ),
        ]
