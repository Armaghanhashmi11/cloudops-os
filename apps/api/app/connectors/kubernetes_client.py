"""Real, read-only Kubernetes connector.

Active when KUBERNETES_CONNECTOR_MODE=kubernetes_readonly. Built entirely on
top of `kubernetes_inspector.py` — a read-only, get/list-only wrapper around
the official `kubernetes` Python client. This file never calls a mutating
Kubernetes API, never shells out to `kubectl`, and never execs into a pod.

If the cluster is unreachable, unconfigured, or the credentials lack
permission, `collect_evidence` fails safely: it returns one explanatory
EvidenceDraft describing the connection problem instead of raising and
breaking the rest of the investigation (AWS/monitoring evidence still
collects normally).
"""

from datetime import datetime, timezone

from app.connectors.base import BaseConnector, EvidenceDraft, InvestigationContext
from app.services import kubernetes_inspector
from app.services.kubernetes_inspector import KubernetesConnectionError

# How many of the worst findings to turn into evidence for one investigation.
# A busy real cluster can have far more events/pods than a mock scenario;
# this keeps the report focused on what's actually relevant.
MAX_EVIDENCE_ITEMS = 20

_SEVERITY_MAP = {"critical": "critical", "warning": "warning"}


class KubernetesReadOnlyConnector(BaseConnector):
    source_name = "kubernetes"
    read_only = True

    async def collect_evidence(self, context: InvestigationContext) -> list[EvidenceDraft]:
        now = datetime.now(timezone.utc)

        try:
            pods = kubernetes_inspector.list_pods()
            deployments = kubernetes_inspector.list_deployments()
            events = kubernetes_inspector.list_events()
        except KubernetesConnectionError as exc:
            return [
                EvidenceDraft(
                    source=self.source_name,
                    resource_type="cluster_connection",
                    resource_id="kubernetes_readonly",
                    title="Could not read Kubernetes cluster state",
                    summary=f"[{exc.reason.value}] {exc.message}",
                    severity="warning",
                    event_timestamp=now,
                    raw_data={"reason": exc.reason.value},
                )
            ]

        findings = kubernetes_inspector.compute_health_findings(pods, deployments, events)
        # Worst first: critical findings are the most likely root cause.
        findings.sort(key=lambda f: 0 if f["severity"] == "critical" else 1)

        pods_by_key = {f"{p['namespace']}/{p['name']}": p for p in pods}
        drafts: list[EvidenceDraft] = []
        for finding in findings[:MAX_EVIDENCE_ITEMS]:
            namespace, _, name = finding["resource"].partition("/")
            pod = pods_by_key.get(finding["resource"])
            drafts.append(
                EvidenceDraft(
                    source=self.source_name,
                    resource_type="pod" if pod else "deployment",
                    resource_id=finding["resource"],
                    title=f"{finding['kind']}: {finding['resource']}",
                    summary=finding["message"],
                    severity=_SEVERITY_MAP.get(finding["severity"], "info"),
                    event_timestamp=now,
                    raw_data={
                        "namespace": namespace,
                        "resource_name": name,
                        "kind": finding["kind"],
                        **({"restart_count": pod["restart_count"], "phase": pod["phase"]} if pod else {}),
                    },
                )
            )

        if not drafts:
            drafts.append(
                EvidenceDraft(
                    source=self.source_name,
                    resource_type="cluster_summary",
                    resource_id="kubernetes_readonly",
                    title="No Kubernetes health issues detected",
                    summary=f"Checked {len(pods)} pod(s) across the cluster; none show CrashLoopBackOff, "
                    "ImagePullBackOff, OOMKilled, high restart counts, or a Pending/Failed/NotReady state.",
                    severity="info",
                    event_timestamp=now,
                    raw_data={"pod_count": len(pods)},
                )
            )

        return drafts
