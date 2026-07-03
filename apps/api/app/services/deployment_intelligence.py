"""Phase 5: Deployment intelligence from a (mock) CI/CD connector.

Seeds a realistic deployment history and scores each release with a
heuristic risk model. A real GitHub/GitLab/Jenkins connector replaces the
seed data in a later integration; the risk scoring stays the same.
"""

from datetime import datetime, timedelta, timezone

from sqlmodel import Session, select

from app.models.deployment import DeploymentEvent, DeploymentStatus


def _score(status: DeploymentStatus, commit_message: str, off_hours: bool, files_changed: int) -> tuple[int, list[str]]:
    score = 10
    factors: list[str] = []

    if status == DeploymentStatus.failed:
        score += 50
        factors.append("Pipeline failed.")
    if status == DeploymentStatus.rolled_back:
        score += 40
        factors.append("Release was rolled back after deployment.")
    if any(word in commit_message.lower() for word in ("config", "secret", "env", "connection")):
        score += 20
        factors.append("Commit touches configuration/secrets — a common incident trigger.")
    if any(word in commit_message.lower() for word in ("hotfix", "urgent", "quick")):
        score += 15
        factors.append("Rushed change (hotfix/urgent wording).")
    if off_hours:
        score += 10
        factors.append("Deployed outside business hours with reduced review coverage.")
    if files_changed > 30:
        score += 15
        factors.append(f"Large change set ({files_changed} files).")

    if not factors:
        factors.append("No elevated risk factors detected.")
    return min(score, 100), factors


def seed_deployment_history(session: Session, workspace_id: int) -> None:
    existing = session.exec(
        select(DeploymentEvent).where(DeploymentEvent.workspace_id == workspace_id)
    ).first()
    if existing:
        return

    now = datetime.now(timezone.utc)
    seed_rows = [
        # (service, revision, prev, status, pipeline, commit, minutes_ago, off_hours, files)
        ("api", "rev-47", "rev-46", DeploymentStatus.success,
         "github-actions/deploy-prod", "Update DB connection config for new pooler", 13, True, 4),
        ("api", "rev-46", "rev-45", DeploymentStatus.success,
         "github-actions/deploy-prod", "Add request tracing middleware", 60 * 26, False, 12),
        ("worker", "rev-31", "rev-30", DeploymentStatus.rolled_back,
         "github-actions/deploy-prod", "hotfix: retry queue consumer crash", 60 * 50, True, 3),
        ("frontend", "rev-88", "rev-87", DeploymentStatus.success,
         "github-actions/deploy-prod", "Redesign dashboard charts", 60 * 74, False, 41),
        ("api", "rev-45", "rev-44", DeploymentStatus.failed,
         "github-actions/deploy-prod", "Bump ORM major version", 60 * 96, False, 18),
    ]

    for service, revision, prev, status, pipeline, commit, minutes_ago, off_hours, files in seed_rows:
        risk_score, risk_factors = _score(status, commit, off_hours, files)
        session.add(
            DeploymentEvent(
                workspace_id=workspace_id,
                service=service,
                revision=revision,
                previous_revision=prev,
                status=status,
                triggered_by="ci-bot",
                pipeline=pipeline,
                commit_message=commit,
                risk_score=risk_score,
                risk_factors=risk_factors,
                deployed_at=now - timedelta(minutes=minutes_ago),
            )
        )
    session.commit()
