from dataclasses import asdict
from datetime import datetime

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.db.models import Transaction
from app.domain.common.clock import as_utc, uid
from app.domain.wallet.models import Category, Kind, TransactionDraft, TransactionInfo


def _info(transaction: Transaction) -> TransactionInfo:
    return TransactionInfo(
        id=transaction.id,
        kind=transaction.kind,
        category=transaction.category,
        destination=transaction.destination,
        amount=transaction.amount,
        occurred_on=transaction.occurred_on,
        note=transaction.note,
        created_at=as_utc(transaction.created_at),
    )


class TransactionRepository:
    def __init__(self, session: Session):
        self._session = session

    def find_request(self, family_id: str, request_id: str) -> TransactionInfo | None:
        row = self._session.scalar(
            select(Transaction).where(
                Transaction.family_id == family_id,
                Transaction.request_id == request_id,
            )
        )
        return _info(row) if row else None

    def add(self, family_id: str, draft: TransactionDraft, created_at: datetime) -> TransactionInfo:
        row = Transaction(id=uid(), family_id=family_id, created_at=created_at, **asdict(draft))
        self._session.add(row)
        return _info(row)

    def list(
        self,
        family_id: str,
        *,
        category: Category | None = None,
        kind: Kind | None = None,
        offset: int = 0,
        limit: int = 30,
    ) -> list[TransactionInfo]:
        query = select(Transaction).where(Transaction.family_id == family_id)
        if category:
            query = query.where((Transaction.category == category) | (Transaction.destination == category))
        if kind:
            query = query.where(Transaction.kind == kind)
        rows = self._session.scalars(
            query.order_by(
                Transaction.occurred_on.desc(),
                Transaction.created_at.desc(),
                Transaction.id.desc(),
            )
            .offset(offset)
            .limit(limit)
        )
        return [_info(row) for row in rows]

    def count(self, family_id: str) -> int:
        return (
            self._session.scalar(
                select(func.count())
                .select_from(Transaction)
                .where(
                    Transaction.family_id == family_id,
                )
            )
            or 0
        )

    def clear(self, family_id: str) -> None:
        self._session.execute(delete(Transaction).where(Transaction.family_id == family_id))
