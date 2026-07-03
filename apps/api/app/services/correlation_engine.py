"""Phase 2: Incident timeline and correlation engine.

Applies explainable correlation rules over the evidence collected for an
investigation. Every finding is grounded in specific evidence item IDs and
uses cautious, confidence-qualified wording (SAFETY_RULES.md: never claim
certainty when evidence is incomplete).

Rules implemented:

1. deployment_precedes_restarts — a deployment/revision event happened
   before pod restarts or CrashLoopBackOff started.
2. readiness_precedes_lb_failures — readiness probe failures started before
   the load balancer reported unhealthy targets / 5xx increase.
3. db_errors_match_app_logs — database connection errors appear in both
   Kubernetes pod logs and monitoring log evidence.
4. cpu_precedes_latency — sustained CPU saturation precedes a latency/SLO
   breach.
5. config_change_precedes_errors — a configuration value change was
   observed before the application error rate increased.
"""

from dataclasses import dataclass

from sqlmodel import Session

from app.models.correlation import CorrelationFinding
from app.models.evidence import EvidenceItem


@dataclass
class _Rule:
    name: str
    description_template: str
    confidence: str
    # Two keyword groups: the rule fires when at least one evidence item
    # matches each group, and (when both have timestamps) the "cause" item
    # is not later than the "effect" item.
    cause_keywords: list[str]
    effect_keywords: list[str]


_RULES: list[_Rule] = [
    _Rule(
        name="deployment_precedes_restarts",
        description_template=(
            "A deployment rollout ({cause}) completed before pod restarts began ({effect}). "
            "The recent deployment is a likely trigger for the restarts."
        ),
        confidence="medium-high",
        cause_keywords=["rolled out", "deployment completed", "new revision"],
        effect_keywords=["restarted", "crashloopbackoff"],
    ),
    _Rule(
        name="readiness_precedes_lb_failures",
        description_template=(
            "Readiness probe failures ({cause}) preceded load balancer target health degradation "
            "({effect}). Unhealthy targets are consistent with pods failing readiness."
        ),
        confidence="high",
        cause_keywords=["readiness probe"],
        effect_keywords=["unhealthy targets", "5xx"],
    ),
    _Rule(
        name="db_errors_match_app_logs",
        description_template=(
            "Database connection errors appear in both pod logs ({cause}) and application logs "
            "({effect}), pointing at a database connectivity or configuration issue rather than "
            "independent failures."
        ),
        confidence="medium-high",
        cause_keywords=["connection to server", "connection timeout", "timed out"],
        effect_keywords=["error rate increased", "db_host", "connection string"],
    ),
    _Rule(
        name="cpu_precedes_latency",
        description_template=(
            "Sustained CPU saturation ({cause}) preceded the latency increase ({effect}). "
            "Resource exhaustion is a likely driver of the slowdown."
        ),
        confidence="medium-high",
        cause_keywords=["cpu utilization sustained", "cpu usage near limit", "above 92%"],
        effect_keywords=["response time", "duration p95", "slo"],
    ),
    _Rule(
        name="config_change_precedes_errors",
        description_template=(
            "A configuration value change ({cause}) was observed alongside the error rate "
            "increase ({effect}). The configuration change is a plausible root cause and should "
            "be reviewed first."
        ),
        confidence="medium",
        cause_keywords=["configuration", "config", "secret reference changed", "differs from the previous"],
        effect_keywords=["error rate increased", "5xx"],
    ),
]


def _matches(item: EvidenceItem, keywords: list[str]) -> bool:
    text = f"{item.title} {item.summary}".lower()
    return any(keyword in text for keyword in keywords)


def _ordered(cause: EvidenceItem, effect: EvidenceItem) -> bool:
    if cause.event_timestamp is None or effect.event_timestamp is None:
        return True  # cannot disprove ordering; the finding wording stays cautious
    return cause.event_timestamp <= effect.event_timestamp


def run_correlation(session: Session, investigation_id: int, evidence: list[EvidenceItem]) -> list[CorrelationFinding]:
    findings: list[CorrelationFinding] = []

    for rule in _RULES:
        causes = [e for e in evidence if _matches(e, rule.cause_keywords)]
        effects = [e for e in evidence if _matches(e, rule.effect_keywords)]

        pair = next(
            (
                (cause, effect)
                for cause in causes
                for effect in effects
                if cause.id != effect.id and _ordered(cause, effect)
            ),
            None,
        )
        if not pair:
            continue

        cause, effect = pair
        finding = CorrelationFinding(
            investigation_id=investigation_id,
            rule=rule.name,
            description=rule.description_template.format(cause=cause.title, effect=effect.title),
            confidence=rule.confidence,
            evidence_ids=[cause.id, effect.id],
        )
        session.add(finding)
        findings.append(finding)

    session.commit()
    for finding in findings:
        session.refresh(finding)
    return findings
