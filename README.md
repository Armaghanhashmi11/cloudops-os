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

## Demo walkthrough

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

## Safety guarantees

These hold everywhere in the product, not just in the demo flow above:

- **Mock mode is hard-locked.** There is no code path that calls a real AWS, Azure, GCP,
  or Kubernetes API to create or change anything.
- **No `terraform apply`, no `kubectl apply`, no real command execution.** Generated
  Terraform, Kubernetes YAML, and CLI commands are for review only.
- **Every plan requires human approval** before it can move past `planned_not_created` /
  `proposed`, and approval itself requires the `approver` (or `admin`) role — enforced by
  the API, not just hidden in the UI.
- **Every lifecycle step is audited.** Nothing above happens silently.

## Project structure

```text
apps/
  api/            FastAPI + SQLModel backend
    app/
      models/     SQLModel tables — infrastructure, app_deployment, investigation,
                  evidence, report, correlation, remediation, deployment, terraform,
                  connector, user, audit_log, workspace
      schemas/    Pydantic request/response schemas
      connectors/ BaseConnector interface + mock AWS/Azure/GCP/Kubernetes/monitoring
                  connectors (aws_boto3.py / kubernetes_client.py are stubs for a
                  future live-connector phase)
      services/   infrastructure_service, app_deployment_service, investigation_orchestrator,
                  correlation_engine, remediation_planner, execution_engine,
                  deployment_intelligence, terraform_service, audit_logger
      safety/     policies.py (blocked-action registry), redaction.py (secret masking)
      api/routes/ infrastructure, app_deployment, investigations, remediation,
                  deployments, terraform, connectors, audit_logs, users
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
```

## Extending to real connectors (future work)

`app/connectors/aws_boto3.py` and `app/connectors/kubernetes_client.py` are stub
implementations of the same `BaseConnector` interface the mock connectors use. Implement
them, set `AWS_CONNECTOR_MODE=live` / `KUBERNETES_CONNECTOR_MODE=live` in `.env`, and the
rest of the platform needs no changes. Swapping the AI layer to a real LLM works the same
way via `AI_PROVIDER=openai` and `app/ai/openai_provider.py`. Real infrastructure
provisioning (an actual `terraform apply` / `kubectl apply` path) is a deliberate,
reviewable future addition — not a config flag — precisely because it doesn't exist
today.

See `docs/PHASES.md` for the phase-by-phase history behind this build and
`docs/SAFETY_RULES.md` for the full safety model.
