import os
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient

# Use an isolated on-disk SQLite file for the test run so tests never touch
# a developer's local cloudops.db.
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_cloudops.db")
os.environ.setdefault("SEED_DEMO_DATA", "false")

from app.database import engine  # noqa: E402
from app.main import app  # noqa: E402

DB_PATH = "test_cloudops.db"


@pytest.fixture(scope="session", autouse=True)
def _clean_test_database() -> Generator[None, None, None]:
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
    yield
    engine.dispose()
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)


@pytest.fixture()
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as test_client:
        yield test_client
