from datetime import UTC, datetime
from uuid import uuid4


def now() -> datetime:
    return datetime.now(UTC)


def uid() -> str:
    return str(uuid4())


def as_utc(value: datetime) -> datetime:
    """SQLite drops UTC offsets, PostgreSQL can return a different session timezone."""
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)
