from fastapi import Depends, FastAPI
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.middleware import install_security_middleware
from app.db.session import get_db

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    # No public API documentation in production
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/openapi.json",
)
install_security_middleware(app, settings)
app.include_router(api_router)


@app.get("/api/v1/health")
def health() -> dict:
    return {"status": "ok", "environment": settings.environment}


@app.get("/api/v1/health/db")
def health_db(db: Session = Depends(get_db)) -> dict:
    db.execute(text("SELECT 1"))
    return {"database": "ok"}