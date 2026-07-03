# Master Prompt for Codex / Claude Code

You are a senior software architect and AI engineering assistant. Build this project as a professional AI SRE and CloudOps platform, not as a beginner DevOps tutorial app.

## Product Vision

We are building a professional AI-powered SRE and CloudOps platform for DevOps, SRE, cloud, and platform engineering teams running production workloads on AWS, Kubernetes, Azure, and GCP.

The system should help engineers investigate incidents, analyze logs and metrics, understand root causes, recommend safe remediation, and later execute approved actions with strong safety controls.

## Important Positioning

This is not a beginner tool.

This is not a simple chatbot.

This is not an uncontrolled autonomous DevOps bot.

This is a professional platform for production infrastructure teams.

The goal is not to replace DevOps engineers. The goal is to reduce repetitive operational workload and help teams respond faster and safer.

## Build Strategy

Do not build the full platform at once.

Read the roadmap and implement only the requested phase.

Start with Phase 1: Read-Only AI SRE Investigator.

## Phase 1 Requirements

Build a working MVP that can:

1. Accept a natural language incident question.
2. Connect to AWS using read-only credentials.
3. Connect to Kubernetes using read-only kubeconfig or service account.
4. Collect relevant evidence.
5. Generate an incident investigation report.
6. Display evidence, likely root cause, confidence level, impact, and recommended next steps.

## Phase 1 Strict Restrictions

Do not implement write actions.
Do not implement terraform apply.
Do not implement cloud resource creation.
Do not implement Kubernetes restart, rollback, or scale.
Do not implement SSH command execution.
Do not store credentials in plaintext.

## Recommended Stack

Frontend:

- Next.js
- TypeScript
- Tailwind CSS

Backend:

- FastAPI
- Python
- PostgreSQL
- Redis optional for background jobs
- boto3 for AWS
- Kubernetes Python client

AI Layer:

- Create an LLM provider abstraction.
- Use environment variables for API keys.
- Do not hardcode provider-specific logic everywhere.

## Core Backend Modules

- auth placeholder
- workspace management
- connector management
- aws connector
- kubernetes connector
- evidence collector
- investigation orchestrator
- report generator
- audit logger

## Output Quality

Write clean, production-minded code.
Use typed models.
Add clear comments only where useful.
Add error handling.
Add README instructions.
Add `.env.example`.
Add Docker Compose for local development if possible.

## AI Report Format

Every incident report must include:

- Executive summary
- Affected systems
- Evidence collected
- Timeline if available
- Likely root cause
- Confidence level
- Recommended next steps
- What data was missing
- Safety notes

## Safety Requirement

The platform must be safe-first. In Phase 1, the system must only read data and generate reports.

## First Implementation Task

Create the initial repository structure and implement Phase 1 MVP skeleton with mocked connectors first, then real connector interfaces.

The code should be designed so real AWS and Kubernetes connectors can be plugged in cleanly.
