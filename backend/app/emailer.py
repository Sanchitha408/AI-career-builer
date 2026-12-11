"""OTP delivery. Uses SMTP when configured, otherwise returns the code through
the API so the local demo flow keeps working. Never log secrets."""
import logging
import smtplib
import ssl
from email.message import EmailMessage

from . import config

logger = logging.getLogger("skillbridge.email")

PURPOSE_LABEL = {
    "signup": "verify your new SkillBridge AI account",
    "verify": "verify your email address",
    "reset": "reset your SkillBridge AI password",
}


def send_otp_email(to_email: str, code: str, purpose: str) -> dict:
    """Return {delivery, dev_code?, warning?}. `dev_code` is only present when
    email delivery is not configured/available, and the UI labels it as demo."""
    if not config.SMTP_CONFIGURED:
        return {
            "delivery": "demo",
            "dev_code": code,
            "warning": "SMTP is not configured. Showing the verification code locally (demo mode).",
        }

    message = EmailMessage()
    message["Subject"] = f"SkillBridge AI verification code: {code}"
    message["From"] = config.SMTP_FROM
    message["To"] = to_email
    message.set_content(
        f"Your SkillBridge AI verification code is {code}. "
        f"Use it to {PURPOSE_LABEL.get(purpose, 'continue')}. "
        f"It expires in {config.OTP_EXPIRE_MINUTES} minutes.\n\n"
        "If you did not request this code, you can ignore this email."
    )
    try:
        if config.SMTP_TLS:
            context = ssl.create_default_context()
            with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=15) as smtp:
                smtp.starttls(context=context)
                if config.SMTP_USER:
                    smtp.login(config.SMTP_USER, config.SMTP_PASSWORD)
                smtp.send_message(message)
        else:
            with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=15) as smtp:
                if config.SMTP_USER:
                    smtp.login(config.SMTP_USER, config.SMTP_PASSWORD)
                smtp.send_message(message)
        return {"delivery": "email"}
    except Exception as exc:  # pragma: no cover - depends on external provider
        logger.warning("SMTP delivery failed: %s", exc)
        return {
            "delivery": "demo",
            "dev_code": code,
            "warning": "Email delivery failed. Showing the verification code locally (demo mode).",
        }
