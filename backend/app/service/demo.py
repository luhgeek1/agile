from dataclasses import dataclass
from datetime import timedelta
from hashlib import sha256
from secrets import token_urlsafe

from app.core.errors import ForbiddenError, UnauthorizedError
from app.db.uow import UnitOfWork
from app.domain.common.clock import now
from app.domain.family.models import DEMO_LIFETIME, CurrentFamily
from app.seeds.example import EXAMPLE_ACTIVITY, EXAMPLE_GOAL, example_transactions
from app.service.parent_access import ParentAccess
from app.service.transactions import TransactionService


@dataclass(frozen=True, slots=True)
class DemoEntry:
    new_token: str | None
    setup_token: str | None


class DemoService:
    def __init__(self, uow: UnitOfWork):
        self._uow = uow

    def _find_family(self, token: str | None) -> CurrentFamily | None:
        if not token:
            return None
        return self._uow.sessions.active_family(sha256(token.encode()).hexdigest(), now())

    def current_family(self, token: str | None) -> CurrentFamily:
        family = self._find_family(token)
        if family is None:
            raise UnauthorizedError("Демо-сессия закончилась. Откройте демо ещё раз.")
        return family

    def start(
        self, existing_token: str | None, parent_token: str | None, *, enabled: bool, as_parent: bool
    ) -> DemoEntry:
        if not enabled:
            raise ForbiddenError("Демо сейчас недоступно.")
        family = self._find_family(existing_token)
        new_token = None
        if family is None:
            family = self._uow.families.create()
            new_token = token_urlsafe(48)
            self._uow.sessions.create(
                family.id, sha256(new_token.encode()).hexdigest(), now() + DEMO_LIFETIME
            )
            self._populate(family.id, seeded=True)
            parent_token = None
        setup_token = ParentAccess(self._uow).enter(family.id, parent_token, as_parent=as_parent)
        return DemoEntry(new_token, setup_token)

    def close_parent(self, token: str | None, parent_token: str) -> None:
        family = self._find_family(token)
        if family:
            ParentAccess(self._uow).enter(family.id, parent_token, as_parent=False)

    def reset(self, family_id: str, *, seeded: bool) -> None:
        self._uow.families.lock(family_id)
        for repository in (
            self._uow.transactions,
            self._uow.goals,
            self._uow.activities,
            self._uow.feedback,
            self._uow.wallets,
        ):
            repository.clear(family_id)
        self._populate(family_id, seeded=seeded)

    def _populate(self, family_id: str, *, seeded: bool) -> None:
        at = now()
        entries = example_transactions(at) if seeded else []
        TransactionService(self._uow).initialize(family_id, entries)
        if seeded:
            self._uow.goals.save(family_id, EXAMPLE_GOAL)
            self._uow.activities.complete(family_id, EXAMPLE_ACTIVITY, at - timedelta(days=2))
