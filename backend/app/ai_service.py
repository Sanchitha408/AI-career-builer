"""AI Copilot / Mentor. Uses any OpenAI-compatible endpoint when configured.
Demo guidance is only used when DEMO_MODE is enabled; real mode surfaces a
clear configuration/provider error instead of faking a reply."""
import json
import logging
import re

import httpx

from . import catalog, config
from .utils import skill_map

logger = logging.getLogger("skillbridge.ai")


class AIServiceError(RuntimeError):
    """Raised when a live AI provider is required but unavailable."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def parse_json_response(text: str):
    """Extract a JSON object/array from a model reply, tolerating code fences."""
    cleaned = (text or "").strip()
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, re.S)
    if fence:
        cleaned = fence.group(1).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass
    decoder = json.JSONDecoder()
    for index, char in enumerate(cleaned):
        if char in "{[":
            try:
                value, _ = decoder.raw_decode(cleaned[index:])
                return value
            except json.JSONDecodeError:
                continue
    raise ValueError("Model did not return valid JSON.")

SYSTEM_PROMPT = (
    "You are SkillBridge AI, a career copilot for students and early-career learners. "
    "Be concise, practical, and honest. Never guarantee outcomes or invent experience "
    "for the user. Prefer a short answer with 2–4 concrete next actions, and mention "
    "that time estimates are indicative. Use plain text with short markdown-style "
    "headings and bullet points."
)


def _context_summary(user, profile, role: dict | None) -> str:
    levels = skill_map(profile.skills if profile else [])
    skills = ", ".join(f"{name} ({level}/3)" for name, level in levels.items()) or "none recorded"
    interests = ", ".join(profile.interests or []) if profile else ""
    return (
        f"User name: {user.full_name or 'learner'}. "
        f"Target role: {role['title'] if role else 'not set'}. "
        f"Starting point: {user.starting_role or 'not set'}. "
        f"Skills: {skills}. Interests: {interests or 'not set'}. "
        f"Weekly study hours: {profile.weekly_hours if profile else 8}."
    )


def call_live_ai(system: str, messages: list[dict], max_tokens: int = 700) -> str:
    """Call the configured OpenAI-compatible chat completions endpoint."""
    if not config.AI_CONFIGURED:
        raise AIServiceError(
            "AI provider is not configured. Set AI_API_KEY (and optionally AI_BASE_URL/AI_MODEL).",
            503,
        )
    try:
        response = httpx.post(
            f"{config.AI_BASE_URL}/chat/completions",
            headers={
                "Authorization": f"Bearer {config.AI_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "model": config.AI_MODEL,
                "temperature": 0.4,
                "max_tokens": max_tokens,
                "messages": [{"role": "system", "content": system}, *messages],
            },
            timeout=30,
        )
        response.raise_for_status()
        data = response.json()
        content = data["choices"][0]["message"]["content"]
        if not isinstance(content, str) or not content.strip():
            raise ValueError("AI provider returned an empty response.")
        return content.strip()
    except AIServiceError:
        raise
    except Exception as exc:  # pragma: no cover - external provider
        logger.warning("Live AI request failed: %s", exc)
        if not config.DEMO_MODE:
            raise AIServiceError(
                "AI provider request failed. Check AI_API_KEY, AI_BASE_URL and AI_MODEL.", 502
            ) from exc
        raise


def _call_live_ai(system: str, messages: list[dict]) -> str:
    return call_live_ai(system, messages)


def _demo_copilot(message: str, user, profile, role: dict | None) -> str:
    lower = message.lower()
    levels = skill_map(profile.skills if profile else [])
    role_name = role["title"] if role else "your target role"
    missing = []
    if role:
        missing = [s["name"] for s in role["skills"] if levels.get(s["name"].lower(), 0) < 2]
    weekly = profile.weekly_hours if profile else 8
    name = (user.full_name or "there").split(" ")[0]

    if any(word in lower for word in ("resume", "cv", "keyword")):
        return (
            f"**Resume review approach, {name}**\n"
            "• Use the Resume Analyzer with the exact role you are targeting — it checks structure, keywords, and readability.\n"
            "• Lead every bullet with what you did and the result; add numbers only when they are real.\n"
            "• Mirror genuinely held skills from the job description. Never add a tool you cannot discuss.\n"
            "• Export the report, fix the top three suggestions, then re-analyze.\n\n"
            "Want a stronger signal? paste your resume text into the analyzer and target "
            f"{role_name}."
        )
    if any(word in lower for word in ("interview", "mock", "behavioural", "behavioral", "star")):
        return (
            "**Interview practice plan**\n"
            "1. Pick your target role and medium difficulty in Mock Interviews.\n"
            "2. Answer out loud first, then type a tighter version.\n"
            "3. For behavioural questions use STAR: situation, task, action, result.\n"
            "4. For technical questions state the approach, one trade-off, and how you would verify it.\n"
            "5. Re-run the same set a week later and compare the feedback.\n\n"
            f"Focus your examples on {role_name} responsibilities and the skills you can genuinely demonstrate."
        )
    if any(word in lower for word in ("roadmap", "learn", "next", "study", "hours", "plan")):
        focus = ", ".join(missing[:3]) if missing else "the next milestone in your roadmap"
        return (
            f"**Your next learning block**\n"
            f"• Priority skills: {focus}.\n"
            f"• At {weekly} hours/week, block two sessions: one concept, one applied task.\n"
            "• Finish each session with something visible — a note, commit, query, or chart.\n"
            "• Re-run the skill gap every two weeks; adjust scope rather than abandoning the plan.\n\n"
            "Open your roadmap and continue from the highlighted item. Durations shown there are indicative."
        )
    if any(word in lower for word in ("internship", "job", "apply", "application", "hire")):
        return (
            "**Internship search tactics**\n"
            "• Filter by the skills you already have 2/3+ confidence in, then apply where the gap is learnable.\n"
            "• Apply through the employer link, not through this prototype.\n"
            "• Tailor the top third of your resume for each role and track it in Applications.\n"
            "• Set reminders for deadlines; listings without deadlines need confirmation with the employer.\n\n"
            "Aim for a small number of well-targeted applications over mass applying."
        )
    if any(word in lower for word in ("python", "sql", "javascript", "react", "figma", "machine learning")):
        target = next((w for w in ("python", "sql", "javascript", "react", "figma", "machine learning") if w in lower), "that skill")
        resource = next(
            (r for r in catalog.RESOURCES if target in " ".join(r["skills"]).lower()),
            None,
        )
        link_line = f"\n\nSuggested resource: {resource['title']} — {resource['url']}" if resource else ""
        return (
            f"**{target.title()} in practice**\n"
            f"• Learn the smallest useful subset first, then apply it in a real task.\n"
            f"• For {target_name(target)}, build one tiny project that forces you to debug.\n"
            "• Test your understanding by explaining a trade-off to someone else.\n"
            "• Add it to your profile only when you can show where you used it."
            f"{link_line}"
        )
    return (
        f"**Where to focus next, {name}**\n"
        f"• Target: {role_name}. Skill coverage is built from your saved profile.\n"
        f"• Missing or partial priorities: {', '.join(missing[:4]) if missing else 'none — deepen your projects'}.\n"
        "• Pick one action for this week: a roadmap item, a resume review, or one tracked application.\n"
        "• Use the graph and simulator to compare routes before committing.\n\n"
        "Tell me what you are deciding between — two roles, a project, or an application — and I will lay out a concrete comparison."
    )


def target_name(value: str) -> str:
    return {"python": "data or backend work", "sql": "analytics", "react": "front-end work"}.get(
        value, "your target role"
    )


def _demo_mentor(message: str, career: str, level: str, project: str) -> str:
    domain = catalog.DOMAIN_BY_ID.get(career)
    domain_name = domain["name"] if domain else (career or "your chosen field")
    project_name = project or (
        catalog.PROJECTS[0]["title"] if not domain else next(
            (p["title"] for p in catalog.PROJECTS if p["domain"] == career),
            "a focused starter project",
        )
    )
    lower = message.lower()
    if any(word in lower for word in ("bug", "error", "debug", "stuck", "failing", "broken")):
        return (
            f"**Debugging checklist for {project_name}**\n"
            "1. Reproduce the smallest failing case and write down the expected vs actual result.\n"
            "2. Read the full error message and the first stack frame that belongs to your code.\n"
            "3. Add one log or print at the boundary where data enters the failing function.\n"
            "4. Check assumptions: types, nulls, empty lists, timezone, and permissions.\n"
            "5. Change one thing at a time; keep a note of what you tried.\n"
            "6. If still stuck, isolate the section in a minimal example and ask a specific question.\n\n"
            "Paste the error text and what you already tried if you want a more targeted next step."
        )
    return (
        f"**Project direction: {project_name}**\n"
        f"• Level: {level}. Field: {domain_name}.\n"
        "1. Define a one-paragraph brief: who it is for, the problem, and what “done” looks like.\n"
        "2. Build the thinnest end-to-end slice first — even if the data is hard-coded.\n"
        "3. Add one differentiating feature, then write down the trade-offs you made.\n"
        "4. Ask for feedback from one real user and make one change based on it.\n"
        "5. Publish with a README covering setup, decisions, and known limitations.\n\n"
        "Open AI Project Mentor for a full stack, step-by-step build plan, and feature ideas. "
        "Time and complexity estimates are indicative."
    )


def generate_copilot_reply(message: str, user, profile, role: dict | None) -> dict:
    if config.AI_CONFIGURED:
        try:
            context = _context_summary(user, profile, role)
            reply = _call_live_ai(
                SYSTEM_PROMPT + " Context: " + context,
                [{"role": "user", "content": message}],
            )
            return {"reply": reply, "demo": False, "provider": "live", "model": config.AI_MODEL}
        except Exception as exc:  # pragma: no cover - external provider
            if not config.DEMO_MODE:
                if isinstance(exc, AIServiceError):
                    raise
                raise AIServiceError("AI provider request failed.", 502) from exc
            logger.warning("Live AI failed, using demo reply: %s", exc)
            return {
                "reply": _demo_copilot(message, user, profile, role),
                "demo": True,
                "provider": "demo",
                "note": "Live AI was unavailable, so this is a structured demo response.",
            }
    if not config.DEMO_MODE:
        raise AIServiceError(
            "AI provider is not configured. Set AI_API_KEY on the server to use the copilot.",
            503,
        )
    return {
        "reply": _demo_copilot(message, user, profile, role),
        "demo": True,
        "provider": "demo",
        "note": "Demo copilot — add AI_API_KEY in backend/.env to use a live model.",
    }


def generate_mentor_reply(message: str, career: str, level: str, project: str, user, profile) -> dict:
    if config.AI_CONFIGURED and message:
        try:
            context = _context_summary(user, profile, None)
            reply = _call_live_ai(
                SYSTEM_PROMPT
                + " You are also an AI project mentor. Help with build plans, features, and debugging."
                + " Context: "
                + context
                + f" Field: {career}. Level: {level}. Project: {project}.",
                [{"role": "user", "content": message}],
            )
            return {"reply": reply, "demo": False, "provider": "live", "model": config.AI_MODEL}
        except Exception as exc:  # pragma: no cover
            if not config.DEMO_MODE:
                if isinstance(exc, AIServiceError):
                    raise
                raise AIServiceError("AI provider request failed.", 502) from exc
            logger.warning("Live mentor AI failed: %s", exc)
            return {
                "reply": _demo_mentor(message, career, level, project),
                "demo": True,
                "provider": "demo",
                "note": "Live AI was unavailable, so this is a structured demo response.",
            }
    if message and not config.AI_CONFIGURED and not config.DEMO_MODE:
        raise AIServiceError(
            "AI provider is not configured. Set AI_API_KEY on the server to use the project mentor.",
            503,
        )
    if not config.DEMO_MODE and not message:
        # Project suggestions themselves are curated; no AI reply was requested.
        return {"reply": "", "demo": False, "provider": "none"}
    return {
        "reply": _demo_mentor(message, career, level, project),
        "demo": True,
        "provider": "demo",
        "note": "Demo mentor — add AI_API_KEY in backend/.env to use a live model.",
    }


def mentor_projects(career: str, level: str) -> list[dict]:
    items = catalog.PROJECTS
    if career and career in catalog.DOMAIN_BY_ID:
        items = [p for p in items if p["domain"] == career]
    if level in {"beginner", "intermediate", "advanced"}:
        filtered = [p for p in items if p["level"] == level]
        if filtered:
            items = filtered
    result = []
    for project in items[:6]:
        data = dict(project)
        data["resources_detail"] = [
            catalog.RESOURCE_BY_ID[rid]
            for rid in project["resources"]
            if rid in catalog.RESOURCE_BY_ID
        ]
        data["skills_detail"] = project["skills"]
        data["steps"] = project["steps"]
        result.append(data)
    return result
