# Initial Repository Structure

Recommended monorepo structure:

```text
ai-sre-cloudops-platform/
  README.md
  .env.example
  docker-compose.yml

  apps/
    web/
      package.json
      next.config.js
      src/
        app/
        components/
        lib/
        types/

    api/
      pyproject.toml
      app/
        main.py
        config.py
        database.py
        models/
          user.py
          workspace.py
          connector.py
          investigation.py
          evidence.py
          report.py
          audit_log.py
        schemas/
        api/
          routes/
            investigations.py
            connectors.py
            audit_logs.py
        services/
          investigation_orchestrator.py
          evidence_collector.py
          report_generator.py
          audit_logger.py
        connectors/
          base.py
          aws_mock.py
          aws_boto3.py
          kubernetes_mock.py
          kubernetes_client.py
        ai/
          base.py
          openai_provider.py
          mock_provider.py
        safety/
          policies.py
          redaction.py
        tests/

  docs/
    PROJECT_BRIEF.md
    PHASES.md
    ARCHITECTURE.md
    SAFETY_RULES.md
```

## Backend Design

### Connector Interface

Every connector should implement a common interface:

```python
class BaseConnector:
    async def collect_evidence(self, investigation_context: InvestigationContext) -> list[EvidenceItem]:
        raise NotImplementedError
```

### Evidence Item

Evidence should be structured:

```python
class EvidenceItem:
    source: str
    resource_type: str
    resource_id: str
    severity: str
    timestamp: datetime | None
    title: str
    summary: str
    raw_data: dict
```

### Incident Report

Report should include:

```python
class IncidentReport:
    executive_summary: str
    affected_systems: list[str]
    evidence: list[EvidenceItem]
    timeline: list[TimelineEvent]
    likely_root_cause: str
    confidence: str
    recommended_next_steps: list[str]
    missing_data: list[str]
    safety_notes: list[str]
```

## Frontend Design

Main components:

- InvestigationForm
- InvestigationList
- ReportSummary
- EvidenceTable
- TimelineView
- ConfidenceBadge
- SafetyNotes
- ConnectorSettings
- AuditLogTable

## First Local Version

Use mock connectors first so the app works without real AWS/Kubernetes credentials.

Then add real read-only connector implementation behind config flags.
