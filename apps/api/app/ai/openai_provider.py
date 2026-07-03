"""OpenAI-backed AI provider (future phase).

Not wired up by default in Phase 1 — `AI_PROVIDER` defaults to "mock" so the
platform runs without any API key. When enabled, this provider must still
follow the same evidence-grounding rules as `MockAIProvider`: it receives
only redacted `EvidenceDraft` objects, never raw credentials, and the
prompt must instruct the model to separate verified facts from assumptions
and to state a confidence level (see docs/SAFETY_RULES.md).
"""

from app.ai.base import BaseAIProvider, IncidentReportDraft
from app.config import get_settings
from app.connectors.base import EvidenceDraft


class OpenAIProvider(BaseAIProvider):
    def __init__(self) -> None:
        settings = get_settings()
        if not settings.openai_api_key:
            raise RuntimeError(
                "AI_PROVIDER=openai requires OPENAI_API_KEY to be set. "
                "Falling back to AI_PROVIDER=mock is recommended for local development."
            )
        self.model = settings.openai_model
        self.api_key = settings.openai_api_key

    async def generate_report(self, question: str, evidence: list[EvidenceDraft]) -> IncidentReportDraft:
        raise NotImplementedError(
            "Live OpenAI integration is not implemented in Phase 1. Set AI_PROVIDER=mock."
        )
