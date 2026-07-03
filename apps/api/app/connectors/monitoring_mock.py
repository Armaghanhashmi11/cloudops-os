"""Mock monitoring/logs connector.

Simulates read-only evidence that a real CloudWatch Logs / Prometheus /
Grafana connector would fetch in later phases (log error rates, metric
anomalies, SLO breaches).
"""

from datetime import datetime, timedelta, timezone

from app.connectors.base import BaseConnector, EvidenceDraft, InvestigationContext
from app.connectors.scenarios import select_scenario


class MockMonitoringConnector(BaseConnector):
    source_name = "monitoring"
    read_only = True

    async def collect_evidence(self, context: InvestigationContext) -> list[EvidenceDraft]:
        scenario = select_scenario(context.question)
        now = datetime.now(timezone.utc)

        return [
            EvidenceDraft(
                source=self.source_name,
                resource_type=spec.resource_type,
                resource_id=spec.resource_id,
                title=spec.title,
                summary=spec.summary,
                severity=spec.severity,
                event_timestamp=now - timedelta(minutes=spec.minutes_ago),
                raw_data=spec.raw_data,
            )
            for spec in scenario.monitoring
        ]
