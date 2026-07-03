# MVP Requirements: Phase 1 Read-Only AI SRE Investigator

## MVP Objective

Build a local working MVP where a professional user can ask an incident question and receive a structured investigation report based on mocked or real read-only AWS and Kubernetes evidence.

## User Story

As an SRE engineer, I want to ask "Why is production unhealthy?" so that the platform collects operational evidence and gives me a professional incident report with likely root cause, confidence, and next steps.

## Functional Requirements

### Investigation Request

- User can create a new investigation.
- User can enter a natural language question.
- User can select environment/workspace.
- System stores the request.
- System starts evidence collection.

### Evidence Collection

The system should collect evidence from connectors.

Phase 1 can use mock connectors first.

AWS evidence should include placeholders for:

- EC2 instance health
- ALB target health
- ALB 5xx metrics
- CloudWatch log errors
- RDS status
- Lambda errors
- Security group warnings

Kubernetes evidence should include placeholders for:

- Pod status
- Restart counts
- CrashLoopBackOff
- Deployment status
- Events
- Service/Ingress status
- Recent logs

### Report Generation

The report must include:

- Executive summary
- Affected systems
- Evidence collected
- Timeline if available
- Likely root cause
- Confidence level
- Recommended next steps
- Missing data
- Safety notes

### UI Requirements

Pages:

- Dashboard
- New investigation page
- Investigation detail/report page
- Connector settings placeholder
- Audit log page placeholder

### API Requirements

Endpoints:

- POST `/api/investigations`
- GET `/api/investigations`
- GET `/api/investigations/{id}`
- POST `/api/investigations/{id}/run`
- GET `/api/connectors`
- POST `/api/connectors`
- GET `/api/audit-logs`

## Non-Functional Requirements

- Safe-first architecture.
- Read-only in Phase 1.
- No secret leakage.
- Clean error handling.
- Typed models.
- Local development should be easy.
- Extensible connector interfaces.

## Success Criteria

The MVP is successful when:

1. User submits an investigation question.
2. System collects mock AWS/Kubernetes evidence.
3. System generates a structured incident report.
4. Report clearly explains likely root cause and confidence level.
5. No write or destructive action exists.
