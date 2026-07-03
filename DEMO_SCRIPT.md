# CloudOps OS — Demo Script

**Length:** 5–7 minutes
**Story:** Build → Deploy → Monitor → Fix → Audit
**You'll need:** the API running on `:8000` and the web app running on `:3000`, browser
open to `http://localhost:3000`.

---

## Audience quick-calibration

Read this once before you present, then don't think about it again — the core script
below works for everyone. Adjust only the **opening** and **closing** lines using the
cues here.

| Audience | Lead with | Close with |
|---|---|---|
| **Recruiter** | "One build, full stack — backend API design, data modeling, frontend, and safety-critical systems thinking." | Offer to walk through the code, not just the UI. |
| **DevOps/SRE hiring manager** | This maps to a real on-call workflow, not a toy demo. | Root cause via correlation, remediation with blast radius stated up front, audit trail that would hold up in a postmortem. |
| **Startup / investor** | Safety-first is the wedge, not a limitation. | The same pipeline extends to real provisioning behind the same approval gates — that's the next milestone, not a rebuild. |
| **Cloud partner** | Every provider goes through the same plan → diagram → console steps → IaC → approval pipeline. | Adding a cloud is a connector and a template set, not a rewrite. |

---

## Timing at a glance

| Time | Stage |
|---|---|
| 0:00–0:20 | Opening pitch |
| 0:20–1:50 | 1. Build Infrastructure |
| 1:50–2:35 | 2. Deploy Application |
| 2:35–4:05 | 3. Monitor & Troubleshoot |
| 4:05–5:05 | 4. Remediate |
| 5:05–5:35 | 5. Audit |
| 5:35–6:05 | Safety recap |
| 6:05–6:30 | Closing pitch |

---

## Opening pitch (0:00–0:20)

> "CloudOps OS is a prompt-driven cloud operations platform. You describe the
> infrastructure you need in plain language, and it carries that same environment
> through the full operational lifecycle — build it, deploy an app onto it, monitor it,
> fix what breaks, and audit everything that happened. One thing up front: every plan,
> approval, and audit record you're about to see is real. Every write to an actual cloud
> account or cluster is simulated. Nothing today can touch real infrastructure — you can
> see that in the header the whole time: `MOCK MODE`, `READ-ONLY SAFE`."

*(Point at the top-right status badges as you say that last line — it's the fastest way to earn trust in the first 20 seconds.)*

---

## 1. Build Infrastructure (0:20–1:50)

**Click path:** Open `http://localhost:3000` — it lands directly on **Build
Infrastructure**, the home page. Provider selector already has **AWS** selected; region
is already `eu-central-1`.

**Exact prompt** (click the first example chip, or type it live to show the field is
genuinely free text):

> Create an AWS production environment in eu-central-1 with VPC, 2 public subnets, 2
> private subnets, ALB, EC2 Auto Scaling group, RDS database, S3 bucket, CloudWatch
> monitoring, and EKS cluster.

Click **Generate architecture plan**.

### What to say — the plan output

> "This isn't a wall of generated text — it's a structured plan. Network, compute, load
> balancer, database, storage, Kubernetes, IAM and security, and monitoring are broken
> out separately, each with the specific resources it would create. On the right you get
> a monthly cost estimate, a risk rating, and security warnings it generated on its own —
> for example it's flagging that private subnets need an explicit NAT gateway, and that
> RDS has to stay private. Below that is the infrastructure diagram: the real request
> path, Internet through the load balancer into the app tier and down to the database,
> plus the Kubernetes chain, since this prompt asked for EKS."

### What to say — Console Steps tab

> "This tab is for whoever has to actually build this by hand in the AWS Console. It's
> not a generic checklist — it's the literal click path: open the VPC console, create the
> VPC, create the subnets, attach the internet gateway, configure route tables, create
> security groups, create the ALB, attach the target group, configure RDS, configure
> CloudWatch, create the EKS cluster. Pick Azure or GCP instead and you get that
> provider's equivalent console flow."

### What to say — Terraform tab

> "Same plan, generated as Terraform — there's also a Kubernetes YAML tab and a CLI
> Commands tab, since this environment includes EKS. This is meant to be committed and
> reviewed like any other code change. And — deliberately — there is no apply button
> anywhere in this platform. Generating Terraform and running it are two separate steps,
> on purpose."

### What to say — approving the plan (`planned_not_created` → `approved_not_created`)

> "Every plan is created with the status `planned_not_created` — designed, not built.
> When I click Approve, it moves to `approved_not_created`. That's not just a friendly UI
> label, that's the literal status string the API stores. A human has signed off, but the
> name itself tells you nothing has actually been provisioned. If I'd clicked Reject
> instead, it would say `rejected` and stop there. There is no status past this point —
> no code path in this build takes a plan into a real cloud account."

Click **Approve**. The stamp changes from *Planned — not created* to *Approved — not
created*.

---

## 2. Deploy Application (1:50–2:35)

**Click path:** Sidebar → **Deploy Application**. Target dropdown → select the plan you
just approved. App name: `checkout-service`. Image: `checkout-service:1.4.0`. Click
**Generate deployment plan**, then **Approve**.

### What to say

> "Once infrastructure is approved, the next stage is shipping an app onto it. I'll
> target the environment I just built, name the service, and generate a plan. Watch the
> steps — because this target includes Kubernetes, it says apply the Deployment and
> Service manifests and roll out through the Ingress controller, not update an Auto
> Scaling launch template. Point at a plain EC2/ALB environment instead and you'd get
> that path. Same approval gate, same `planned_not_created` status, same safety model."

---

## 3. Monitor & Troubleshoot (2:35–4:05)

**Click path:** Sidebar → **Monitor & Troubleshoot**. Click the example chip *"Why is my
production API unhealthy?"* (or type it). Click **Investigate**.

### What to say

> "This is where the platform switches from planning to diagnosing. I'm asking a plain
> question about production health — the same way an on-call engineer would ask it in
> Slack. Behind the scenes it collects evidence from AWS, Kubernetes, and monitoring,
> correlates it, and returns an incident report.
>
> Two things worth slowing down on. The evidence path on the left is the actual causal
> chain — deployment rolled out, pods started restarting, readiness checks started
> failing, the load balancer marked targets unhealthy, users saw errors — and every step
> is tagged with its source, its confidence, and the specific evidence ID it's grounded
> in. Nothing here is invented; every claim traces back to a stored evidence record.
>
> On the right, the signal map is the *same* infrastructure graph you saw on Build
> Infrastructure, except now the edges actually implicated in this incident are lit up.
> Same mental model, just reading live signal instead of a plan."

*(Optional, if you have time: scroll to Correlation chain and Evidence collected to show the "why this matters" reasoning and the raw evidence behind each finding.)*

---

## 4. Remediate (4:05–5:05)

**Click path:** On the investigation page, click **Generate remediation plan**. On the
plan page, click **Approve plan** (the demo user is already acting as the on-call lead,
an approver role — no dropdown change needed). Click **Execute (simulated)** on one
action.

### What to say

> "One click turns the report into a proposed remediation plan. Each action carries its
> own risk level, blast radius, and rollback plan, and the exact command that would run
> is shown up front — nothing is hidden until execution time.
>
> Role matters here: only an approver or admin can approve or execute anything — that's
> enforced by the API, not just hidden in the UI. I'm approving as the on-call lead.
>
> Now watch execution. The record shows a dry run, then a simulated success, and states
> explicitly that no real infrastructure was contacted. That's not a setting someone
> could accidentally flip — the execution engine is hard-locked to mock mode in the
> code."

---

## 5. Audit (5:05–5:35)

**Click path:** Sidebar → **Audit Log**.

### What to say

> "Every single thing I just did — the infrastructure plan, its approval, the deployment
> plan, the investigation, the remediation plan, its approval, the execution — is in one
> chronological, numbered ledger. Nothing in this platform happens silently. For a
> compliance or platform team, this is the piece that matters most: full traceability of
> who did what, when, across the *entire* lifecycle — not just inside one feature."

---

## Safety recap (5:35–6:05)

> "To be direct about what this is and isn't: this build never calls a real AWS, Azure,
> GCP, or Kubernetes API to create or change anything. There's no `terraform apply`, no
> `kubectl apply`, no real command execution anywhere in the codebase — I can show you
> that in the source, not just tell you. Every plan requires human approval, approval
> requires an approver or admin role enforced server-side, and every step is audited.
> This isn't a feature flag. It's the architecture."

---

## Closing pitch (6:05–6:30)

> "That's the full lifecycle in under seven minutes — build, deploy, monitor, fix, and
> audit, for one environment, driven by natural language, with safety and approval built
> in at every step instead of bolted on afterward."

Then add the one audience-specific line from the calibration table above, and stop
talking — let the last screen (Audit Log) sit for a second before questions.

---

## Appendix: exact strings to copy-paste

- **AWS prompt:** `Create an AWS production environment in eu-central-1 with VPC, 2 public subnets, 2 private subnets, ALB, EC2 Auto Scaling group, RDS database, S3 bucket, CloudWatch monitoring, and EKS cluster.`
- **App name:** `checkout-service`
- **Image:** `checkout-service:1.4.0`
- **Incident question:** `Why is my production API unhealthy?`

## If something goes wrong

- **Blank page / API errors in console:** backend isn't running. `cd apps/api && uvicorn app.main:app --reload --port 8000`, confirm with `curl http://localhost:8000/api/health`.
- **Frontend won't load:** `cd apps/web && npm run dev`, then reload `http://localhost:3000`.
- **Approve/Execute buttons missing on a remediation plan:** the acting user isn't an approver. Use the "Acting as" dropdown and pick `On-Call Lead` or `Platform Admin`.
- **Ran the demo before and the numbers look different:** that's expected — every run creates new plans and investigations, and the audit log just keeps counting up. No reset needed between demos.
