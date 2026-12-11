# SkillBridge AI

> **Discover your career. Build your future.**

A full-stack career exploration and readiness prototype for students and early-career learners. SkillBridge AI connects interests to career domains, roles, skills, projects, and internships — then keeps the learner's roadmap, resume, applications, and AI conversations in one authenticated workspace.

---

## 1. Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18 + Vite, Tailwind CSS, Lucide React, React Flow, Recharts, React Router |
| Backend | Python + FastAPI, SQLAlchemy 2, SQLite (PostgreSQL-ready), JWT auth, PBKDF2 passwords |
| Email / OTP | SMTP when configured; transparent local demo code otherwise |
| AI | Optional OpenAI-compatible chat API; structured demo responses when unset |
| Internship feed | Optional permitted HTTP feed; curated demo listings otherwise |

All data that is curated/placeholder is labelled **Demo Data** in the UI. Career content, AI responses, internship listings, and learning links are prototype data and should be validated against primary sources before real decisions.

---

## 2. Project structure

```
AI_career_builder/
├── README.md
├── .gitignore
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   └── app/
│       ├── main.py              # FastAPI app, CORS, startup seed
│       ├── config.py            # env-driven configuration
│       ├── database.py          # SQLAlchemy engine/session
│       ├── models.py            # user-scoped tables
│       ├── schemas.py           # request validation
│       ├── auth.py              # JWT, PBKDF2, OTP
│       ├── emailer.py           # SMTP with demo fallback
│       ├── catalog.py           # curated domains, roles, resources, projects, internships
│       ├── services.py          # assessment, gap, roadmap, simulator, readiness, graph
│       ├── resume_service.py    # PDF/DOCX parsing + heuristic analysis
│       ├── interview_service.py # question bank + answer feedback
│       ├── ai_service.py        # copilot/mentor with demo fallback
│       ├── seed.py              # catalog + demo student/admin seeding
│       └── routers/             # auth, profile, careers, graph, roadmap, resources,
│                                # ai, resume, interviews, internships, dashboard, admin
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── index.html
    └── src/
        ├── main.jsx / App.jsx
        ├── index.css            # Tailwind + component classes
        ├── context/AuthContext.jsx
        ├── lib/                 # API client + formatting
        ├── components/          # AppLayout, ProtectedRoute, ChatBox, shared UI
        └── pages/               # Auth, Onboarding, Dashboard, Profile, Assessment,
                                 # Explorer, Graph, Simulator, Roadmap, Resources,
                                 # Copilot, Mentor, Resume, Interviews, Internships, Admin
```

---

## 3. Quick start

### 3.1 Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Optional: configure integrations
cp .env.example .env               # edit values; the app runs without this file

uvicorn app.main:app --reload --port 8000
```

- API: http://localhost:8000
- OpenAPI docs: http://localhost:8000/docs
- Health/integration status: http://localhost:8000/api/health

On first boot the backend creates `backend/skillbridge.db`, seeds the curated catalogue, a demo student with rich progress, and a demo admin. The SQLite database is ignored by git.

### 3.2 Frontend

```bash
cd frontend
npm install
cp .env.example .env               # optional; defaults to http://localhost:8000/api
npm run dev
```

Open http://localhost:5173.

### 3.3 Demo accounts

These are seeded **only on first boot** (delete `backend/skillbridge.db` to reseed):

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@skillbridge.ai` | `Student@12345` |
| Admin | `admin@skillbridge.ai` | `Admin@12345` |

The sign-in screen also has one-click demo buttons. Demo credentials can be changed in `backend/.env`.

---

## 4. Authentication, OTP, and onboarding gate

- **Register**: name, email, password (min 8 chars) → the backend sends a 6-digit verification code.
- **Verify**: enter the code. With SMTP unconfigured, the code is returned by the API and shown in the UI with a **Demo OTP** badge; it is also available in the backend response.
- **Sign in**: verified users receive a JWT (7-day default). Unverified users are prompted to request a code.
- **Reset password**: request an OTP for the email, enter the code plus a new password. Unknown emails receive a generic response (no account enumeration).
- **Onboarding**: after verification, a required screen collects the user's full name (required) and optional starting role/interests before `/app/*` unlocks.
- **Protected routes**: the React router redirects unauthenticated users to `/auth`; incomplete onboarding users to `/onboarding`. All app APIs require a Bearer token.
- **User isolation**: progress, notes, resumes, chats, assessments, roadmap progress, saved resources, and applications are queried by `user_id`. Admin APIs require the admin flag.

### OTP behaviour in development

| Setting | Behaviour |
| --- | --- |
| `SMTP_HOST` empty | Code returned in API/UI as demo; logged badge in the UI |
| SMTP configured | Real HTML/text email sent; if delivery fails, safe demo fallback with a warning |
| Limits | 10-minute expiry, max 5 attempts, 5 requests per 10 minutes |

To use real email, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, and `SMTP_TLS`.

---

## 5. Environment variables

Copy `backend/.env.example` to `backend/.env`. Never commit `.env`.

| Variable | Purpose | Default |
| --- | --- | --- |
| `SECRET_KEY` | JWT signing secret — change in any non-local environment | dev placeholder |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Session lifetime | `10080` |
| `OTP_EXPIRE_MINUTES` | OTP lifetime | `10` |
| `DATABASE_URL` | SQLAlchemy URL (SQLite or PostgreSQL) | local SQLite file |
| `CORS_ORIGINS` | Comma-separated frontend origins | `localhost:5173` |
| `SMTP_*` | Real OTP email delivery | unset → demo |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` | OpenAI-compatible chat provider | unset → demo responses |
| `INTERNSHIP_API_URL`, `INTERNSHIP_API_KEY` | Permitted live internship feed | unset → demo listings |
| `ADMIN_EMAILS` | Emails auto-promoted to admin on signup | `admin@skillbridge.ai` |
| `DEMO_*` | Seeded demo credentials | see `.env.example` |

Frontend: `VITE_API_URL` (default `http://localhost:8000/api`).

> Live internship sync expects a JSON array (or `results`/`jobs`/`data` array) with fields such as `title`, `company`, `location`, `remote`, `url`, `skills`, `domain`, `deadline`, `description`. Only connect feeds you are permitted to use; do not scrape prohibited sources.

---

## 6. Feature map

| Module | What it does |
| --- | --- |
| **Student dashboard** | Readiness score (weighted estimate), breakdown chart, recommendations, target role, skill progress, active roadmap status, saved learning, matched internships, application stats |
| **Profile & progress** | Full name, target role, weekly hours, education, interests, skills with levels, projects, links, resume text, account export |
| **Career assessment** | Multi-step interests/subjects/skills/preferences/goals → ranked role recommendations with explanations, required skills, and next steps; explicitly framed as exploration |
| **Career explorer** | Search 21 roles across 7 domains; inspect responsibilities, skills/priorities, prerequisites, related careers, growth path, resources, and projects |
| **Career graph** | React Flow hierarchy interests → domains → roles → skills/projects → internships; zoom, pan, drag, search, type filters, expand/collapse, minimap, node detail drawer with gaps and links |
| **Simulator & skill gap** | Fast-track / balanced / project-first routes with prerequisites, missing skills, milestones, indicative hours/weeks at adjustable hours; gap radar, existing/partial/missing statuses, priorities, resources, project ideas |
| **Roadmap** | Beginner → Intermediate → Advanced → Practice → Projects stages with milestones, resources, practice tasks, projects, duration estimates, checkbox progress saved per user, resume-where-you-left-off |
| **Resource hub** | 44 curated resources across video, playlist, course, docs, article, guide, practice, and project tutorials; search + type/difficulty/domain/free/paid filters; save, notes, Not Started/In Progress/Completed |
| **AI copilot** | Context-aware chat (name, target role, skills, interests, hours) with history per user and structured local demo responses |
| **AI project mentor** | Project suggestions by field/level with stack, features, step-by-step plan, resources, and a debugging/chat panel |
| **Resume analyzer** | PDF/DOCX/TXT upload or paste; target role + optional job description; structure, keyword coverage, readability, impact signals, parsing warnings, truthful suggestions, text report export, deletion |
| **Mock interviews** | Role + difficulty, technical and behavioural questions, per-answer structured feedback, session history, deletion |
| **Internships & tracker** | Source, verification date, matched/missing skills, match %, external application links, demo labels, deadline/expiry logic, statuses Saved/Applied/Interview/Rejected/Selected, notes, reminders |
| **Admin** | Users/listing/resource stats, verification, open/close, deadline edits, source refresh, sync/error logs, unverified/expired review, resource curation with last-verified dates |

### Expiry rules

- Listings past their deadline are **expired**; roles marked closed are **closed**.
- Active results hide expired/closed listings; they remain accessible via “include history”.
- Listings with **no published deadline** stay active but carry a warning to confirm with the employer.
- Unverified listings are hidden from students until an admin verifies them.
- “Apply” always opens the employer URL; the platform never auto-submits an application.

### Estimates and responsible data

- Readiness, match percentages, learning durations, resume scores, and interview feedback are **heuristic estimates**, labelled as such.
- Resume suggestions are derived from text patterns and never invent skills, experience, or achievements.
- AI and internship integrations are optional; demo fallbacks are explicit in the UI.
- Uploaded resume files are parsed in-memory; only the analysis report is stored. Users can delete reports and export all account data.
- Admin tools are role-protected and user data is scoped by account.

---

## 7. PostgreSQL migration

The models use portable SQLAlchemy types (`JSON`, `String`, `DateTime`, `Boolean`, etc.). To move to PostgreSQL:

1. Set `DATABASE_URL=postgresql+psycopg://user:password@host:5432/skillbridge`.
2. Add a PostgreSQL driver (e.g. `psycopg[binary]`) to `requirements.txt`.
3. Restart the backend. Tables are created on startup and seeding runs if empty.

For production, replace `Base.metadata.create_all` with Alembic migrations, rotate `SECRET_KEY`, use HTTPS, restrict CORS, and configure SMTP/AI/feed credentials via a secret manager.

---

## 8. API overview

All app endpoints are under `/api`. Interactive docs at `/docs`.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `/request-otp`, `/verify-otp`, `/reset-password`, `/login`, `/onboarding`; `GET /auth/me` |
| Profile | `GET/PATCH /me`, `/me/profile`; `GET /me/export` |
| Careers | `GET /careers/domains`, `/careers/roles`, `/careers/roles/{slug}`, `/careers/assessment/questions`; `POST /careers/assessment`; `GET /careers/assessment/history` |
| Graph | `GET /graph` |
| Roadmap | `GET /roadmap`, `POST /roadmap/progress`, `POST /roadmap/reset` |
| Tools | `POST /simulator`, `GET /skill-gap` |
| Resources | `GET /resources`, `/resources/meta`, `/resources/saved`; `POST/DELETE /resources/{id}/save` |
| AI | `POST /ai/copilot`, `/ai/mentor`; history GET/DELETE; `GET /ai/mentor/projects` |
| Resume | `POST /resume/analyze`; `GET /resume`, `/resume/{id}`, `/resume/{id}/export`; `DELETE /resume/{id}` |
| Interviews | `POST /interviews/start`, `/interviews/{id}/submit`; `GET /interviews`, `/interviews/{id}`; `DELETE /interviews/{id}` |
| Internships | `GET /internships`, `/internships/{id}`; `POST /internships/{id}/save` |
| Applications | `GET/POST /applications`; `PATCH/DELETE /applications/{id}` |
| Dashboard | `GET /dashboard` |
| Admin | `GET /admin/summary`, `/admin/internships`, `/admin/logs`, `/admin/sources`, `/admin/resources`; `PATCH /admin/internships/{id}`; verify/sync/create endpoints |
| Health | `GET /api/health` |

---

## 9. Scripts & verification

```bash
# Frontend production build
cd frontend && npm run build

# Backend import check
cd backend && .venv/bin/python -c "from app.main import app; print('ok')"

# API smoke test (backend running)
curl http://localhost:8000/api/health
```

---

## 10. Known limitations

- Curated career, resource, project, and internship data is prototype content, not a live labour-market dataset.
- Resume scoring and interview feedback use deterministic heuristics; they are practice aids only.
- Live internship import expects a simple JSON feed shape and does not deduplicate identical external roles beyond the mapped id.
- No background scheduler is included for feed refreshes; admin-triggered sync is the supported path.
- Demo listings use `example.com` URLs and are never submitted to on the user's behalf.
- The local demo OTP flow intentionally returns codes through the API for development; never enable that behaviour for a public deployment — configure SMTP.
