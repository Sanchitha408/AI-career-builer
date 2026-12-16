"""Career logic: assessment scoring, skill gaps, roadmaps, simulation,
readiness, and the exploration graph. All estimates are explicitly indicative."""
import math
import re
from datetime import date

from sqlalchemy.orm import Session

from . import catalog, config
from .models import Application, Internship, InterviewSession, ResumeAnalysis, RoadmapProgress, User
from .utils import internship_state, serialize_internship, skill_map

PROJECT_HOURS = {"beginner": 18, "intermediate": 32, "advanced": 50}
STATUS_WEIGHT = {"Saved": 5, "Applied": 15, "Interview": 30, "Rejected": 5, "Selected": 45}
DISCLAIMER = (
    "Indicative estimate only. Duration depends on prior experience, study consistency, "
    "and the depth of each project — it is not a guarantee."
)
RESUME_DISCLAIMER = (
    "Scores are heuristic estimates, not hiring predictions. Suggestions only point out "
    "what could be clearer — never add skills, experience, or achievements you do not have."
)


# ---------------------------------------------------------------------------
# Assessment
# ---------------------------------------------------------------------------
def _score_role(role: dict, answers: dict) -> tuple[float, list[str]]:
    reasons: list[str] = []
    score = 0.0
    interests = {i.lower() for i in answers.get("interests", [])}
    preferences = {p.lower() for p in answers.get("work_preferences", [])}
    subjects = {s.lower() for s in answers.get("subjects", [])}
    skills = {s.lower() for s in answers.get("skills", [])}
    goals = {g.lower() for g in answers.get("goals", [])}

    role_interests = {i.lower() for i in role["interests"]}
    overlap = interests & role_interests
    if overlap:
        score += 3.2 * len(overlap)
        reasons.append(
            "Your interest in " + ", ".join(sorted(overlap)) + " maps directly to this field."
        )

    subject_tags = set()
    subject_labels = []
    for option in catalog.ASSESSMENT_OPTIONS["subjects"]:
        if option["value"] in subjects:
            subject_tags.update(option.get("tags", []))
            subject_labels.append(option["label"])
    subject_overlap = subject_tags & role_interests
    if subject_overlap:
        score += 1.8 * len(subject_overlap)
        if subject_labels:
            reasons.append(
                f"Your subjects ({', '.join(subject_labels[:2])}) build useful foundations here."
            )

    trait_overlap = preferences & {t.lower() for t in role["traits"]}
    if trait_overlap:
        score += 2.0 * len(trait_overlap)
        reasons.append(
            "The day-to-day work rewards " + ", ".join(sorted(trait_overlap)) + " strengths."
        )

    role_skill_names = {s["name"].lower() for s in role["skills"]}
    skill_hits = []
    for skill in skills:
        tags = set(catalog.SKILL_TAG_MAP.get(skill, []))
        if skill in role_skill_names or tags & (role_interests | role_skill_names):
            skill_hits.append(skill)
    if skill_hits:
        score += 2.2 * len(set(skill_hits))
        reasons.append(
            "Existing comfort with " + ", ".join(sorted(set(skill_hits))[:3]) + " shortens the ramp-up."
        )

    if "first-job" in goals:
        if len(role["prerequisites"]) <= 3:
            score += 0.8
    if "upskill" in goals and skill_hits:
        score += 0.6
    if "higher-salary" in goals and role["domain"] in {"data-ai", "cloud-devops", "cybersecurity"}:
        score += 0.8
    if "entrepreneurship" in goals and role["domain"] in {
        "product-management",
        "software-engineering",
        "digital-marketing",
    }:
        score += 0.7
    if "leadership" in goals and any(
        t in {"communicative", "people-facing"} for t in role["traits"]
    ):
        score += 0.5
    if "career-switch" in goals and skill_hits:
        score += 0.5

    if not reasons:
        reasons.append("A broad match based on your selected interests and preferences.")
    return score, reasons


def run_assessment(answers: dict) -> dict:
    scored = []
    for role in catalog.ROLES:
        raw, reasons = _score_role(role, answers)
        scored.append((raw, role, reasons))
    max_raw = max((s[0] for s in scored), default=1) or 1
    scored.sort(key=lambda item: item[0], reverse=True)
    recommendations = []
    for raw, role, reasons in scored[:5]:
        detail = catalog.role_detail(role)
        recommendations.append(
            {
                "slug": role["slug"],
                "title": role["title"],
                "domain": role["domain"],
                "domain_name": role["domain_name"],
                "summary": role["summary"],
                "fit_percent": max(20, min(98, round((raw / max_raw) * 88 + 10))),
                "why": reasons[:3],
                "required_skills": [s["name"] for s in role["skills"]],
                "next_steps": [
                    f"Explore the {role['title']} profile and its related careers.",
                    f"Start with {role['skills'][0]['name']} and {role['skills'][1]['name']}.",
                    f"Build one portfolio project: {detail['projects_detail'][0]['title'] if detail['projects_detail'] else 'a small applied project'}.",
                ],
                "resources": detail["resources_detail"][:2],
                "related": role["related_titles"],
            }
        )
    return {
        "recommendations": recommendations,
        "note": (
            "These recommendations are a starting point for exploration, not a verdict. "
            "Careers are broad: talk to people doing the work, try small projects, and revisit "
            "your direction as your interests develop."
        ),
        "demo": config.DEMO_MODE,
        "generated_at": date.today().isoformat(),
    }


# ---------------------------------------------------------------------------
# Skill gap
# ---------------------------------------------------------------------------
def skill_gap(role: dict, levels: dict[str, int]) -> dict:
    items = []
    existing = partial = missing = 0
    remaining_hours = 0.0
    earned = 0.0
    for skill in role["skills"]:
        name = skill["name"]
        level = int(levels.get(name.lower(), 0) or 0)
        earned += min(3, level) / 3
        if level >= 3:
            status = "existing"
            existing += 1
        elif level >= 1:
            status = "partial"
            partial += 1
        else:
            status = "missing"
            missing += 1
        remaining_hours += skill["hours"] * (1 - min(3, level) / 3)
        items.append(
            {
                "name": name,
                "level": level,
                "status": status,
                "priority": skill["priority"],
                "estimated_hours_remaining": round(skill["hours"] * (1 - min(3, level) / 3)),
                "resources": _resources_for_skill(name, role),
                "project_ideas": _projects_for_skill(name, role),
            }
        )
    total = len(role["skills"]) or 1
    coverage = round((earned / total) * 100)
    items.sort(key=lambda i: ({"core": 0, "important": 1, "nice": 2}[i["priority"]], i["level"]))
    return {
        "target_role": role["slug"],
        "target_title": role["title"],
        "coverage_percent": coverage,
        "counts": {"existing": existing, "partial": partial, "missing": missing, "total": total},
        "items": items,
        "priorities": [i["name"] for i in items if i["priority"] == "core"][:4],
        "estimated_hours_remaining": round(remaining_hours),
        "disclaimer": DISCLAIMER,
    }


def _resources_for_skill(name: str, role: dict) -> list[dict]:
    matches = []
    for rid in role["resources"]:
        resource = catalog.RESOURCE_BY_ID.get(rid)
        if resource and any(name.lower() == s.lower() for s in resource["skills"]):
            matches.append(_resource_card(resource))
    if not matches:
        for resource in catalog.RESOURCES:
            if any(name.lower() == s.lower() for s in resource["skills"]):
                matches.append(_resource_card(resource))
    return matches[:2]


def _projects_for_skill(name: str, role: dict) -> list[dict]:
    ideas = []
    for pid in role["projects"]:
        project = catalog.PROJECT_BY_ID.get(pid)
        if project and any(name.lower() == s.lower() for s in project["skills"]):
            ideas.append({"id": project["id"], "title": project["title"], "level": project["level"]})
    if not ideas:
        for pid in role["projects"][:2]:
            project = catalog.PROJECT_BY_ID.get(pid)
            if project:
                ideas.append(
                    {"id": project["id"], "title": project["title"], "level": project["level"]}
                )
    return ideas[:2]


def _resource_card(resource: dict) -> dict:
    return {
        "id": resource["id"],
        "title": resource["title"],
        "url": resource["url"],
        "type": resource["type"],
        "free": resource["free"],
        "provider": resource["provider"],
    }


# ---------------------------------------------------------------------------
# Roadmap
# ---------------------------------------------------------------------------
def _project_hours(project: dict) -> int:
    return PROJECT_HOURS.get(project.get("level", "beginner"), 25)


def build_roadmap(
    role: dict,
    weekly_hours: int,
    completed: set[str] | None = None,
    user_name: str = "",
) -> dict:
    completed = completed or set()
    weekly_hours = max(1, min(60, int(weekly_hours or 8)))
    skills = role["skills"]
    core = [s for s in skills if s["priority"] == "core"]
    important = [s for s in skills if s["priority"] == "important"]
    nice = [s for s in skills if s["priority"] == "nice"]
    half = max(1, math.ceil(len(core) / 2))
    stages_spec = [
        (
            "beginner",
            "Beginner",
            "Build the foundations and get your first small wins.",
            core[:half] + important[:1],
        ),
        (
            "intermediate",
            "Intermediate",
            "Apply the core skills in realistic, guided work.",
            core[half:] + important[1:],
        ),
        (
            "advanced",
            "Advanced",
            "Close the remaining gaps and deepen your judgement.",
            nice + important[3:],
        ),
    ]

    stages = []
    for key, title, description, stage_skills in stages_spec:
        items = []
        for skill in stage_skills:
            resource = _best_resource(skill["name"], role)
            items.append(
                {
                    "key": f"skill:{skill['name'].lower()}",
                    "title": f"Build {skill['name']}",
                    "description": _skill_blurb(skill),
                    "type": "skill",
                    "hours": skill["hours"],
                    "priority": skill["priority"],
                    "resource": _resource_card(resource) if resource else None,
                }
            )
        if key == "beginner" and not items:
            items.append(
                {
                    "key": "skill:fundamentals",
                    "title": "Foundation practice",
                    "description": "Start with the core vocabulary and a small guided exercise.",
                    "type": "skill",
                    "hours": 10,
                    "priority": "core",
                    "resource": None,
                }
            )
        if not items:
            items.append(
                {
                    "key": f"milestone:{key}",
                    "title": "Consolidate what you have learned",
                    "description": "Review notes, fill gaps, and write a short reflection.",
                    "type": "milestone",
                    "hours": 4,
                    "priority": "nice",
                    "resource": None,
                }
            )
        stage_hours = sum(i["hours"] for i in items)
        stages.append(
            {
                "key": key,
                "title": title,
                "description": description,
                "estimated_hours": stage_hours,
                "estimated_weeks": max(1, math.ceil(stage_hours / weekly_hours)),
                "items": items,
                "milestones": _stage_milestones(key, stage_skills),
            }
        )

    practice_resources = _practice_resources(role)
    practice_items = [
        {
            "key": f"resource:{res['id']}",
            "title": res["title"],
            "description": res["description"],
            "type": "practice",
            "hours": 6,
            "priority": "important",
            "resource": _resource_card(res),
        }
        for res in practice_resources
    ]
    practice_items.append(
        {
            "key": "practice:mock-interviews",
            "title": "Complete two mock interviews",
            "description": "Use the Mock Interview module and review the feedback carefully.",
            "type": "practice",
            "hours": 3,
            "priority": "important",
            "resource": None,
        }
    )
    practice_items.append(
        {
            "key": "practice:skill-gap-review",
            "title": "Re-run your skill gap analysis",
            "description": "Compare progress against the target role, then adjust the plan.",
            "type": "practice",
            "hours": 2,
            "priority": "nice",
            "resource": None,
        }
    )
    practice_hours = sum(i["hours"] for i in practice_items)
    stages.append(
        {
            "key": "practice",
            "title": "Practice",
            "description": "Turn knowledge into fluency with practice and feedback.",
            "estimated_hours": practice_hours,
            "estimated_weeks": max(1, math.ceil(practice_hours / weekly_hours)),
            "items": practice_items,
            "milestones": ["Complete practice sets", "Two mock interviews with written notes"],
        }
    )

    project_items = []
    for pid in role["projects"]:
        project = catalog.PROJECT_BY_ID.get(pid)
        if not project:
            continue
        project_items.append(
            {
                "key": f"project:{project['id']}",
                "title": project["title"],
                "description": project["description"],
                "type": "project",
                "hours": _project_hours(project),
                "priority": "core",
                "project": {
                    "id": project["id"],
                    "level": project["level"],
                    "stack": project["stack"],
                    "steps": project["steps"],
                    "features": project["features"],
                },
            }
        )
    project_hours = sum(i["hours"] for i in project_items)
    stages.append(
        {
            "key": "projects",
            "title": "Projects",
            "description": "Publish portfolio projects that demonstrate real decisions.",
            "estimated_hours": project_hours,
            "estimated_weeks": max(1, math.ceil(project_hours / weekly_hours)),
            "items": project_items,
            "milestones": [f"Publish: {p['title']}" for p in project_items],
        }
    )

    total_items = completed_items = 0
    resume_item = None
    for stage in stages:
        stage_done = 0
        for item in stage["items"]:
            total_items += 1
            done = item["key"] in completed
            item["completed"] = done
            if done:
                completed_items += 1
                stage_done += 1
            elif resume_item is None:
                resume_item = {
                    "stage_key": stage["key"],
                    "stage_title": stage["title"],
                    "item_key": item["key"],
                    "title": item["title"],
                }
        stage["completed_items"] = stage_done
        stage["total_items"] = len(stage["items"])
        stage["progress_percent"] = (
            round(stage_done / len(stage["items"]) * 100) if stage["items"] else 0
        )

    total_hours = sum(stage["estimated_hours"] for stage in stages)
    roadmap = {
        "role": role["slug"],
        "role_title": role["title"],
        "domain_name": role["domain_name"],
        "weekly_hours": weekly_hours,
        "stages": stages,
        "total_items": total_items,
        "completed_items": completed_items,
        "progress_percent": round(completed_items / total_items * 100) if total_items else 0,
        "estimated_total_hours": total_hours,
        "estimated_total_weeks": max(1, math.ceil(total_hours / weekly_hours)),
        "resume_item": resume_item,
        "greeting": f"Welcome back{', ' + user_name if user_name else ''}.",
        "disclaimer": DISCLAIMER,
        "demo": config.DEMO_MODE,
    }
    return roadmap


def _skill_blurb(skill: dict) -> str:
    labels = {
        "core": "A core requirement for the role — make this a priority.",
        "important": "Strongly expected in interviews and on the job.",
        "nice": "A differentiator that improves your candidacy.",
    }
    return f"{labels.get(skill['priority'], '')} Budget roughly {skill['hours']} focused hours."


def _stage_milestones(key: str, skills: list[dict]) -> list[str]:
    if key == "beginner":
        return ["Set up your environment", "Complete the first guided exercise", "Explain the basics in your own words"]
    if key == "intermediate":
        return ["Apply each skill in a small task", "Ask for one round of feedback", "Document what was hard"]
    return ["Complete one stretch task", "Review trade-offs and alternatives", "Update your portfolio notes"]


def _best_resource(skill_name: str, role: dict) -> dict | None:
    for rid in role["resources"]:
        resource = catalog.RESOURCE_BY_ID.get(rid)
        if resource and any(skill_name.lower() == s.lower() for s in resource["skills"]):
            return resource
    for resource in catalog.RESOURCES:
        if any(skill_name.lower() == s.lower() for s in resource["skills"]):
            return resource
    return None


def _practice_resources(role: dict) -> list[dict]:
    result = []
    for rid in role["resources"]:
        resource = catalog.RESOURCE_BY_ID.get(rid)
        if resource and resource["type"] in {"practice", "project-tutorial"}:
            result.append(resource)
    if not result:
        for resource in catalog.RESOURCES:
            if resource["type"] == "practice" and resource["domain"] == role["domain"]:
                result.append(resource)
    return result[:2]


def get_roadmap_progress(db: Session, user_id: int, role_slug: str) -> set[str]:
    rows = (
        db.query(RoadmapProgress)
        .filter(
            RoadmapProgress.user_id == user_id,
            RoadmapProgress.roadmap_key == role_slug,
            RoadmapProgress.completed.is_(True),
        )
        .all()
    )
    return {row.item_key for row in rows}


# ---------------------------------------------------------------------------
# Simulator
# ---------------------------------------------------------------------------
def simulate(
    role: dict,
    weekly_hours: int,
    levels: dict[str, int],
) -> dict:
    weekly_hours = max(1, min(60, int(weekly_hours or 8)))
    gap = skill_gap(role, levels)
    missing = [i["name"] for i in gap["items"] if i["status"] == "missing"]
    partial = [i["name"] for i in gap["items"] if i["status"] == "partial"]
    total_skill_hours = sum(i["estimated_hours_remaining"] for i in gap["items"])
    project_ids = role["projects"][:2]
    project_hours = sum(
        _project_hours(catalog.PROJECT_BY_ID[pid])
        for pid in project_ids
        if pid in catalog.PROJECT_BY_ID
    )
    routes_spec = [
        (
            "fast-track",
            "Fast track",
            "Core skills only, then one focused project. Fastest route, narrower evidence.",
            max(6, round(total_skill_hours * 0.7 + project_hours * 0.45)),
            [
                {"title": "Close core skill gaps", "detail": ", ".join(gap["priorities"][:3]) or "Core skills"},
                {"title": "Ship one portfolio project", "detail": "Choose the strongest project for your target role"},
                {"title": "Apply to matched internships", "detail": "Use the Internship Matcher and tailor your resume"},
            ],
        ),
        (
            "balanced",
            "Balanced",
            "All required skills, practice, and two projects. The recommended default.",
            round(total_skill_hours + project_hours),
            [
                {"title": "Complete the full skill roadmap", "detail": "Beginner → Intermediate → Advanced"},
                {"title": "Practice with mock interviews", "detail": "Two sessions, review feedback"},
                {"title": "Publish two projects", "detail": "One guided project and one independent build"},
                {"title": "Apply with a review loop", "detail": "Track applications and iterate on feedback"},
            ],
        ),
        (
            "project-first",
            "Project-first",
            "Start building immediately and learn the skills as you need them.",
            round(total_skill_hours * 0.9 + project_hours * 1.15),
            [
                {"title": "Build a complete project", "detail": "Learn just-in-time around the build"},
                {"title": "Backfill core skill gaps", "detail": ", ".join(gap["priorities"][:4]) or "Core skills"},
                {"title": "Document decisions and outcomes", "detail": "Turn the project into portfolio evidence"},
                {"title": "Interview practice", "detail": "Explain trade-offs clearly"},
            ],
        ),
    ]
    routes = []
    for key, title, description, hours, milestones in routes_spec:
        routes.append(
            {
                "key": key,
                "title": title,
                "description": description,
                "estimated_hours": hours,
                "estimated_weeks": max(1, math.ceil(hours / weekly_hours)),
                "milestones": [
                    {
                        "title": m["title"],
                        "detail": m["detail"],
                        "status": "done" if m["title"].lower().startswith("close") and not missing else "next",
                    }
                    for m in milestones
                ],
                "recommended": key == "balanced",
            }
        )
    return {
        "target_role": role["slug"],
        "target_title": role["title"],
        "weekly_hours": weekly_hours,
        "routes": routes,
        "prerequisites": role["prerequisites"],
        "missing_skills": missing,
        "partial_skills": partial,
        "existing_skills": [i["name"] for i in gap["items"] if i["status"] == "existing"],
        "skill_coverage_percent": gap["coverage_percent"],
        "recommended_route": "balanced",
        "disclaimer": DISCLAIMER,
        "demo": config.DEMO_MODE,
    }


# ---------------------------------------------------------------------------
# Readiness
# ---------------------------------------------------------------------------
def compute_readiness(
    user: User,
    profile,
    role: dict | None,
    roadmap: dict,
    applications: list[Application],
    interviews: list[InterviewSession],
    resume: ResumeAnalysis | None,
) -> dict:
    levels = skill_map(profile.skills if profile else [])
    gap = skill_gap(role, levels) if role else {"coverage_percent": 0, "items": []}
    coverage = gap["coverage_percent"]
    roadmap_pct = roadmap["progress_percent"] if roadmap else 0
    resume_score = 0
    if resume and resume.analysis:
        resume_score = int(resume.analysis.get("scores", {}).get("overall", 0) or 0)
    interview_scores = [i.score for i in interviews if i.status == "completed"]
    interview_score = round(sum(interview_scores) / len(interview_scores)) if interview_scores else 0
    application_score = min(100, sum(STATUS_WEIGHT.get(a.status, 5) for a in applications))

    score = round(
        coverage * 0.5
        + roadmap_pct * 0.15
        + resume_score * 0.15
        + interview_score * 0.1
        + application_score * 0.1
    )
    breakdown = [
        {"name": "Skill coverage", "value": coverage, "weight": 50},
        {"name": "Roadmap progress", "value": roadmap_pct, "weight": 15},
        {"name": "Resume readiness", "value": resume_score, "weight": 15},
        {"name": "Interview practice", "value": interview_score, "weight": 10},
        {"name": "Application activity", "value": application_score, "weight": 10},
    ]

    recommendations = []
    if not user.target_role:
        recommendations.append(
            {
                "title": "Choose a target role",
                "description": "Pick a direction in Career Explorer to unlock a precise readiness score.",
                "cta": "Explore careers",
                "href": "/app/explorer",
            }
        )
    missing_core = [i["name"] for i in gap.get("items", []) if i["status"] == "missing" and i["priority"] == "core"]
    if missing_core:
        recommendations.append(
            {
                "title": f"Start with {missing_core[0]}",
                "description": "It is a core requirement for your target role. A focused two-week block is usually enough to build momentum.",
                "cta": "Open skill gap",
                "href": "/app/simulator",
            }
        )
    if roadmap_pct < 100:
        resume_item = roadmap.get("resume_item") if roadmap else None
        recommendations.append(
            {
                "title": "Resume your roadmap",
                "description": (
                    f"Continue with “{resume_item['title']}” in the {resume_item['stage_title']} stage."
                    if resume_item
                    else "Generate a roadmap for your target role."
                ),
                "cta": "Open roadmap",
                "href": "/app/roadmap",
            }
        )
    if not resume:
        recommendations.append(
            {
                "title": "Analyse your resume",
                "description": "Get a keyword and structure review before you start applying.",
                "cta": "Analyse resume",
                "href": "/app/resume",
            }
        )
    if not interview_scores:
        recommendations.append(
            {
                "title": "Try a mock interview",
                "description": "Practise explaining your work out loud — feedback is saved to your profile.",
                "cta": "Start practising",
                "href": "/app/interviews",
            }
        )
    if application_score < 30:
        recommendations.append(
            {
                "title": "Track one real application",
                "description": "Save a matched internship and set a reminder for the deadline.",
                "cta": "View internships",
                "href": "/app/internships",
            }
        )
    return {
        "readiness_score": max(0, min(100, score)),
        "breakdown": breakdown,
        "skill_coverage": coverage,
        "roadmap_progress": roadmap_pct,
        "resume_score": resume_score,
        "interview_score": interview_score,
        "application_score": application_score,
        "recommendations": recommendations[:4],
        "gap": gap,
        "disclaimer": "Readiness is a heuristic blend of your saved activity — an estimate, not a prediction.",
    }


def active_internships(db: Session) -> list[Internship]:
    query = db.query(Internship).filter(Internship.verified.is_(True))
    if not config.DEMO_MODE:
        query = query.filter(Internship.demo.is_(False))
    items = query.all()
    return [item for item in items if internship_state(item) == "active"]


def matched_internships(
    db: Session, profile, limit: int = 6, domain: str | None = None
) -> list[dict]:
    levels = skill_map(profile.skills if profile else [])
    items = active_internships(db)
    serialized = [serialize_internship(item, levels) for item in items]
    if domain:
        serialized = [item for item in serialized if item["domain"] == domain]
    serialized.sort(key=lambda item: item["match_percent"], reverse=True)
    return serialized[:limit]


# ---------------------------------------------------------------------------
# Graph
# ---------------------------------------------------------------------------
def _slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def build_graph(db: Session, profile) -> dict:
    levels = skill_map(profile.skills if profile else [])
    nodes = []
    edges = []
    edge_ids = set()

    def add_node(node_id, node_type, label, subtitle, data, column):
        nodes.append(
            {
                "id": node_id,
                "type": node_type,
                "label": label,
                "subtitle": subtitle,
                "data": data,
                "position": {"x": column * 280, "y": 0},
            }
        )

    def add_edge(source, target, label=""):
        key = f"{source}->{target}"
        if key in edge_ids:
            return
        edge_ids.add(key)
        edges.append({"id": f"e-{len(edges)}", "source": source, "target": target, "label": label})

    # Interests
    interest_labels = {o["value"]: o["label"] for o in catalog.ASSESSMENT_OPTIONS["interests"]}
    interest_tags = []
    for domain in catalog.DOMAINS:
        for tag in domain["interests"]:
            if tag not in interest_tags:
                interest_tags.append(tag)
    for tag in interest_tags:
        related = [d["id"] for d in catalog.DOMAINS if tag in d["interests"]]
        add_node(
            f"interest:{tag}",
            "interest",
            interest_labels.get(tag, tag.title()),
            f"{len(related)} career domains",
            {
                "kind": "interest",
                "tag": tag,
                "description": f"An interest that connects to {len(related)} career domains and the skills they use.",
                "related_domains": [catalog.DOMAIN_BY_ID[d]["name"] for d in related],
                "next_steps": [
                    "Pick one domain and open a role to see its skills.",
                    "Try a small project from that domain before committing.",
                ],
                "resources": [],
            },
            0,
        )
        for domain_id in related:
            add_edge(f"interest:{tag}", f"domain:{domain_id}", "suggests")

    # Domains
    for domain in catalog.DOMAINS:
        roles = [r for r in catalog.ROLES if r["domain"] == domain["id"]]
        add_node(
            f"domain:{domain['id']}",
            "domain",
            domain["name"],
            f"{len(roles)} roles",
            {
                "kind": "domain",
                "description": domain["description"],
                "tagline": domain["tagline"],
                "roles": [r["title"] for r in roles],
                "skills": sorted({s["name"] for r in roles for s in r["skills"]}),
                "related_domains": [
                    d["name"] for d in catalog.DOMAINS if d["id"] != domain["id"]
                ][:3],
                "next_steps": [
                    "Open a role to inspect required skills and projects.",
                    "Compare two roles in the Career Simulator.",
                ],
                "resources": [
                    _resource_card(r)
                    for r in catalog.RESOURCES
                    if r["domain"] == domain["id"]
                ][:3],
            },
            1,
        )
        for role in roles:
            add_edge(f"domain:{domain['id']}", f"role:{role['slug']}", "contains")

    # Roles + skills + projects
    skill_roles: dict[str, list[str]] = {}
    skill_names: dict[str, str] = {}
    project_roles: dict[str, list[str]] = {}
    for role in catalog.ROLES:
        detail = catalog.role_detail(role)
        used_by = [r["title"] for r in catalog.ROLES if r["domain"] == role["domain"] and r["slug"] != role["slug"]]
        add_node(
            f"role:{role['slug']}",
            "role",
            role["title"],
            role["domain_name"],
            {
                "kind": "role",
                "slug": role["slug"],
                "title": role["title"],
                "domain_name": role["domain_name"],
                "description": role["summary"],
                "skills": role["skills"],
                "missing_skills": [
                    s["name"] for s in role["skills"] if levels.get(s["name"].lower(), 0) < 2
                ],
                "prerequisites": role["prerequisites"],
                "growth_path": role["growth_path"],
                "related": role["related_titles"],
                "resources": [
                    _resource_card(r) for r in detail["resources_detail"]
                ],
                "projects": [
                    {"id": p["id"], "title": p["title"], "level": p["level"]}
                    for p in detail["projects_detail"]
                ],
                "next_steps": [
                    f"Close the gap on {role['skills'][0]['name']}.",
                    f"Build: {detail['projects_detail'][0]['title'] if detail['projects_detail'] else 'a small project'}.",
                    "Run a mock interview for this role.",
                ],
                "used_by": used_by,
            },
            2,
        )
        for skill in role["skills"]:
            sid = f"skill:{_slug(skill['name'])}"
            skill_names.setdefault(sid, skill["name"])
            skill_roles.setdefault(sid, [])
            if role["title"] not in skill_roles[sid]:
                skill_roles[sid].append(role["title"])
            add_edge(f"role:{role['slug']}", sid, skill["priority"])
        for pid in role["projects"]:
            project = catalog.PROJECT_BY_ID.get(pid)
            if not project:
                continue
            project_roles.setdefault(pid, [])
            if role["title"] not in project_roles[pid]:
                project_roles[pid].append(role["title"])
            add_edge(f"role:{role['slug']}", f"project:{pid}", "build")

    for sid, name in skill_names.items():
        resources = [
            _resource_card(r)
            for r in catalog.RESOURCES
            if any(name.lower() == s.lower() for s in r["skills"])
        ][:3]
        add_node(
            sid,
            "skill",
            name,
            f"Used by {len(skill_roles.get(sid, []))} roles",
            {
                "kind": "skill",
                "name": name,
                "level": levels.get(name.lower(), 0),
                "status": (
                    "existing"
                    if levels.get(name.lower(), 0) >= 3
                    else "partial"
                    if levels.get(name.lower(), 0) >= 1
                    else "missing"
                ),
                "used_by": skill_roles.get(sid, []),
                "resources": resources,
                "next_steps": [
                    f"Add {name} to your profile once you can use it in a project.",
                    "Work through one resource, then apply it in a small task.",
                ],
                "description": f"{name} is a skill used across {len(skill_roles.get(sid, []))} related roles.",
            },
            3,
        )

    for pid, roles_for_project in project_roles.items():
        project = catalog.PROJECT_BY_ID[pid]
        add_node(
            f"project:{pid}",
            "project",
            project["title"],
            f"{project['level'].title()} · {project['domain']}",
            {
                "kind": "project",
                "id": project["id"],
                "title": project["title"],
                "description": project["description"],
                "level": project["level"],
                "stack": project["stack"],
                "skills": project["skills"],
                "features": project["features"],
                "steps": project["steps"],
                "used_by": roles_for_project,
                "resources": [
                    _resource_card(catalog.RESOURCE_BY_ID[rid])
                    for rid in project["resources"]
                    if rid in catalog.RESOURCE_BY_ID
                ],
                "next_steps": project["steps"][:3],
            },
            4,
        )

    # Internships (verified active listings only)
    internship_query = db.query(Internship).filter(Internship.verified.is_(True))
    if not config.DEMO_MODE:
        internship_query = internship_query.filter(Internship.demo.is_(False))
    internships = [
        item
        for item in internship_query.all()
        if internship_state(item) == "active"
    ][:12]
    for item in internships:
        add_node(
            f"internship:{item.id}",
            "internship",
            item.title,
            item.company,
            {
                "kind": "internship",
                **serialize_internship(item, levels),
                "next_steps": [
                    "Review the employer listing carefully.",
                    "Tailor your resume to the listed skills.",
                    "Track the application and set a reminder.",
                ],
                "resources": [],
            },
            5,
        )
        matched_projects = [
            pid
            for pid in project_roles
            if catalog.PROJECT_BY_ID[pid]["domain"] == item.domain
        ][:2]
        for pid in matched_projects:
            add_edge(f"project:{pid}", f"internship:{item.id}", "can lead to")

    # Lay out each column vertically
    columns: dict[int, list[dict]] = {}
    for node in nodes:
        col = int(node["position"]["x"] // 280)
        columns.setdefault(col, []).append(node)
    max_height = 0
    for col, col_nodes in columns.items():
        for index, node in enumerate(col_nodes):
            node["position"] = {"x": col * 300, "y": index * 118}
        max_height = max(max_height, (len(col_nodes) - 1) * 118)

    return {
        "nodes": nodes,
        "edges": edges,
        "stats": {
            "nodes": len(nodes),
            "edges": len(edges),
            "roles": len(catalog.ROLES),
            "internships": len(internships),
            "max_height": max_height,
        },
        "demo": config.DEMO_MODE,
        "note": "Curated career graph. Live market data can be layered in later.",
    }
