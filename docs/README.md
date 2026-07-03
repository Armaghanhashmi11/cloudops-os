# Professional AI SRE & CloudOps Platform

This planning pack is written for Codex, Claude Code, or any coding agent that will help build the project step by step.

The product is not a beginner DevOps tool. It is a professional AI-powered SRE and CloudOps platform for teams running production infrastructure on AWS, Azure, GCP, and Kubernetes.

## Product Positioning

We are building a professional AI SRE and CloudOps automation platform for DevOps, SRE, platform engineering teams, cloud consultancies, managed service providers, and companies running production systems.

The platform helps engineering teams:

- Investigate production incidents faster.
- Analyze cloud resources, logs, metrics, deployment history, Kubernetes events, and infrastructure state.
- Identify likely root causes with explainable reasoning.
- Recommend safe remediation steps.
- Execute approved fixes with strict safety, audit logs, and permission boundaries.
- Reduce repetitive operational workload and on-call firefighting.

The goal is not to replace DevOps engineers. The goal is to help DevOps and SRE teams focus on architecture, reliability, security, and delivery instead of repetitive manual troubleshooting.

## Recommended Build Order

Start with Phase 1 only. Do not build everything at once.

1. Read-only AI SRE Investigator for AWS and Kubernetes.
2. Incident analysis and root cause explanation.
3. Safe remediation planning with approval workflow.
4. Controlled execution of approved actions.
5. Deployment and infrastructure automation.
6. Multi-cloud expansion.
7. Enterprise features: self-hosting, RBAC, audit logs, compliance, integrations.

## Files in This Pack

- `PROJECT_BRIEF.md` — complete product brief and vision.
- `PHASES.md` — phase-by-phase roadmap.
- `ARCHITECTURE.md` — technical architecture.
- `SAFETY_RULES.md` — safety, access, and approval rules.
- `CODEX_MASTER_PROMPT.md` — main prompt to give Codex/Claude Code.
- `prompts/PHASE_1_PROMPT.md` — direct prompt for building Phase 1.
- `prompts/PHASE_2_PROMPT.md` — direct prompt for Phase 2.
- `product/BUSINESS_POSITIONING.md` — funding and customer positioning.
- `specs/MVP_REQUIREMENTS.md` — detailed MVP requirements.
- `implementation/INITIAL_REPO_STRUCTURE.md` — suggested repo structure.

## Instruction for Coding Agent

Read all files first. Then implement only the requested phase. Always use safety-first design. Do not create destructive automation without explicit approval workflow.
