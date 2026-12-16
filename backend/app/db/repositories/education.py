from datetime import datetime

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.db.models import ActivityCompletion
from app.domain.common.clock import as_utc


class ActivityRepository:
    def __init__(self, session: Session):
        self._session = session

    def completion_times(self, family_id: str) -> dict[str, datetime]:
        rows = self._session.execute(
            select(ActivityCompletion.activity_id, ActivityCompletion.completed_at).where(
                ActivityCompletion.family_id == family_id
            )
        )
        return {key: as_utc(value) for key, value in rows}

    def complete(self, family_id: str, activity_id: str, at: datetime) -> None:
        if self._session.get(ActivityCompletion, (family_id, activity_id)) is None:
            self._session.add(
                ActivityCompletion(family_id=family_id, activity_id=activity_id, completed_at=at)
            )

    def clear(self, family_id: str) -> None:
        self._session.execute(delete(ActivityCompletion).where(ActivityCompletion.family_id == family_id))
