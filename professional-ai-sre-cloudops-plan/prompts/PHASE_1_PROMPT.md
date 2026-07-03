# Prompt for Phase 1: Read-Only AI SRE Investigator

Use this prompt when asking Codex or Claude Code to start building.

---

Build Phase 1 of our professional AI SRE and CloudOps platform.

This is a production-minded platform for DevOps, SRE, cloud, and platform engineering teams. It is not a beginner tool.

Implement a Read-Only AI SRE Investigator MVP.

## Goal

The user should be able to ask an incident question such as:

"Why is production unhealthy?"
"Why are Kubernetes pods restarting?"
"Why is the API returning 5xx errors?"
"What changed before the incident?"

The system should collect read-only evidence from AWS and Kubernetes connectors, then generate a professional incident investigation report.

## Required Features

1. Next.js frontend dashboard.
2. FastAPI backend.
3. PostgreSQL database models.
4. Connector configuration models.
5. AWS connector interface.
6. Kubernetes connector interface.
7. Mock AWS connector for local testing.
8. Mock Kubernetes connector for local testing.
9. Investigation request API.
10. Evidence collection service.
11. AI report generator service.
12. Audit log model.
13. Incident report page.
14. `.env.example`.
15. README with local setup steps.

## Report Format

The generated report must include:

- Executive summary
- Affected systems
- Evidence collected
- Timeline if available
- Likely root cause
- Confidence level
- Recommended next steps
- Missing data
- Safety notes

## Restrictions

Phase 1 must be read-only.

Do not implement:

- Terraform apply
- Infrastructure creation
- Kubernetes restart
- Kubernetes scale
- Kubernetes rollback
- Cloud resource modification
- SSH command execution
- Destructive actions

## Design Requirements

Use clean interfaces so we can replace mock connectors with real AWS and Kubernetes connectors later.

Do not hardcode secrets.

Do not send raw credentials to the AI model.

Store audit logs for investigation requests and reports.

## Suggested Folder Structure

Use the repo structure from `implementation/INITIAL_REPO_STRUCTURE.md`.

## Expected Result

At the end of this phase, the app should run locally and allow a user to submit an incident question. The backend should collect mocked AWS/Kubernetes evidence and return a professional AI-style incident report.
