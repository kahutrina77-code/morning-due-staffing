from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.user import User
from app.schemas.report import PlacementsReport, RevenueReport
from app.services import reports as service

router = APIRouter(prefix="/reports", tags=["reports"])
owner_only = require_role("owner")

MONTH_PATTERN = r"^20\d{2}-(0[1-9]|1[0-2])$"


def _csv_response(filename: str, content: str) -> Response:
    return Response(
        content=content,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/placements", response_model=PlacementsReport)
def placements(
    month: str | None = Query(default=None, pattern=MONTH_PATTERN),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.placements_report(db, month)


@router.get("/placements.csv")
def placements_csv(
    month: str | None = Query(default=None, pattern=MONTH_PATTERN),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return _csv_response(*service.placements_csv(db, month))


@router.get(
    "/revenue", response_model=RevenueReport, dependencies=[Depends(owner_only)]
)
def revenue(
    month: str | None = Query(default=None, pattern=MONTH_PATTERN),
    db: Session = Depends(get_db),
):
    return service.revenue_report(db, month)


@router.get("/revenue.csv", dependencies=[Depends(owner_only)])
def revenue_csv(
    month: str | None = Query(default=None, pattern=MONTH_PATTERN),
    db: Session = Depends(get_db),
):
    return _csv_response(*service.revenue_csv(db, month))