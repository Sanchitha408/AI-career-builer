"""Central configuration. Everything secret comes from environment variables."""
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _bool(key: str, default: bool = False) -> bool:
    return os.getenv(key, str(default)).strip().lower() in {"1", "true", "yes", "on"}


DATABASE_URL = os.getenv(
    "DATABASE_URL", f"sqlite:///{(BASE_DIR / 'skillbridge.db').as_posix()}"
).strip()

SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-insecure-secret-change-me")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "10080"))
OTP_EXPIRE_MINUTES = int(os.getenv("OTP_EXPIRE_MINUTES", "10"))

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

SMTP_HOST = os.getenv("SMTP_HOST", "").strip()
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_FROM = os.getenv("SMTP_FROM", "no-reply@skillbridge.ai").strip()
SMTP_TLS = _bool("SMTP_TLS", True)
SMTP_CONFIGURED = bool(SMTP_HOST and SMTP_FROM)

AI_API_KEY = os.getenv("AI_API_KEY", "").strip()
AI_BASE_URL = os.getenv("AI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
AI_MODEL = os.getenv("AI_MODEL", "gpt-4o-mini").strip()
AI_CONFIGURED = bool(AI_API_KEY)

INTERNSHIP_API_URL = os.getenv("INTERNSHIP_API_URL", "").strip()
INTERNSHIP_API_KEY = os.getenv("INTERNSHIP_API_KEY", "").strip()
INTERNSHIP_API_CONFIGURED = bool(INTERNSHIP_API_URL)

ADMIN_EMAILS = {
    email.strip().lower()
    for email in os.getenv("ADMIN_EMAILS", "admin@skillbridge.ai").split(",")
    if email.strip()
}

DEMO_STUDENT_EMAIL = os.getenv("DEMO_STUDENT_EMAIL", "student@skillbridge.ai").lower()
DEMO_STUDENT_PASSWORD = os.getenv("DEMO_STUDENT_PASSWORD", "Student@12345")
DEMO_ADMIN_EMAIL = os.getenv("DEMO_ADMIN_EMAIL", "admin@skillbridge.ai").lower()
DEMO_ADMIN_PASSWORD = os.getenv("DEMO_ADMIN_PASSWORD", "Admin@12345")
