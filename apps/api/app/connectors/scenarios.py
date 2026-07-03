"""Shared mock-incident scenario library.

Phase 1 uses mock connectors so the platform is fully usable without real
AWS/Kubernetes credentials. To make the demo credible, all three mock
connectors (AWS, Kubernetes, monitoring) pull from the *same* scenario for a
given investigation question, so the evidence they return is correlated
(e.g. a Kubernetes pod restart lines up with an ALB unhealthy-target event
and a matching CloudWatch log line) instead of being random and unrelated.

Scenario selection is a simple keyword match against the natural-language
question. This is intentionally simple — it is a stand-in for real
connectors that will query actual cloud/cluster state in later phases.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass
class EvidenceSpec:
    resource_type: str
    resource_id: str
    title: str
    summary: str
    severity: str
    minutes_ago: float
    raw_data: dict


@dataclass
class Scenario:
    id: str
    keywords: list[str]
    aws: list[EvidenceSpec]
    kubernetes: list[EvidenceSpec]
    monitoring: list[EvidenceSpec]


DEPLOYMENT_READINESS_DB = Scenario(
    id="deployment_readiness_db",
    keywords=[
        "unhealthy", "api", "pod", "restart", "restarting", "deploy", "deployment",
        "database", "db", "5xx", "load balancer", "alb", "target", "crash",
        "crashloopbackoff", "production",
    ],
    aws=[
        EvidenceSpec(
            resource_type="alb_target_group",
            resource_id="tg-prod-api",
            title="ALB target group reports unhealthy targets",
            summary="Target group 'tg-prod-api' has 2 of 4 targets marked unhealthy by the HTTP health check.",
            severity="critical",
            minutes_ago=6,
            raw_data={"healthy_targets": 2, "unhealthy_targets": 2, "health_check_path": "/healthz"},
        ),
        EvidenceSpec(
            resource_type="alb_metric",
            resource_id="alb-prod-api",
            title="ALB 5xx error rate increased",
            summary="5xx responses from the production ALB rose from ~0.2% to 8.4% over the last 5 minutes.",
            severity="critical",
            minutes_ago=5,
            raw_data={"baseline_5xx_pct": 0.2, "current_5xx_pct": 8.4},
        ),
        EvidenceSpec(
            resource_type="ec2_instance",
            resource_id="i-0a1b2c3d4e5f",
            title="EC2 CPU utilization within normal range",
            summary="Application host CPU utilization is 34%, consistent with the 7-day baseline.",
            severity="info",
            minutes_ago=2,
            raw_data={"cpu_pct": 34},
        ),
        EvidenceSpec(
            resource_type="rds_instance",
            resource_id="prod-postgres-primary",
            title="RDS connection count near configured max",
            summary="Database connection count is at 92% of max_connections, up from a 40% baseline.",
            severity="warning",
            minutes_ago=7,
            raw_data={"connections": 184, "max_connections": 200},
        ),
    ],
    kubernetes=[
        EvidenceSpec(
            resource_type="deployment",
            resource_id="deploy/api",
            title="Deployment 'api' rolled out a new revision",
            summary="Deployment 'api' in namespace 'production' rolled out revision 47, replacing revision 46.",
            severity="info",
            minutes_ago=13,
            raw_data={"revision": 47, "previous_revision": 46, "namespace": "production"},
        ),
        EvidenceSpec(
            resource_type="pod",
            resource_id="api-7d9f9c6b7-x2kq1",
            title="Pod restarted 6 times in 20 minutes",
            summary="Pod 'api-7d9f9c6b7-x2kq1' has restarted 6 times in the last 20 minutes with reason CrashLoopBackOff.",
            severity="critical",
            minutes_ago=8,
            raw_data={"restart_count": 6, "reason": "CrashLoopBackOff"},
        ),
        EvidenceSpec(
            resource_type="pod",
            resource_id="api-7d9f9c6b7-x2kq1",
            title="Readiness probe failing",
            summary="Readiness probe on 'api-7d9f9c6b7-x2kq1' has failed 9 consecutive times (GET /healthz timeout).",
            severity="critical",
            minutes_ago=8,
            raw_data={"probe": "readiness", "path": "/healthz", "consecutive_failures": 9},
        ),
        EvidenceSpec(
            resource_type="event",
            resource_id="production/api",
            title="Kubernetes event: Unhealthy",
            summary="Event reason 'Unhealthy': Readiness probe failed: dial tcp: connect: connection refused.",
            severity="warning",
            minutes_ago=8,
            raw_data={"reason": "Unhealthy", "count": 11},
        ),
        EvidenceSpec(
            resource_type="pod",
            resource_id="api-7d9f9c6b7-x2kq1",
            title="Recent pod logs show database connection timeout",
            summary="Container logs contain repeated 'connection to server at db-config.internal timed out' errors starting after the new revision started.",
            severity="critical",
            minutes_ago=8,
            raw_data={"log_pattern": "connection to server ... timed out", "occurrences": 14},
        ),
    ],
    monitoring=[
        EvidenceSpec(
            resource_type="log_group",
            resource_id="/prod/api",
            title="Application error rate increased after latest deployment",
            summary="Error-level log lines increased from ~3/min to ~48/min beginning 8 minutes ago, shortly after revision 47 started.",
            severity="critical",
            minutes_ago=8,
            raw_data={"baseline_errors_per_min": 3, "current_errors_per_min": 48},
        ),
        EvidenceSpec(
            resource_type="log_group",
            resource_id="/prod/api",
            title="Database connection string / secret reference changed",
            summary="Application config log line shows DB_HOST resolved to 'db-config.internal', which differs from the previous stable value 'db-primary.internal'.",
            severity="warning",
            minutes_ago=8,
            raw_data={"previous_value": "db-primary.internal", "current_value": "db-config.internal"},
        ),
    ],
)


HIGH_CPU_LATENCY = Scenario(
    id="high_cpu_latency",
    keywords=["slow", "latency", "cpu", "ec2", "instance", "performance", "response time", "throttl"],
    aws=[
        EvidenceSpec(
            resource_type="ec2_instance",
            resource_id="i-0f7e6d5c4b3a",
            title="EC2 CPU utilization sustained above 92%",
            summary="Instance 'i-0f7e6d5c4b3a' (app-prod-2) has had CPU utilization above 92% for the last 15 minutes.",
            severity="critical",
            minutes_ago=15,
            raw_data={"cpu_pct": 94, "instance_type": "t3.large"},
        ),
        EvidenceSpec(
            resource_type="asg",
            resource_id="asg-app-prod",
            title="Auto Scaling group has not scaled out",
            summary="ASG 'asg-app-prod' remains at 2/2 desired capacity despite sustained high CPU; scale-out cooldown may be delaying response.",
            severity="warning",
            minutes_ago=10,
            raw_data={"desired": 2, "min": 2, "max": 6},
        ),
        EvidenceSpec(
            resource_type="alb_metric",
            resource_id="alb-prod-api",
            title="ALB target response time elevated",
            summary="p95 target response time increased from 180ms to 2100ms over the last 15 minutes.",
            severity="critical",
            minutes_ago=14,
            raw_data={"baseline_p95_ms": 180, "current_p95_ms": 2100},
        ),
    ],
    kubernetes=[
        EvidenceSpec(
            resource_type="pod",
            resource_id="worker-6c9f8d-abcde",
            title="Pod CPU usage near limit",
            summary="Pod 'worker-6c9f8d-abcde' is using 980m of a 1000m CPU limit, causing CPU throttling.",
            severity="warning",
            minutes_ago=12,
            raw_data={"cpu_usage_millicores": 980, "cpu_limit_millicores": 1000},
        ),
    ],
    monitoring=[
        EvidenceSpec(
            resource_type="metric",
            resource_id="app.request.duration",
            title="Request duration p95 breached SLO",
            summary="p95 request duration is 2.1s, above the 500ms SLO, correlated with sustained high CPU.",
            severity="critical",
            minutes_ago=14,
            raw_data={"slo_ms": 500, "current_p95_ms": 2100},
        ),
    ],
)


HEALTHY_BASELINE = Scenario(
    id="healthy_baseline",
    keywords=[],
    aws=[
        EvidenceSpec(
            resource_type="alb_target_group",
            resource_id="tg-prod-api",
            title="ALB target group healthy",
            summary="All 4 targets in 'tg-prod-api' are passing health checks.",
            severity="info",
            minutes_ago=3,
            raw_data={"healthy_targets": 4, "unhealthy_targets": 0},
        ),
        EvidenceSpec(
            resource_type="ec2_instance",
            resource_id="i-0a1b2c3d4e5f",
            title="EC2 CPU utilization normal",
            summary="Application host CPU utilization is 28%, within the 7-day baseline.",
            severity="info",
            minutes_ago=3,
            raw_data={"cpu_pct": 28},
        ),
    ],
    kubernetes=[
        EvidenceSpec(
            resource_type="deployment",
            resource_id="deploy/api",
            title="Deployment stable",
            summary="Deployment 'api' has 4/4 replicas available with no restarts in the last hour.",
            severity="info",
            minutes_ago=5,
            raw_data={"available_replicas": 4, "desired_replicas": 4, "restarts_last_hour": 0},
        ),
    ],
    monitoring=[
        EvidenceSpec(
            resource_type="log_group",
            resource_id="/prod/api",
            title="Error rate within normal range",
            summary="Error-level log lines are at ~2/min, consistent with the 7-day baseline.",
            severity="info",
            minutes_ago=3,
            raw_data={"errors_per_min": 2},
        ),
    ],
)


SCENARIOS: list[Scenario] = [DEPLOYMENT_READINESS_DB, HIGH_CPU_LATENCY]
DEFAULT_SCENARIO = HEALTHY_BASELINE


def select_scenario(question: str) -> Scenario:
    """Pick the mock scenario whose keywords best match the question.

    Falls back to a healthy baseline when nothing matches, so the platform
    does not fabricate an incident when there is no evidence of one.
    """

    normalized = question.lower()
    best_scenario: Scenario | None = None
    best_score = 0

    for scenario in SCENARIOS:
        score = sum(1 for keyword in scenario.keywords if keyword in normalized)
        if score > best_score:
            best_score = score
            best_scenario = scenario

    return best_scenario or DEFAULT_SCENARIO
