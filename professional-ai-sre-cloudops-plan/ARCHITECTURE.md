# Technical Architecture

## High-Level Architecture

The system should be designed as a professional AI SRE and CloudOps platform.

Core components:

1. Web Dashboard
2. Backend API
3. AI Orchestrator
4. Connector Layer
5. Evidence Collector
6. Correlation Engine
7. Remediation Planner
8. Approval Workflow
9. Execution Engine
10. Audit Log System
11. Database
12. Queue/Worker System

## Component Details

### 1. Web Dashboard

Purpose:

- User login.
- Cloud/Kubernetes connector setup.
- Ask investigation questions.
- View incident reports.
- View evidence and timeline.
- Approve or reject remediation plans.
- View audit history.

Recommended stack:

- Next.js
- TypeScript
- Tailwind CSS
- shadcn/ui optional

### 2. Backend API

Purpose:

- Auth/session handling.
- Store workspaces, connectors, incidents, reports.
- Manage investigation requests.
- Call workers.
- Provide API for frontend.

Recommended stack:

- FastAPI
- Pydantic
- SQLAlchemy or SQLModel
- PostgreSQL

### 3. AI Orchestrator

Purpose:

- Interpret user question.
- Decide which connectors to query.
- Request evidence.
- Summarize findings.
- Produce professional investigation report.
- Avoid hallucination by citing collected evidence.

Rules:

- Never invent cloud state.
- Always separate facts from assumptions.
- Always include confidence level.
- Always show evidence.
- Always suggest safe next steps.

### 4. Connector Layer

Initial connectors:

- AWS connector using boto3.
- Kubernetes connector using Kubernetes Python client.

Future connectors:

- Azure connector.
- GCP connector.
- Prometheus/Grafana connector.
- GitHub/GitLab/Jenkins connector.
- Terraform state connector.

### 5. Evidence Collector

Purpose:

Collect relevant operational data.

AWS evidence examples:

- EC2 status checks
- ALB target health
- ALB 4xx/5xx metrics
- CloudWatch metrics
- CloudWatch logs
- RDS status
- Lambda errors
- Security groups
- Route53 records

Kubernetes evidence examples:

- Pods
- Deployments
- ReplicaSets
- Services
- Ingress
- Events
- Pod logs
- Container restart count
- Resource usage if metrics-server available

### 6. Correlation Engine

Purpose:

Build a timeline and connect symptoms.

Correlation examples:

- Deployment happened before pod restarts.
- Pod readiness failures happened before ALB target failures.
- CPU spike happened before latency increase.
- Security group change happened before connectivity issue.
- Database connection errors match application logs.

### 7. Remediation Planner

Purpose:

Suggest fixes without automatically applying them.

Plan format:

- Problem summary
- Evidence
- Recommended action
- Risk level
- Blast radius
- Required approval
- Commands or IaC change
- Rollback plan

### 8. Approval Workflow

Purpose:

Protect production systems.

Every change must have:

- Human approval
- Clear diff/plan
- Risk warning
- Audit log
- Rollback plan

### 9. Execution Engine

Purpose:

Execute only whitelisted approved actions.

Execution must be disabled in early phases.

Allowed later:

- kubectl rollout restart deployment
- kubectl scale deployment
- kubectl rollout undo deployment
- terraform plan
- approved terraform apply
- restart safe non-critical service if configured

### 10. Audit Log System

Every important action must be stored:

- User request
- Evidence fetched
- AI summary
- Recommendation
- Approval/rejection
- Executed command/action
- Result
- Timestamp
- Actor

## Data Model Suggestions

Tables:

- users
- organizations
- workspaces
- cloud_connectors
- kubernetes_connectors
- investigation_requests
- evidence_items
- incident_reports
- remediation_plans
- approvals
- executions
- audit_logs

## Security Architecture

- Encrypt credentials.
- Prefer short-lived credentials.
- Use read-only roles first.
- Use least privilege.
- Store no raw secrets in logs.
- Mask sensitive data in AI context.
- Support self-hosted deployment for professional customers.

## First MVP Architecture

For Phase 1:

Frontend -> Backend API -> Investigation Service -> AWS/K8s Connectors -> Evidence Store -> AI Report Generator -> Incident Report UI

No execution engine is needed in Phase 1.
