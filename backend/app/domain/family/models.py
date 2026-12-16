from dataclasses import dataclass
from datetime import datetime, timedelta

DEMO_LIFETIME = timedelta(days=30)
PARENT_LIFETIME = timedelta(minutes=15)


@dataclass(frozen=True, slots=True)
class CurrentFamily:
    id: str
    nickname: str


@dataclass(slots=True)
class ParentCredentials:
    parent_pin_hash: str | None
    parent_token_hash: str | None
    parent_token_expires_at: datetime | None
    parent_failed_attempts: int
    parent_blocked_until: datetime | None
