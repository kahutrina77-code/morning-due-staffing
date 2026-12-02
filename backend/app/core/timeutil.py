from datetime import date, datetime
from zoneinfo import ZoneInfo

BUSINESS_TZ = ZoneInfo("America/Los_Angeles")


def business_today() -> date:
    """Today's date in the agency's timezone (Washington State)."""
    return datetime.now(BUSINESS_TZ).date()