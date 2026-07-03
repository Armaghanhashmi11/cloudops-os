"""Real, read-only AWS connector (future phase).

Not implemented in Phase 1. This stub exists so the connector interface is
already in place: when a live AWS integration is added, it must implement
`BaseConnector` exactly like `MockAWSConnector`, use a read-only IAM role,
and must never call any mutating boto3 API (create_*, delete_*, modify_*,
terminate_*, put_*, etc.) per SAFETY_RULES.md.
"""

from app.connectors.base import BaseConnector, EvidenceDraft, InvestigationContext


class AWSBoto3Connector(BaseConnector):
    source_name = "aws"
    read_only = True

    async def collect_evidence(self, context: InvestigationContext) -> list[EvidenceDraft]:
        raise NotImplementedError(
            "Live AWS connector is not implemented in Phase 1. "
            "Set AWS_CONNECTOR_MODE=mock to use the mock connector."
        )
