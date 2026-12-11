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
    description="Discover your career. Build your future. — prototype career platform.",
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


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "integrations": {
            "smtp": "configured" if config.SMTP_CONFIGURED else "demo (codes returned locally)",
            "ai": "configured" if config.AI_CONFIGURED else "demo replies",
            "internship_feed": "configured"
            if config.INTERNSHIP_API_CONFIGURED
            else "demo listings",
        },
        "catalog": {
            "domains": len(catalog.DOMAINS),
            "roles": len(catalog.ROLES),
            "resources": len(catalog.RESOURCES),
            "projects": len(catalog.PROJECTS),
        },
        "demo_accounts": {
            "student": config.DEMO_STUDENT_EMAIL,
            "admin": config.DEMO_ADMIN_EMAIL,
        },
    }
