# CloudOps AI — Project Summary

A professional AI SRE & CloudOps automation platform, built end-to-end from a planning pack into a
working, tested, fully-styled local application. This document summarizes everything that has
been built so far: architecture, phases, features, design system, and current status.

For setup instructions and a guided demo script, see [`README.md`](README.md). For the original
product vision and phase roadmap, see [`docs/`](docs/).

---

## 1. What this is

A read-only-first, approval-gated AI SRE investigation platform for DevOps, SRE, and platform
engineering teams. A user asks a natural-language incident question ("Why is my production API
unhealthy?"), the platform collects evidence from (mock) AWS/Kubernetes/monitoring/Azure/GCP
connectors, correlates it into an explainable root-cause report, and — only with explicit human
approval — can simulate remediation, all fully audited.

**Nothing in this build touches real infrastructure.** Every connector is mocked, every execution
is simulated, and there is no code path capable of a live cloud/Kubernetes/Terraform write.

---

## 2. Tech stack

| Layer | Technology |
|---|---|
| Backend | FastAPI (Python), SQLModel, SQLite (default) / PostgreSQL (via Docker Compose) |
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| Fonts | Inter (UI text), JetBrains Mono (commands/logs/technical content) |
| Icons | lucide-react (single consistent SVG icon library) |
| Testing | pytest (backend, 24 tests) |
| Local dev | Docker Compose (optional Postgres), zero-setup SQLite by default |

---

## 3. Backend — implemented phases

All phases live in `apps/api/app`. Every phase is read-only or approval-gated; there is no
autonomous execution anywhere in the codebase.

### Phase 1 — Read-only AI SRE Investigator
- Natural-language investigation requests (`POST /api/investigations`, `.../run`).
- Three mock connectors sharing a correlated scenario library (`connectors/scenarios.py`) so AWS,
  Kubernetes, and monitoring evidence line up for a given incident (e.g. a pod restart, an ALB
  unhealthy-target event, and a matching log line all point at the same root cause).
- Rule-based, evidence-grounded AI report generator (`ai/mock_provider.py`) — no LLM/API key
  required, never invents cloud state, always states a confidence level.
- Full incident report: executive summary, affected systems, timeline, root cause, confidence,
  risk, recommended next steps, missing data, safety notes.
- Audit logging (`audit_logger.py`) on every lifecycle step.

### Phase 2 — Correlation engine
- Five explainable correlation rules (`services/correlation_engine.py`):
  deployment→restarts, readiness→LB failures, DB errors matching app logs, CPU→latency,
  config-change→errors.
- Every finding is grounded in specific evidence item IDs — never inferred without evidence.

### Phase 3 — Remediation planner
- `services/remediation_planner.py` turns an incident report into an ordered plan: exact
  commands, per-step risk, blast radius, rollback plan.
- Plans are proposals only — nothing executes at this stage.

### Phase 4 — Approval workflow + simulated execution
- `services/execution_engine.py`: execution is **hard-locked to mock mode in code**
  (`EXECUTION_MODE = "mock"`), not a config flag.
- Triple safety gate: (1) explicit human approval from an approver/admin role, (2) action must be
  in the `ALLOWED_ACTIONS` allow-list, (3) action must not be in `BLOCKED_ACTIONS`. Manual review
  steps can never be executed by the platform.
- "Execution" produces a dry-run record plus a `[MOCK EXECUTION]` result — no cloud/Kubernetes API
  is ever called.

### Phase 5 — Deployment intelligence
- Mock CI/CD deployment history with a heuristic release-risk score (config changes, hotfixes,
  off-hours deploys, failed/rolled-back pipelines all raise the score).

### Phase 6 — Terraform automation (generation only, never apply)
- Prompt → generated Terraform module (S3/VPC/EC2 templates, encrypted & access-blocked by
  default) → mock `validate`/`plan` output → cost & security warnings → approve/reject.
- Approved status is literally `approved_not_applied`. **There is no apply endpoint** — a test
  (`test_terraform_has_no_apply_endpoint`) asserts this against the live OpenAPI schema.

### Phase 7 — Multi-cloud mock connectors
- Mock Azure and GCP connectors (`connectors/azure_mock.py`, `gcp_mock.py`) that only contribute
  evidence when the question mentions their platform, keeping AWS/K8s investigations noise-free.

### Phase 8 — RBAC
- Four seeded roles: `viewer`, `engineer`, `approver`, `admin`, with a role hierarchy enforced on
  approval and execution endpoints (`api/deps.py::require_role`).

### Safety architecture (`app/safety/`)
- `policies.py` — hard read-only lock for investigations, mock-only lock for execution, an
  allow-list and deny-list for remediation actions.
- `redaction.py` — masks anything that looks like a secret/token/password before it's persisted
  or handed to the AI layer.

### Backend tests
**24 passing tests** across `apps/api/tests/`:
- `test_health.py`, `test_investigation_flow.py` — Phase 1 core flow, connector seeding.
- `test_safety.py` — blocked-action registry, redaction, and asserts the API exposes **no
  DELETE/PUT/PATCH endpoints anywhere**.
- `test_phases_2_to_8.py` — correlation grounding, plan generation, approval RBAC gating,
  mock-only execution, manual-step refusal, rejected-plan refusal, deployment risk scoring,
  Terraform generation/no-apply, multi-cloud evidence isolation, seeded user roles.

Run with: `cd apps/api && python -m pytest`

---

## 4. Frontend — pages & design system

### Pages (`apps/web/src/app`)
| Route | Purpose |
|---|---|
| `/` | Product overview: hero, live platform stats, 7 value cards, guided demo flow, safety strip |
| `/investigations`, `/investigations/new` | Ask an incident question |
| `/investigations/[id]` | Full incident report: stats, root cause, correlations, timeline, evidence, safety notes |
| `/remediation`, `/remediation/[id]` | Plan list and detail: stepper, RBAC panel, approve/reject, simulated execution |
| `/deployments` | Release-intelligence dashboard with risk meters |
| `/terraform` | Prompt-to-module generation, mock validate/plan, warnings, approve/reject |
| `/connectors` | Connector registry (mock AWS/K8s/monitoring), add-connector form |
| `/audit-logs` | Color-coded lifecycle timeline |

### Design system (`apps/web/src/components/ui.tsx`, `icons.tsx`, `globals.css`, `tailwind.config.ts`)
- **Typography**: Inter for UI text, JetBrains Mono for commands/logs/evidence IDs/Terraform
  output, loaded via `next/font/google`. Base 16px body, 1.5 line-height, 600–700 weight headings,
  500 weight labels.
- **Icons**: single consistent library (`lucide-react`), wrapped so every icon shares the same
  1.75 stroke width regardless of call site.
- **Semantic color tokens**: CSS variables (`--surface*`, `--text-*`, `--status-*`) mapped through
  Tailwind (`surface-*`, `ink-*`, `status-*`) instead of raw hex in components.
- **Accessibility**: visible `:focus-visible` ring globally, `prefers-reduced-motion` support,
  skip-to-content link, and status badges that pair color with an icon + text label (never color
  alone).
- **Shared primitives**: `Badge`, `Card`, `StatCard`, `PageHeader`, `ConfidenceMeter`,
  `RiskMeter`, `SafetyBanner`, `SafetyGuarantees`, `CodeBlock` (with copy button), `Loading`,
  `EmptyState`, `ErrorState`, and a `PrimaryButton`/`SecondaryButton`/`DangerButton` set with full
  hover/focus/active/disabled states.
- **Safety messaging**: a single `SafetyGuarantees` component (MOCK MODE, no real infrastructure
  touched, no destructive actions, human approval required, audit log enabled) reused verbatim
  across the overview, remediation, Terraform, and report pages.

---

## 5. Directory structure

```text
CloudOps AI/
  README.md                  Setup instructions + guided demo flow
  PROJECT_SUMMARY.md          This file
  docs/                       Original planning pack (product brief, phases, architecture, safety rules)
  docker-compose.yml
  .env.example

  apps/
    api/                      FastAPI backend
      app/
        models/                SQLModel tables (investigation, evidence, report, correlation,
                                 remediation, deployment, terraform, user, audit_log, ...)
        connectors/            BaseConnector interface + mock aws/kubernetes/monitoring/azure/gcp
                                 (aws_boto3.py / kubernetes_client.py are unimplemented live stubs)
        ai/                    Provider abstraction (mock rule-based provider; openai stub)
        services/               investigation_orchestrator, evidence_collector, report_generator,
                                 correlation_engine, remediation_planner, execution_engine,
                                 deployment_intelligence, terraform_service, audit_logger
        safety/                 policies.py (allow/deny lists, mock-mode lock), redaction.py
        api/routes/              investigations, connectors, remediation, deployments, terraform,
                                 users, audit-logs
      tests/                   24 pytest tests

    web/                      Next.js frontend
      src/
        app/                   One folder per route (see table above)
        components/            ui.tsx (design system), icons.tsx (lucide wrapper), SideNav,
                                 TopHeader, ReportSummary, CorrelationFindings, EvidenceTable,
                                 TimelineView, ConnectorSettings, AuditLogTable, ...
        lib/api.ts              Typed fetch client for every backend endpoint
        types/                  Shared TypeScript types mirroring backend schemas
```

---

## 6. Current status

- **Backend**: all 8 phases implemented, 24/24 tests passing.
- **Frontend**: all 8 pages implemented and restyled with the enterprise design system.
- **Verified live**: full demo flow (ask → report → correlations → generate plan → approve →
  simulated execute → deployments → Terraform generate/approve → audit log) exercised in-browser
  with zero console or server errors.
- **Not implemented (by design)**: real AWS/Azure/GCP/Kubernetes credentials or SDK calls, real
  Terraform apply, real command execution, SSO/enterprise auth. These are explicitly out of scope
  until the mock-mode platform has been validated, per the original phase roadmap in
  [`docs/PHASES.md`](docs/PHASES.md).

---

## 7. Next steps (not started)

Per the roadmap, in order of likely priority:
1. Wire a real read-only AWS connector (`connectors/aws_boto3.py`) behind `AWS_CONNECTOR_MODE=live`.
2. Wire a real read-only Kubernetes connector (`connectors/kubernetes_client.py`) behind
   `KUBERNETES_CONNECTOR_MODE=live`.
3. Real LLM-backed AI provider (`ai/openai_provider.py`) behind `AI_PROVIDER=openai`.
4. Real Prometheus/CloudWatch Logs monitoring connector.
5. Enterprise auth (SSO/SAML/OIDC) replacing the seeded local users.

None of these should be started without an explicit go-ahead, since they introduce real
credentials and real infrastructure access.
