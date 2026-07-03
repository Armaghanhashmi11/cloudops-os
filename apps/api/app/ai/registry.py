"""AI provider factory."""

from app.ai.base import BaseAIProvider
from app.ai.mock_provider import MockAIProvider
from app.config import get_settings


def get_ai_provider() -> BaseAIProvider:
    settings = get_settings()
    if settings.ai_provider == "openai":
        from app.ai.openai_provider import OpenAIProvider

        return OpenAIProvider()
    return MockAIProvider()
