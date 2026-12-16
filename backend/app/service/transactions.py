from datetime import datetime

from app.core.errors import ConflictError
from app.db.uow import UnitOfWork
from app.domain.common.clock import now
from app.domain.wallet.models import Category, Kind, TransactionDraft, TransactionInfo


class TransactionService:
    def __init__(self, uow: UnitOfWork):
        self._uow = uow

    def record(self, family_id: str, draft: TransactionDraft) -> TransactionInfo:
        self._uow.families.lock(family_id)
        existing = self._uow.transactions.find_request(family_id, draft.request_id)
        if existing is not None:
            fields = ("kind", "category", "destination", "amount", "occurred_on", "note")
            if any(getattr(existing, key) != getattr(draft, key) for key in fields):
                raise ConflictError("Эта запись уже сохранена с другими данными. Откройте форму заново.")
            return existing
        saved = self._append(family_id, draft, now())
        self._uow.flush()
        return saved

    def initialize(self, family_id: str, entries: list[tuple[TransactionDraft, datetime]]) -> None:
        """For a new or locked and cleared family, with no prior requests."""
        self._uow.wallets.create_empty(family_id)
        self._uow.flush()
        for draft, created_at in entries:
            self._append(family_id, draft, created_at)

    def _append(self, family_id: str, draft: TransactionDraft, created_at: datetime) -> TransactionInfo:
        if draft.kind in ("withdraw", "transfer") and not self._uow.wallets.debit(
            family_id, draft.category, draft.amount
        ):
            raise ConflictError("В этом отсеке не хватает денег. Проверьте сумму и попробуйте ещё раз.")
        if draft.kind in ("deposit", "transfer"):
            category = draft.destination if draft.kind == "transfer" else draft.category
            if not self._uow.wallets.credit(family_id, category, draft.amount):
                raise ConflictError("Сумма в отсеке слишком большая. Максимум — 10 миллионов рублей.")
        return self._uow.transactions.add(family_id, draft, created_at)

    def history(
        self,
        family_id: str,
        *,
        category: Category | None = None,
        kind: Kind | None = None,
        offset: int = 0,
        limit: int = 30,
    ) -> dict:
        items = self._uow.transactions.list(
            family_id, category=category, kind=kind, offset=offset, limit=limit + 1
        )
        return {"items": items[:limit], "has_more": len(items) > limit}
