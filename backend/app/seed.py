"""Seeds the curated catalog and a demo student so the app is useful on first boot.
Only runs when data is missing, so user edits are never overwritten."""
from datetime import date, timedelta

from sqlalchemy.orm import Session

from . import catalog, config
from .ai_service import generate_copilot_reply
from .auth import hash_password, is_admin_email
from .interview_service import evaluate_session, generate_questions
from .models import (
    Application,
    AssessmentResult,
    ChatMessage,
    Internship,
    InterviewSession,
    LearningResource,
    Profile,
    ResumeAnalysis,
    RoadmapProgress,
    SavedResource,
    SyncLog,
    User,
)
from .resume_service import analyze_resume
from .services import build_roadmap, run_assessment

DEMO_RESUME = """MAYA SHARMA
Analytics-focused IT student | maya.sharma@example.com | +91 98765 43210 | linkedin.com/in/mayasharma

SUMMARY
Final-year Information Technology student focused on data analysis, SQL, and clear reporting. Comfortable translating messy spreadsheets into dashboards that support decisions.

EDUCATION
B.Tech, Information Technology — Delhi Technological University, 2023–2027
Relevant coursework: database systems, statistics, data structures, economics. GPA 8.2/10.

SKILLS
SQL, Python, pandas, Excel, Tableau, statistics, data visualisation, Git, written communication.

PROJECTS
Campus Canteen Sales Dashboard (Excel, Tableau)
- Cleaned 4,200 rows of daily sales data and built a dashboard tracking 6 product categories.
- Identified two low-margin items and proposed a revised combo offer; the trial reduced waste by 12%.

IMDb Exploratory Analysis (Python, pandas)
- Analysed 5,000 titles to compare ratings across genres and decades.
- Documented three limitations of the dataset and presented findings in a 10-minute team review.

EXPERIENCE
Analytics Intern (part-time), Northwind Student Lab, 2025
- Automated a weekly Excel report with Python, reducing manual preparation from 90 to 25 minutes.
- Maintained a data dictionary so two teammates could reuse the queries.

LEADERSHIP
Organised a 40-person data workshop; wrote the practice workbook and coordinated three mentors.
"""

DEMO_ANSWERS = {
    "technical": (
        "I would start by clarifying the question and the data I have. Then I would use SQL to shape "
        "the data, check nulls and duplicates, and build a small summary before modelling. I would "
        "compare two approaches, because a simple baseline is easier to explain, and I would verify "
        "the result against a hand-checked sample. Finally I would document the trade-offs and share "
        "the query so a teammate can reproduce it."
    ),
    "behavioral": (
        "During a group project, our dataset changed two days before the deadline. My task was to keep "
        "the analysis usable, so I re-ran the cleaning pipeline, cut two low-value questions, and wrote "
        "a short note explaining the change to the team. I then presented the revised findings. We "
        "delivered on time and the lecturer used our note as an example of clear scope decisions."
    ),
}


def _seed_catalog(db: Session) -> None:
    if db.query(LearningResource).count() == 0:
        for resource in catalog.RESOURCES:
            db.add(LearningResource(**resource))
        db.commit()
    if config.DEMO_MODE and db.query(Internship).count() == 0:
        for item in catalog.internship_seed():
            db.add(Internship(**item))
        db.commit()
        db.add(
            SyncLog(
                source="demo",
                status="success",
                message="Seeded demo internship listings.",
                items=len(catalog.internship_seed()),
            )
        )
        db.commit()


def _seed_admin(db: Session) -> User:
    admin = db.query(User).filter(User.email == config.DEMO_ADMIN_EMAIL).first()
    if admin is None:
        admin = User(
            email=config.DEMO_ADMIN_EMAIL,
            password_hash=hash_password(config.DEMO_ADMIN_PASSWORD),
            full_name="SkillBridge Admin",
            is_verified=True,
            is_admin=True,
            onboarding_complete=True,
            starting_role="Program administrator",
        )
        db.add(admin)
        db.commit()
        db.refresh(admin)
        db.add(Profile(user_id=admin.id, education=[], interests=[], skills=[], projects=[], links={}))
        db.commit()
    return admin


def _seed_student(db: Session) -> None:
    student = db.query(User).filter(User.email == config.DEMO_STUDENT_EMAIL).first()
    if student is not None:
        return
    student = User(
        email=config.DEMO_STUDENT_EMAIL,
        password_hash=hash_password(config.DEMO_STUDENT_PASSWORD),
        full_name="Maya Sharma",
        is_verified=True,
        is_admin=is_admin_email(config.DEMO_STUDENT_EMAIL),
        starting_role="Student · aspiring data analyst",
        target_role="data-analyst",
        onboarding_complete=True,
    )
    db.add(student)
    db.commit()
    db.refresh(student)

    profile = Profile(
        user_id=student.id,
        education=[
            {
                "school": "Delhi Technological University",
                "degree": "B.Tech",
                "field": "Information Technology",
                "start": "2023",
                "end": "2027",
                "grade": "8.2/10",
            }
        ],
        interests=["data", "technology", "business", "design"],
        skills=[
            {"name": "Python", "level": 2},
            {"name": "SQL", "level": 2},
            {"name": "Excel", "level": 3},
            {"name": "Pandas", "level": 1},
            {"name": "Statistics", "level": 1},
            {"name": "Data Visualization", "level": 1},
            {"name": "Communication", "level": 3},
            {"name": "Git", "level": 1},
        ],
        projects=[
            {
                "title": "Campus Canteen Sales Dashboard",
                "description": "Excel + Tableau dashboard tracking six categories and highlighting low-margin items.",
                "stack": ["Excel", "Tableau"],
                "link": "",
            },
            {
                "title": "IMDb Exploratory Analysis",
                "description": "pandas notebook comparing ratings across genres and decades, with documented limitations.",
                "stack": ["Python", "pandas"],
                "link": "",
            },
        ],
        links={
            "github": "https://github.com/example",
            "linkedin": "https://linkedin.com/in/example",
        },
        resume_text=DEMO_RESUME,
        weekly_hours=10,
    )
    db.add(profile)
    db.commit()

    role = catalog.ROLE_BY_SLUG["data-analyst"]
    roadmap = build_roadmap(role, 10)
    completed_keys = []
    for stage in roadmap["stages"][:2]:
        for item in stage["items"][:2]:
            completed_keys.append(item["key"])
    for key in completed_keys[:4]:
        db.add(
            RoadmapProgress(
                user_id=student.id,
                roadmap_key=role["slug"],
                item_key=key,
                completed=True,
            )
        )

    today = date.today()
    apps = [
        ("int-002", "Applied", "Tailored resume to React + accessibility. Follow up with recruiter.", 5),
        ("int-006", "Interview", "First round scheduled. Revise SIEM alert triage and Linux basics.", 2),
        ("int-001", "Saved", "Strong skill match; tailor the dashboard project before applying.", 8),
        ("int-010", "Rejected", "Deadline passed before applying; kept for history.", None),
    ]
    for internship_id, status, notes, offset in apps:
        db.add(
            Application(
                user_id=student.id,
                internship_id=internship_id,
                status=status,
                notes=notes,
                reminder_at=(today + timedelta(days=offset)).isoformat() if offset else None,
            )
        )

    saved = [
        ("res-sqlbolt", "Completed", "Finished all lessons; revisit joins before interviews."),
        ("res-kaggle-python", "In Progress", "Halfway through pandas micro-course."),
        ("res-dataviz-catalogue", "Not Started", "Use for the dashboard project chart choices."),
        ("res-tech-interview-handbook", "In Progress", "Read the behavioural section."),
    ]
    for resource_id, status, notes in saved:
        db.add(
            SavedResource(
                user_id=student.id,
                resource_id=resource_id,
                status=status,
                notes=notes,
            )
        )
    db.commit()

    # Mock interview history
    questions = generate_questions("data-analyst", "medium")
    answers = [
        {
            "question_id": q["id"],
            "answer": DEMO_ANSWERS["technical" if q["type"] == "technical" else "behavioral"],
        }
        for q in questions
    ]
    feedback = evaluate_session(questions, answers)
    db.add(
        InterviewSession(
            user_id=student.id,
            role="data-analyst",
            difficulty="medium",
            questions=questions,
            answers=answers,
            feedback=feedback,
            score=feedback["score"],
            status="completed",
        )
    )

    # Resume analysis
    analysis = analyze_resume(DEMO_RESUME, "data-analyst")
    db.add(
        ResumeAnalysis(
            user_id=student.id,
            filename="maya-sharma-resume.txt",
            target_role="Data Analyst",
            analysis=analysis,
        )
    )

    # Assessment snapshot
    answers_payload = {
        "interests": ["data", "technology", "business"],
        "subjects": ["math", "statistics", "economics"],
        "skills": ["python", "sql", "excel"],
        "work_preferences": ["analytical", "structured", "detail-oriented"],
        "goals": ["first-job", "upskill"],
    }
    db.add(
        AssessmentResult(
            user_id=student.id,
            answers=answers_payload,
            results=run_assessment(answers_payload),
        )
    )
    db.commit()

    # Seed one copilot conversation
    profile = db.query(Profile).filter(Profile.user_id == student.id).first()
    copilot = generate_copilot_reply(
        "What should I focus on first to become a data analyst?", student, profile, role
    )
    db.add(
        ChatMessage(
            user_id=student.id,
            mode="copilot",
            role="user",
            content="What should I focus on first to become a data analyst?",
        )
    )
    db.add(
        ChatMessage(
            user_id=student.id,
            mode="copilot",
            role="assistant",
            content=copilot["reply"],
            demo=copilot["demo"],
        )
    )
    db.commit()


def seed_database(db: Session) -> None:
    _seed_catalog(db)
    # Demo accounts and demo activity are only seeded in explicit demo mode.
    # In production, admins are granted via ADMIN_EMAILS on registration/verify.
    if config.DEMO_MODE:
        _seed_admin(db)
        _seed_student(db)
