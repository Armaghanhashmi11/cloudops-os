"""Redaction utilities.

Evidence collected from connectors may contain values that look like
secrets (tokens, passwords, keys). Before evidence is sent to the AI layer
or displayed, obviously sensitive values are masked. This is defense in
depth, not a replacement for never fetching secrets in the first place.
"""

import re

_SENSITIVE_KEY_PATTERN = re.compile(r"(secret|password|token|api[_-]?key|credential)", re.IGNORECASE)
_LIKELY_SECRET_VALUE_PATTERN = re.compile(r"^(?:[A-Za-z0-9+/_-]{24,}|sk-[A-Za-z0-9]{16,})$")

REDACTED = "[REDACTED]"


def redact_value(value: str) -> str:
    if _LIKELY_SECRET_VALUE_PATTERN.match(value):
        return REDACTED
    return value


def redact_dict(data: dict) -> dict:
    """Recursively mask values whose key name suggests a secret, and any
    value that itself looks like a credential/token."""

    redacted: dict = {}
    for key, value in data.items():
        if isinstance(value, dict):
            redacted[key] = redact_dict(value)
        elif isinstance(value, str) and (_SENSITIVE_KEY_PATTERN.search(key) or _LIKELY_SECRET_VALUE_PATTERN.match(value)):
            redacted[key] = REDACTED
        else:
            redacted[key] = value
    return redacted
