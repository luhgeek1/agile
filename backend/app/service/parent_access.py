from datetime import UTC, timedelta
from hashlib import pbkdf2_hmac, sha256
from hmac import compare_digest
from secrets import token_bytes, token_urlsafe
from typing import Literal, NamedTuple

from app.db.uow import UnitOfWork
from app.domain.common.clock import now
from app.domain.family.models import PARENT_LIFETIME, ParentCredentials

PinFailure = Literal["wrong_pin", "blocked", "setup_changed"]


class ParentStatus(NamedTuple):
    configured: bool
    unlocked: bool
    can_setup: bool


def _has_token(family: ParentCredentials, token: str | None) -> bool:
    return bool(
        token
        and family.parent_token_hash
        and family.parent_token_expires_at
        and family.parent_token_expires_at.replace(tzinfo=UTC) > now()
        and compare_digest(family.parent_token_hash, sha256(token.encode()).hexdigest())
    )


def _issue_token(family: ParentCredentials) -> str:
    token = token_urlsafe(32)
    family.parent_token_hash = sha256(token.encode()).hexdigest()
    family.parent_token_expires_at = now() + PARENT_LIFETIME
    return token


def _pin_digest(pin: str, salt: bytes) -> str:
    return pbkdf2_hmac("sha256", pin.encode(), salt, 600_000).hex()


class ParentAccess:
    def __init__(self, uow: UnitOfWork):
        self._uow = uow

    def enter(self, family_id: str, token: str | None, *, as_parent: bool) -> str | None:
        """End previous access and decide whether to start PIN setup under one lock."""
        if not token and not as_parent:
            return None
        with self._uow.families.edit_parent(family_id) as family:
            if as_parent and family.parent_pin_hash is None:
                return _issue_token(family)
            if (
                token
                and family.parent_token_hash
                and compare_digest(family.parent_token_hash, sha256(token.encode()).hexdigest())
            ):
                family.parent_token_hash = None
                family.parent_token_expires_at = None
            return None

    def status(self, family_id: str, token: str | None) -> ParentStatus:
        family = self._uow.families.parent_credentials(family_id)
        configured = family.parent_pin_hash is not None
        valid = _has_token(family, token)
        return ParentStatus(configured, configured and valid, not configured and valid)

    def unlock(
        self, family_id: str, pin: str, token: str | None, *, setup: bool
    ) -> tuple[str | None, PinFailure | None]:
        with self._uow.families.edit_parent(family_id) as family:
            return self._check_pin(family, pin, token, setup=setup)

    @staticmethod
    def _check_pin(
        family: ParentCredentials, pin: str, token: str | None, *, setup: bool
    ) -> tuple[str | None, PinFailure | None]:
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
