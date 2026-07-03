# Prompt for Phase 2: Incident Timeline and Correlation Engine

Build Phase 2 of our professional AI SRE and CloudOps platform.

Phase 1 already has investigation requests, mock AWS/Kubernetes connectors, evidence collection, and incident reports.

Now implement an incident timeline and correlation engine.

## Goal

The system should correlate evidence across AWS, Kubernetes, logs, metrics, and deployment history to produce a clear incident timeline and likely root cause.

## Required Features

1. Evidence timestamp normalization.
2. Incident timeline data model.
3. Timeline builder service.
4. Correlation rules engine.
5. Kubernetes event correlation.
6. Pod restart and CrashLoopBackOff detection.
7. ALB target health correlation.
8. CloudWatch metric anomaly placeholder.
9. Deployment event placeholder.
10. Timeline UI component.
11. Confidence scoring.

## Example Output

- 13:02 — Deployment completed.
- 13:05 — New pods started.
- 13:07 — Readiness probe failures started.
- 13:09 — ALB target health dropped.
- 13:10 — 5xx errors increased.

Likely root cause: recent deployment caused readiness probe failures.
Confidence: medium-high.

## Restrictions

Still read-only.
Do not execute remediation.
Do not modify cloud or Kubernetes resources.

## Quality Requirement

The timeline must be evidence-based. If evidence is missing, clearly say what is missing.
