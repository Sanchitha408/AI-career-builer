from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import catalog, config
from ..auth import get_current_user
from ..database import get_db
from ..models import (
    Application,
    AssessmentResult,
    InterviewSession,
    LearningResource,
    ResumeAnalysis,
    SavedResource,
    User,
)
from ..services import (
    build_roadmap,
    compute_readiness,
    get_roadmap_progress,
    matched_internships,
    skill_gap,
)
from ..utils import ensure_profile, serialize_resource, serialize_user, skill_map

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("")
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = ensure_profile(user, db)
    role = catalog.resolve_role(user.target_role) or catalog.resolve_role(user.starting_role)
    levels = skill_map(profile.skills)

    roadmap = None
    if role:
        completed = get_roadmap_progress(db, user.id, role["slug"])
        roadmap = build_roadmap(
            role, profile.weekly_hours or 8, completed, (user.full_name or "").split(" ")[0]
        )

    applications = (
        db.query(Application)
        .filter(Application.user_id == user.id)
        .order_by(Application.updated_at.desc())
        .all()
    )
    interviews = (
        db.query(InterviewSession)
        .filter(InterviewSession.user_id == user.id, InterviewSession.status == "completed")
        .order_by(InterviewSession.id.desc())
        .all()
    )
    resume = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.user_id == user.id)
        .order_by(ResumeAnalysis.id.desc())
        .first()
    )
    readiness = compute_readiness(user, profile, role, roadmap, applications, interviews, resume)

    saved_rows = (
        db.query(SavedResource)
        .filter(SavedResource.user_id == user.id)
        .order_by(SavedResource.updated_at.desc())
        .all()
    )
    resource_map = {
        r.id: r
        for r in db.query(LearningResource)
        .filter(LearningResource.id.in_([row.resource_id for row in saved_rows] or [""]))
        .all()
    }
    saved_items = [
        serialize_resource(resource_map[row.resource_id], row)
        for row in saved_rows
        if row.resource_id in resource_map
    ]
    saved_counts = {"Not Started": 0, "In Progress": 0, "Completed": 0}
    for row in saved_rows:
        saved_counts[row.status] = saved_counts.get(row.status, 0) + 1

    latest_assessment = (
        db.query(AssessmentResult)
        .filter(AssessmentResult.user_id == user.id)
        .order_by(AssessmentResult.id.desc())
        .first()
    )
    assessment_recommendations = (
        latest_assessment.results.get("recommendations", [])[:3] if latest_assessment else []
    )

    app_counts = {}
    for app in applications:
        app_counts[app.status] = app_counts.get(app.status, 0) + 1

    gap = skill_gap(role, levels) if role else None
    skill_progress = (
        [
            {
                "name": item["name"],
                "level": item["level"],
                "status": item["status"],
                "priority": item["priority"],
            }
            for item in gap["items"]
        ]
        if gap
        else []
    )

    return {
        "user": serialize_user(user),
        "target_role": {
            "slug": role["slug"],
            "title": role["title"],
            "domain_name": role["domain_name"],
            "summary": role["summary"],
        }
        if role
        else None,
        "readiness": readiness,
        "roadmap": {
            "role": roadmap["role"],
            "role_title": roadmap["role_title"],
            "progress_percent": roadmap["progress_percent"],
            "completed_items": roadmap["completed_items"],
            "total_items": roadmap["total_items"],
            "estimated_total_weeks": roadmap["estimated_total_weeks"],
            "weekly_hours": roadmap["weekly_hours"],
            "resume_item": roadmap["resume_item"],
            "stages": [
                {
                    "key": stage["key"],
                    "title": stage["title"],
                    "progress_percent": stage["progress_percent"],
                    "estimated_weeks": stage["estimated_weeks"],
                    "completed_items": stage["completed_items"],
                    "total_items": stage["total_items"],
                }
                for stage in roadmap["stages"]
            ],
            "disclaimer": roadmap["disclaimer"],
        }
        if roadmap
        else None,
        "matched_internships": matched_internships(db, profile, limit=4),
        "saved_resources": saved_items[:5],
        "saved_counts": saved_counts,
        "skill_progress": skill_progress,
        "assessment": {
            "latest_id": latest_assessment.id if latest_assessment else None,
            "created_at": latest_assessment.created_at.isoformat()
            if latest_assessment
            else None,
            "recommendations": assessment_recommendations,
        },
        "stats": {
            "applications_total": len(applications),
            "applications_by_status": app_counts,
            "interviews_completed": len(interviews),
            "saved_resources": len(saved_rows),
            "resume_analyses": db.query(ResumeAnalysis)
            .filter(ResumeAnalysis.user_id == user.id)
            .count(),
        },
        "integrations": {
            "ai_mode": (
                "live" if config.AI_CONFIGURED else ("demo" if config.DEMO_MODE else "not_configured")
            ),
            "email_mode": (
                ("brevo" if config.BREVO_CONFIGURED else "smtp")
                if config.EMAIL_CONFIGURED
                else ("demo" if config.DEMO_MODE else "not_configured")
            ),
            "internship_mode": (
                "live"
                if config.INTERNSHIP_API_CONFIGURED
                else ("demo" if config.DEMO_MODE else "not_configured")
            ),
        },
        "mode": "demo" if config.DEMO_MODE else "production",
        "demo": config.DEMO_MODE,
        "demo_reason": (
            "Dashboard metrics are computed from seeded/curated prototype data."
            if config.DEMO_MODE
            else "Dashboard metrics are computed from your saved activity."
        ),
    }
