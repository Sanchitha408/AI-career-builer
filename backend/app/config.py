"""Central configuration. Everything secret comes from environment variables."""
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _bool(key: str, default: bool = False) -> bool:
    return os.getenv(key, str(default)).strip().lower() in {"1", "true", "yes", "on"}


# Application mode. In production (APP_ENV=production or DEMO_MODE=false) all
# demo/mock fallbacks are disabled and real providers must be configured.
APP_ENV = (os.getenv("APP_ENV", "development").strip().lower() or "development")
DEMO_MODE = _bool("DEMO_MODE", APP_ENV != "production")

DATABASE_URL = os.getenv(
    "DATABASE_URL", f"sqlite:///{(BASE_DIR / 'skillbridge.db').as_posix()}"
).strip()

SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-insecure-secret-change-me")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "10080"))
OTP_EXPIRE_MINUTES = int(os.getenv("OTP_EXPIRE_MINUTES", "10"))
OTP_RESEND_COOLDOWN_SECONDS = int(os.getenv("OTP_RESEND_COOLDOWN_SECONDS", "60"))
OTP_MAX_ATTEMPTS = int(os.getenv("OTP_MAX_ATTEMPTS", "5"))
OTP_MAX_PER_10_MINUTES = int(os.getenv("OTP_MAX_PER_10_MINUTES", "5"))

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

BREVO_API_KEY = os.getenv("BREVO_API_KEY", "").strip()
BREVO_SENDER_NAME = os.getenv("BREVO_SENDER_NAME", "SkillBridge AI").strip() or "SkillBridge AI"
BREVO_CONFIGURED = bool(BREVO_API_KEY)

SMTP_HOST = os.getenv("SMTP_HOST", "").strip()
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_FROM_EMAIL = (
    os.getenv("SMTP_FROM_EMAIL") or os.getenv("SMTP_FROM") or "no-reply@skillbridge.ai"
).strip()
SMTP_FROM = SMTP_FROM_EMAIL  # backward-compatible alias
SMTP_TLS = _bool("SMTP_TLS", True)
SMTP_SSL = _bool("SMTP_SSL", False)
SMTP_CONFIGURED = bool(SMTP_HOST and SMTP_FROM_EMAIL)
# Email delivery is configured when Brevo (preferred) or SMTP is available.
EMAIL_CONFIGURED = BREVO_CONFIGURED or SMTP_CONFIGURED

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
