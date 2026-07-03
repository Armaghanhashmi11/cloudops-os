"""Mock AI provider: rule-based, evidence-grounded report generation.

This is the Phase 1 default and requires no API key. It does not call any
external LLM. Instead it applies a small set of explainable correlation
rules over the evidence collected by connectors, so the platform is fully
usable offline and every conclusion can be traced back to specific
evidence items (see docs/SAFETY_RULES.md: "The AI must not claim certainty
when evidence is incomplete").

`openai_provider.py` can replace this with a real LLM call later without
changing any caller.
"""

from app.ai.base import BaseAIProvider, IncidentReportDraft, TimelineEntry
from app.connectors.base import EvidenceDraft


def _text_blob(evidence: list[EvidenceDraft]) -> str:
    return " | ".join(f"{e.title}: {e.summary}" for e in evidence).lower()


def _affected_systems(evidence: list[EvidenceDraft]) -> list[str]:
    seen: list[str] = []
    for item in evidence:
        if item.severity in ("warning", "critical"):
            label = f"{item.source}:{item.resource_type}:{item.resource_id}"
            if label not in seen:
                seen.append(label)
    return seen


def _build_timeline(evidence: list[EvidenceDraft]) -> list[TimelineEntry]:
    timestamped = [e for e in evidence if e.event_timestamp is not None]
    timestamped.sort(key=lambda e: e.event_timestamp)
    return [
        TimelineEntry(
            timestamp=e.event_timestamp.isoformat(),
            description=f"{e.title} ({e.resource_id})",
            source=e.source,
        )
        for e in timestamped
    ]


def _missing_data_notes() -> list[str]:
    return [
        "Live CI/CD deployment metadata (GitHub/GitLab/Jenkins) is not yet connected in Phase 1.",
        "Live Prometheus/Grafana metrics are not yet connected in Phase 1.",
        "This investigation used mock connector data, not real AWS/Kubernetes API calls.",
    ]


def _safety_notes() -> list[str]:
    return [
        "No automatic remediation has been executed. Human approval is required before any production action.",
        "This platform is read-only in Phase 1: no infrastructure, Kubernetes, or database changes were made.",
    ]


class MockAIProvider(BaseAIProvider):
    async def generate_report(self, question: str, evidence: list[EvidenceDraft]) -> IncidentReportDraft:
        blob = _text_blob(evidence)
        critical_count = sum(1 for e in evidence if e.severity == "critical")
        warning_count = sum(1 for e in evidence if e.severity == "warning")

        deployment_db_signals = [
            "crashloopbackoff" in blob or "restarted" in blob,
            "unhealthy targets" in blob or "5xx" in blob,
            "connection" in blob and ("timed out" in blob or "timeout" in blob),
        ]

        high_load_signals = [
            "cpu utilization" in blob and ("92%" in blob or "94%" in blob or "sustained" in blob),
            "response time" in blob or "throttl" in blob,
        ]

        if sum(deployment_db_signals) >= 2:
            title = "Production API unhealthy"
            executive_summary = (
                "The production API appears unhealthy because Kubernetes pods are restarting "
                "and the load balancer is reporting unhealthy targets, consistent with a recent "
                "deployment change."
            )
            likely_root_cause = (
                "The latest deployment appears to have introduced a database connection "
                "configuration issue. This is causing readiness probe failures, which in turn "
                "is causing the load balancer to mark targets unhealthy and reject traffic."
            )
            confidence = "high" if sum(deployment_db_signals) == 3 else "medium-high"
            risk_level = "medium"
            recommended_next_steps = [
                "Verify the database connection string and secret values used by the new revision.",
                "Compare environment configuration between the previous and current deployment revisions.",
                "Roll back to the previous stable deployment revision if the configuration issue cannot be fixed quickly.",
                "Only restart pods after the underlying configuration is corrected — restarting alone will not resolve a config error.",
            ]
        elif sum(high_load_signals) >= 1:
            title = "Elevated latency and CPU saturation on production workload"
            executive_summary = (
                "Production latency has increased, correlated with sustained high CPU utilization "
                "on the underlying compute resources."
            )
            likely_root_cause = (
                "Sustained CPU saturation is the most likely driver of the observed latency "
                "increase. Auto-scaling does not appear to have added capacity in response."
            )
            confidence = "medium-high"
            risk_level = "medium"
            recommended_next_steps = [
                "Review Auto Scaling group scaling policy and cooldown settings.",
                "Consider manually increasing desired capacity if traffic is expected to remain elevated.",
                "Profile the workload to confirm whether the CPU load is legitimate traffic or a regression (e.g. inefficient query, retry storm).",
            ]
        elif critical_count > 0 or warning_count > 0:
            title = "Anomalies detected, root cause inconclusive"
            executive_summary = (
                "The collected evidence shows warning- or critical-level anomalies, but they do "
                "not match a known correlation pattern with high confidence."
            )
            likely_root_cause = (
                "Insufficient correlated evidence to state a single likely root cause. Manual "
                "review of the flagged resources below is recommended."
            )
            confidence = "low"
            risk_level = "medium"
            recommended_next_steps = [
                "Manually review the evidence items flagged as warning or critical below.",
                "Re-run the investigation after connecting live monitoring/log connectors for more signal.",
            ]
        else:
            title = "No significant incident detected"
            executive_summary = (
                "Collected evidence does not show anomalies. All checked resources report normal "
                "or informational status."
            )
            likely_root_cause = "No anomalies were found in the collected evidence."
            confidence = "low"
            risk_level = "low"
            recommended_next_steps = [
                "No action required based on currently collected evidence.",
                "If users are still reporting issues, broaden the investigation scope or connect additional data sources.",
            ]

        return IncidentReportDraft(
            title=title,
            executive_summary=executive_summary,
            affected_systems=_affected_systems(evidence),
            timeline=_build_timeline(evidence),
            likely_root_cause=likely_root_cause,
            confidence=confidence,
            risk_level=risk_level,
            recommended_next_steps=recommended_next_steps,
            missing_data=_missing_data_notes(),
            safety_notes=_safety_notes(),
        )
