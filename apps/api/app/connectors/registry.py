"""Connector factory: resolves configured mode to a connector instance.

Keeps the evidence collector service decoupled from which concrete
connector implementation (mock or live) is active for each source.
"""

from app.config import get_settings
from app.connectors.aws_boto3 import AWSBoto3Connector
from app.connectors.aws_mock import MockAWSConnector
from app.connectors.azure_mock import MockAzureConnector
from app.connectors.base import BaseConnector
from app.connectors.gcp_mock import MockGCPConnector
from app.connectors.kubernetes_client import KubernetesClientConnector
from app.connectors.kubernetes_mock import MockKubernetesConnector
from app.connectors.monitoring_mock import MockMonitoringConnector


def get_active_connectors() -> list[BaseConnector]:
    """Return the list of connectors to query for an investigation.

    Phase 1 defaults every source to its mock implementation. Live
    connectors can be enabled per-source via *_CONNECTOR_MODE=live once
    real, read-only credentials are configured.
    """

    settings = get_settings()
    connectors: list[BaseConnector] = []

    connectors.append(AWSBoto3Connector() if settings.aws_connector_mode == "live" else MockAWSConnector())
    connectors.append(
        KubernetesClientConnector()
        if settings.kubernetes_connector_mode == "live"
        else MockKubernetesConnector()
    )
    # Monitoring/logs has no live implementation yet in this repo; it always
    # runs in mock mode until a Prometheus/CloudWatch Logs connector lands.
    connectors.append(MockMonitoringConnector())

    # Phase 7 multi-cloud: Azure and GCP mocks. They contribute evidence only
    # when the question mentions their platforms, so they are safe to keep
    # always-on.
    connectors.append(MockAzureConnector())
    connectors.append(MockGCPConnector())

    return connectors
