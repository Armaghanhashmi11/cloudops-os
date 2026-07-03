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
from app.connectors.kubernetes_client import KubernetesReadOnlyConnector
from app.connectors.kubernetes_mock import MockKubernetesConnector
from app.connectors.monitoring_mock import MockMonitoringConnector


def get_active_connectors() -> list[BaseConnector]:
    """Return the list of connectors to query for an investigation.

    Every source defaults to its mock implementation. AWS's live connector
    (still a stub) is enabled via AWS_CONNECTOR_MODE=live. Kubernetes has a
    real, read-only implementation, enabled via
    KUBERNETES_CONNECTOR_MODE=kubernetes_readonly — see
    KUBERNETES_READONLY_SETUP.md.
    """

    settings = get_settings()
    connectors: list[BaseConnector] = []

    connectors.append(AWSBoto3Connector() if settings.aws_connector_mode == "live" else MockAWSConnector())
    connectors.append(
        KubernetesReadOnlyConnector()
        if settings.kubernetes_connector_mode == "kubernetes_readonly"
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
