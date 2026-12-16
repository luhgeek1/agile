from app.core.errors import NotFoundError
from app.db.uow import UnitOfWork
from app.domain.common.clock import now
from app.domain.education.content import ACTIVITIES


class ActivityService:
    def __init__(self, uow: UnitOfWork):
        self._uow = uow

    def complete(self, family_id: str, activity_id: str) -> None:
        if activity_id not in {activity["id"] for activity in ACTIVITIES}:
            raise NotFoundError("Такого задания нет.")
        self._uow.families.lock(family_id)
        self._uow.activities.complete(family_id, activity_id, now())
