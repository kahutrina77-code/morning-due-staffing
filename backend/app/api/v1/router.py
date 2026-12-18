from fastapi import APIRouter

from app.api.v1 import (
    assignments,
    audit,
    auth,
    caregivers,
    documents,
    facilities,
    fees,
    postings,
    reports,
    users,
)

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(audit.router)
api_router.include_router(caregivers.router)
api_router.include_router(facilities.router)
api_router.include_router(postings.router)
api_router.include_router(assignments.router)
api_router.include_router(fees.router)
api_router.include_router(reports.router)
api_router.include_router(documents.router)