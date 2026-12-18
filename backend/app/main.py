import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import catalog, config
from .database import SessionLocal, init_db
from .routers import (
    admin,
    ai,
    auth,
    career_tools,
    careers,
    dashboard,
    graph,
    internships,
    interviews,
    profile,
    resources,
    resume,
    roadmap,
)
from .seed import seed_database

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("skillbridge")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    logger.info("SkillBridge AI API ready")
    yield


app = FastAPI(
    title="SkillBridge AI API",
    description="Discover your career. Build your future. — career platform.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (
    auth.router,
    profile.router,
    careers.router,
    career_tools.router,
    graph.router,
    roadmap.router,
    resources.router,
    ai.router,
    resume.router,
    interviews.router,
    internships.router,
    internships.apps_router,
    dashboard.router,
    admin.router,
):
    app.include_router(router)


@app.get("/")
def root():
    return {
        "name": "SkillBridge AI API",
        "tagline": "Discover your career. Build your future.",
        "docs": "/docs",
        "health": "/api/health",
    }


def _integration_status(configured: bool) -> str:
    if configured:
        return "configured"
    return "demo" if config.DEMO_MODE else "not_configured"


@app.get("/api/health")
def health():
    payload = {
        "status": "ok",
        "mode": "demo" if config.DEMO_MODE else "production",
        "app_env": config.APP_ENV,
        "demo_mode": config.DEMO_MODE,
        "integrations": {
            "smtp": _integration_status(config.EMAIL_CONFIGURED),
            "brevo": "configured" if config.BREVO_CONFIGURED else "not_configured",
            "ai": _integration_status(config.AI_CONFIGURED),
            "internship_feed": _integration_status(config.INTERNSHIP_API_CONFIGURED),
        },
        "catalog": {
            "domains": len(catalog.DOMAINS),
            "roles": len(catalog.ROLES),
            "resources": len(catalog.RESOURCES),
            "projects": len(catalog.PROJECTS),
        },
    }
    if config.DEMO_MODE:
        payload["demo_accounts"] = {
            "student": config.DEMO_STUDENT_EMAIL,
            "admin": config.DEMO_ADMIN_EMAIL,
        }
    return payload
