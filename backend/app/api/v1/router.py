from fastapi import APIRouter

from app.api.v1 import auth, caregivers, facilities, postings

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(caregivers.router)
api_router.include_router(facilities.router)
api_router.include_router(postings.router)