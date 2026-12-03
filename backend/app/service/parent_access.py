from datetime import UTC, timedelta
from hashlib import pbkdf2_hmac, sha256
from hmac import compare_digest
from secrets import token_bytes, token_urlsafe
from typing import Literal, NamedTuple

from app.db.models import Family
from app.db.uow import UnitOfWork
from app.domain.common.clock import now

ACCESS_AGE_SECONDS = 15 * 60
PinFailure = Literal["wrong_pin", "blocked", "setup_changed"]


class ParentStatus(NamedTuple):
    configured: bool
    unlocked: bool
    can_setup: bool


def _has_token(family: Family, token: str | None) -> bool:
    return bool(
        token
        and family.parent_token_hash
        and family.parent_token_expires_at
        and family.parent_token_expires_at.replace(tzinfo=UTC) > now()
        and compare_digest(family.parent_token_hash, sha256(token.encode()).hexdigest())
    )


def _issue_token(family: Family) -> str:
    token = token_urlsafe(32)
    family.parent_token_hash = sha256(token.encode()).hexdigest()
    family.parent_token_expires_at = now() + timedelta(seconds=ACCESS_AGE_SECONDS)
    return token


def _pin_digest(pin: str, salt: bytes) -> str:
    return pbkdf2_hmac("sha256", pin.encode(), salt, 600_000).hex()


class ParentAccess:
    def __init__(self, uow: UnitOfWork):
        self._uow = uow

    def begin_setup(self, family_id: str) -> str | None:
        family = self._uow.families.get_for_update(family_id)
        return _issue_token(family) if family.parent_pin_hash is None else None

    def status(self, family_id: str, token: str | None) -> ParentStatus:
        family = self._uow.families.get(family_id)
        if family is None:
            return ParentStatus(False, False, False)
        configured = family.parent_pin_hash is not None
        valid = _has_token(family, token)
        return ParentStatus(configured, configured and valid, not configured and valid)

    def unlock(
        self, family_id: str, pin: str, token: str | None, *, setup: bool
    ) -> tuple[str | None, PinFailure | None]:
        family = self._uow.families.get_for_update(family_id)
        current_time = now()
        if family.parent_blocked_until and family.parent_blocked_until.replace(tzinfo=UTC) > current_time:
            return None, "blocked"
        if family.parent_blocked_until:
            family.parent_blocked_until = None
            family.parent_failed_attempts = 0
        if setup != (family.parent_pin_hash is None):
            return None, "setup_changed"
        if family.parent_pin_hash is None:
            if not _has_token(family, token):
                return None, "setup_changed"
            salt = token_bytes(16)
            family.parent_pin_hash = f"{salt.hex()}:{_pin_digest(pin, salt)}"
        else:
            salt_hex, digest = family.parent_pin_hash.split(":", 1)
            if not compare_digest(digest, _pin_digest(pin, bytes.fromhex(salt_hex))):
                family.parent_failed_attempts += 1
                if family.parent_failed_attempts >= 5:
                    family.parent_blocked_until = current_time + timedelta(minutes=5)
                    return None, "blocked"
                return None, "wrong_pin"

        family.parent_failed_attempts = 0
        return _issue_token(family), None

    def lock(self, family_id: str, token: str | None) -> None:
        if not token:
            return
        family = self._uow.families.get_for_update(family_id)
        if family.parent_token_hash and compare_digest(
            family.parent_token_hash, sha256(token.encode()).hexdigest()
        ):
            family.parent_token_hash = None
            family.parent_token_expires_at = None
