from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import asdict
from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.db.models import DemoSession, Family
from app.domain.family.models import CurrentFamily, ParentCredentials


class FamilyRepository:
    def __init__(self, session: Session):
        self._session = session

    def create(self) -> CurrentFamily:
        family = Family()
        self._session.add(family)
        self._session.flush()
        return CurrentFamily(family.id, family.nickname)

    def lock(self, family_id: str) -> None:
        # This no-op UPDATE serializes writes on both SQLite and PostgreSQL.
        self._session.execute(update(Family).where(Family.id == family_id).values(nickname=Family.nickname))

    def lock_snapshot(self, family_id: str) -> None:
        self._session.execute(select(Family.id).where(Family.id == family_id).with_for_update(read=True))

    def parent_credentials(self, family_id: str) -> ParentCredentials:
        query = select(
            Family.parent_pin_hash,
            Family.parent_token_hash,
            Family.parent_token_expires_at,
            Family.parent_failed_attempts,
            Family.parent_blocked_until,
        ).where(Family.id == family_id)
        return ParentCredentials(**self._session.execute(query).mappings().one())

    @contextmanager
    def edit_parent(self, family_id: str) -> Iterator[ParentCredentials]:
        self.lock(family_id)
        credentials = self.parent_credentials(family_id)
        before = asdict(credentials)
        yield credentials
        changes = {key: value for key, value in asdict(credentials).items() if value != before[key]}
        if changes:
            self._session.execute(update(Family).where(Family.id == family_id).values(**changes))


class SessionRepository:
    def __init__(self, session: Session):
        self._session = session

    def active_family(self, token_hash: str, at: datetime) -> CurrentFamily | None:
        row = self._session.execute(
            select(Family.id, Family.nickname)
            .join(DemoSession, DemoSession.family_id == Family.id)
            .where(DemoSession.token_hash == token_hash, DemoSession.expires_at > at)
        ).one_or_none()
        return CurrentFamily(*row) if row else None

    def create(self, family_id: str, token_hash: str, expires_at: datetime) -> None:
        self._session.add(DemoSession(family_id=family_id, token_hash=token_hash, expires_at=expires_at))
