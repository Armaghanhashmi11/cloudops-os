# Safety Rules for Professional AI SRE Platform

## Main Principle

The system must be safe for production environments. It must never blindly execute infrastructure changes, shell commands, Kubernetes actions, or cloud modifications.

## Phase 1 Rule

Phase 1 is read-only.

Allowed:

- Read cloud state.
- Read Kubernetes state.
- Read logs and metrics.
- Generate reports.
- Suggest remediation.

Not allowed:

- No writes.
- No deletes.
- No restart.
- No scale.
- No rollback.
- No terraform apply.
- No SSH command execution.

## General Safety Rules

1. Never execute destructive actions without explicit approval.
2. Always show a plan before execution.
3. Always show risk level.
4. Always show blast radius.
5. Always provide rollback plan.
6. Always create audit logs.
7. Never expose secrets in UI or AI context.
8. Never send raw credentials to the LLM.
9. Never allow unrestricted shell command execution.
10. Never allow wildcard admin automation by default.

## Dangerous Actions Blocked by Default

- Delete database.
- Drop tables.
- Delete S3 buckets.
- Delete Kubernetes namespace.
- Delete persistent volume.
- Terminate production instances.
- Disable backups.
- Disable monitoring.
- Disable logging.
- Disable encryption.
- Open security group inbound access to 0.0.0.0/0 on sensitive ports.
- Rotate or delete production secrets.
- Delete Terraform state.
- Force apply Terraform without review.

## AI Output Rules

The AI must clearly separate:

- Verified facts
- Evidence
- Assumptions
- Likely root cause
- Confidence level
- Recommended next steps

The AI must not claim certainty when evidence is incomplete.

Example correct wording:

"Based on the collected evidence, the most likely root cause is a failed deployment because pod readiness failures started three minutes after the latest deployment. Confidence: medium-high."

Example bad wording:

"The deployment definitely caused the outage."

## Credential Rules

- Use read-only AWS IAM role for Phase 1.
- Use read-only Kubernetes RBAC for Phase 1.
- Encrypt stored credentials.
- Prefer temporary credentials.
- Never store secrets in plaintext.
- Never print credentials in logs.
- Never send credentials to AI model.

## Remediation Approval Rules

Before execution, show:

- Exact action
- Target resource
- Expected impact
- Risk level
- Rollback method
- Required permission
- Dry-run result if possible

User must approve explicitly.

## Audit Log Rules

Store:

- Who requested the investigation.
- What data was accessed.
- What AI concluded.
- What remediation was suggested.
- Who approved/rejected.
- What was executed.
- Execution result.

## Professional Trust Rule

Professional users will not trust a black-box bot. The system must be explainable, auditable, permission-scoped, and safe by design.
