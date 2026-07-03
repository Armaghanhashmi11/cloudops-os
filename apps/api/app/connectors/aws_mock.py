"""Mock AWS connector.

Simulates read-only evidence that a real `aws_boto3.py` connector would
fetch from EC2, ALB/ELB, ASG, RDS, and CloudWatch in later phases. No real
AWS credentials or SDK calls are involved.
"""

from datetime import datetime, timedelta, timezone

from app.connectors.base import BaseConnector, EvidenceDraft, InvestigationContext
from app.connectors.scenarios import select_scenario


class MockAWSConnector(BaseConnector):
    source_name = "aws"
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
            for spec in scenario.aws
        ]
