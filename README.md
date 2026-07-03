# CloudOps OS

**Prompt-driven cloud infrastructure — designed, deployed, monitored, fixed, and audited, end to end.**

CloudOps OS takes a plain-language description of an environment and turns it into a
provider-specific architecture plan, a diagram, cloud-console steps, and mock Terraform —
then carries that same environment through deployment, incident investigation, safe
remediation, and a full audit trail. Everything runs in **mock / read-only mode**: no
AWS, Azure, GCP, or Kubernetes resource is ever created, and no command is ever really
executed.

> Presenting this to someone? See [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md) for a 5–7 minute,
> click-by-click walkthrough with talking points for recruiters, hiring managers,
> investors, and cloud partners.

> Connecting a real cluster? The Kubernetes page can optionally read a real cluster
> **read-only** (`get`/`list`/`watch` only — no writes, no `kubectl apply`, ever). See
> [`KUBERNETES_READONLY_SETUP.md`](KUBERNETES_READONLY_SETUP.md).

## The lifecycle

The product is organized around one continuous lifecycle, and the navigation follows it
top to bottom:

| # | Stage | Page | What happens |
|---|-------|------|--------------|
| 1 | **Build** | Build Infrastructure (`/`) | Describe an environment in a prompt → get a provider-specific architecture plan, diagram, console steps, and mock Terraform/YAML/CLI output. |
| 2 | **Deploy** | Deploy Application (`/deploy`) | Ship an app onto a previously built (mock) infrastructure plan; the deployment steps adapt automatically depending on whether the target includes Kubernetes. |
| 3 | **Monitor** | Monitor & Troubleshoot (`/investigations`) | Ask a natural-language question about production; the platform collects (mock) evidence, correlates it, and produces an incident report with an evidence path and a signal map. |
| 4 | **Fix** | Remediation Plans (`/remediation`) | Turn an incident report into a proposed remediation plan with risk, blast radius, and rollback — approve it, then execute it in simulated mode only. |
| 5 | **Audit** | Audit Log (`/audit-logs`) | Every step from every stage above — plan generated, plan approved, investigation run, remediation approved, action executed — lands in one append-only ledger. |

A **Lifecycle Dashboard** (`/dashboard`) gives a single bird's-eye view across all five
stages at once. Supporting pages — Cloud Providers, Kubernetes, Terraform, Deployment
Risk — sit under **Infrastructure** and **Operate** in the sidebar and feed into the
stages above rather than standing apart from them.

## Quick start

**Backend** (FastAPI + SQLModel, port 8000):

```bash
cd apps/api
python -m venv .venv
./.venv/Scripts/activate      # on macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend** (Next.js, port 3000):

```bash
cd apps/web
npm install
npm run dev
```

Open `http://localhost:3000`. No configuration is required — the backend defaults to a
local SQLite file and mock connectors, and the frontend defaults to
`http://localhost:8000/api`. Copy `.env.example` to `.env` at the repo root if you want to
change any of that (see the file for every available option, including the optional
Postgres/Docker Compose setup).

**Run the backend tests:**

```bash
cd apps/api
python -m pytest
```

## Demo flow

This is the exact flow to run end to end — every step below is real, using the running
app, not a script.

1. **Open Build Infrastructure** (`/`, the home page).
2. **Enter an AWS prompt** — click the first example chip or type your own:
   > *"Create an AWS production environment in eu-central-1 with VPC, 2 public subnets,
   > 2 private subnets, ALB, EC2 Auto Scaling group, RDS database, S3 bucket, CloudWatch
   > monitoring, and EKS cluster."*
3. **Click "Generate architecture plan."** The system returns a structured **architecture
   plan** — network, compute, load balancer, database, storage, Kubernetes, IAM/security,
   and monitoring — plus an estimated monthly cost and risk level.
4. **Review the infrastructure diagram** — the request path (Internet → Load Balancer →
   Public Subnet → EC2/App → Private Subnet → Database) and, since this prompt asked for
   EKS, the Kubernetes chain (Cluster → Nodes → Pods → Service → Ingress).
5. **Open the Console Steps tab** — the exact AWS Console click-path: open the VPC
   console, create the VPC, create the subnets, attach the internet gateway, configure
   route tables, create security groups, create the ALB, attach the target group,
   configure RDS, configure CloudWatch, create the EKS cluster.
6. **Open the Terraform tab** for a Terraform preview of the same plan (Kubernetes YAML
   and CLI Commands tabs are also generated).
7. **Click Approve.** The plan's status moves from `planned_not_created` to
   `approved_not_created` — it has been reviewed, but nothing has been provisioned.
8. **Go to Deploy Application** (`/deploy`), pick the infrastructure plan you just built
   as the target, name an app and image, and generate a deployment plan. Approve it the
   same way.
9. **Go to Monitor & Troubleshoot** (`/investigations`) and ask an incident question —
   e.g. *"Why is my production API unhealthy?"* The platform returns an incident report
   with an **evidence path** (the causal chain from the triggering deployment to the
   production impact) and a **signal map** (the same architecture graph, now with the
   affected edges highlighted).
10. **Generate a remediation plan** from that report, **approve** it as an approver-role
    user, then **execute** an approved action — this runs in mock mode only and records a
    dry-run and a simulated-success output.
11. **Open the Audit Log** (`/audit-logs`). Every action from steps 1–10 — the
    infrastructure plan, its approval, the deployment plan, the investigation, the
    remediation plan, its approval, and the mock execution — appears in one
    chronologically numbered ledger.

## Safety-first architecture

These hold everywhere in the product, not just in the demo flow above:

- **Mock mode is hard-locked.** There is no code path that calls a real AWS, Azure, GCP,
  or Kubernetes API to create or change anything.
- **No `terraform apply`, no `kubectl apply`, no real command execution.** Generated
  Terraform, Kubernetes YAML, and CLI commands are for review only.
- **Every plan requires human approval** before it can move past `planned_not_created` /
  `proposed`, and approval itself requires the `approver` (or `admin`) role — enforced by
  the API, not just hidden in the UI.
- **Every lifecycle step is audited.** Nothing above happens silently.
- **Two dedicated backend tests guard this contract**: one asserts the API exposes no
  `PUT`/`PATCH`/`DELETE` endpoint anywhere, and one asserts no route path contains
  `apply`. Any future endpoint that violates either fails CI, not just review.

## Current limitations

Stated plainly, so nobody mistakes the current build for more than it is:

- **Most connectors are mocked.** AWS, Azure, GCP, and monitoring evidence come from a
  scenario library (`app/connectors/scenarios.py`), not live accounts — there is
  nothing to authenticate against because nothing real is called. **Kubernetes is the
  one exception**: set `KUBERNETES_CONNECTOR_MODE=kubernetes_readonly` to read a real
  cluster (still strictly read-only) — see
  [`KUBERNETES_READONLY_SETUP.md`](KUBERNETES_READONLY_SETUP.md). Mock stays the default.
- **The AI layer is rule-based, not an LLM.** `app/ai/mock_provider.py` grounds every
  report in stored evidence deterministically; no API key, network call, or model
  inference is involved by default.
- **Single-workspace, demo-style auth.** Roles (`viewer`/`engineer`/`approver`/`admin`)
  are enforced server-side, but there's no multi-tenant account system or real
  session-based login — the "Acting as" selector stands in for that.
- **No persistence beyond local SQLite by default.** Postgres is wired up via
  `docker-compose.yml` but isn't required or used unless you opt in.
- **Kubernetes real mode has no live metrics, no pagination, and no multi-cluster
  support** — see "What is not supported yet" in
  [`KUBERNETES_READONLY_SETUP.md`](KUBERNETES_READONLY_SETUP.md) for the full list.

## Next planned integrations

**Done:** live, read-only Kubernetes connectivity — `app/connectors/kubernetes_client.py`
is a real implementation (not a stub) gated by
`KUBERNETES_CONNECTOR_MODE=kubernetes_readonly`. See
[`KUBERNETES_READONLY_SETUP.md`](KUBERNETES_READONLY_SETUP.md).

`app/connectors/aws_boto3.py` is still a stub implementation of the same `BaseConnector`
interface the mock connectors use — the shape of the work is already in the repo, just
not wired live. Planned, in rough order:

1. **Live read-only AWS connector** — implement `aws_boto3.py` against real
   CloudWatch/EC2/RDS APIs, gated by `AWS_CONNECTOR_MODE=live`, still strictly read-only
   (same pattern the Kubernetes connector now follows).
2. **Real LLM provider** — swap `app/ai/mock_provider.py` for `app/ai/openai_provider.py`
   via `AI_PROVIDER=openai`, keeping the same evidence-grounded report contract.
3. **A reviewable, human-gated `terraform apply` / `kubectl apply` path** — explicitly
   not a config flag. This is a deliberate, separately-designed addition once the
   read-only integrations above are trusted in production, not something toggled on by
   accident.

Everything else in this repo today is mock/read-only by design.

## Project structure

```text
apps/
  api/            FastAPI + SQLModel backend
    app/
      models/     SQLModel tables — infrastructure, app_deployment, investigation,
                  evidence, report, correlation, remediation, deployment, terraform,
                  connector, user, audit_log, workspace
      schemas/    Pydantic request/response schemas (incl. kubernetes.py)
      connectors/ BaseConnector interface + mock AWS/Azure/GCP/Kubernetes/monitoring
                  connectors. kubernetes_client.py is a real, read-only implementation
                  (KUBERNETES_CONNECTOR_MODE=kubernetes_readonly); aws_boto3.py is
                  still a stub for a future live-connector phase.
      services/   infrastructure_service, app_deployment_service, investigation_orchestrator,
                  correlation_engine, remediation_planner, execution_engine,
                  deployment_intelligence, terraform_service, audit_logger,
                  kubernetes_inspector (real cluster reads), kubernetes_mock_data,
                  kubernetes_service (mock/real dispatch)
      safety/     policies.py (blocked-action registry), redaction.py (secret masking)
      api/routes/ infrastructure, app_deployment, investigations, remediation,
                  deployments, terraform, connectors, audit_logs, users, kubernetes
                  (GET-only)
    tests/        pytest suite
  web/            Next.js + TypeScript + Tailwind frontend
    src/app/      Build Infrastructure (/), Deploy Application, Monitor & Troubleshoot,
                  Remediation Plans, Cloud Providers, Kubernetes, Terraform, Audit Log,
                  Lifecycle Dashboard
    src/components/
    src/lib/api.ts
docs/             Original phase-by-phase planning pack
docker-compose.yml
.env.example
KUBERNETES_READONLY_SETUP.md
```

See `docs/PHASES.md` for the phase-by-phase history behind this build and
`docs/SAFETY_RULES.md` for the full safety model.
