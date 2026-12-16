"""OTP email delivery.

In production (DEMO_MODE=false) every code is delivered over real SMTP and a
misconfigured or failing provider raises a clear error — codes are never
returned through the API. In local demo mode only, if SMTP is not configured,
the code is returned explicitly so registration can be tested locally.
"""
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


class EmailDeliveryError(RuntimeError):
    """Raised when the verification email could not be delivered."""


def _build_message(to_email: str, code: str, purpose: str) -> EmailMessage:
    message = EmailMessage()
    message["Subject"] = f"SkillBridge AI verification code: {code}"
    message["From"] = config.SMTP_FROM_EMAIL
    message["To"] = to_email
    action = PURPOSE_LABEL.get(purpose, "continue")
    message.set_content(
        f"Your SkillBridge AI verification code is {code}.\n\n"
        f"Use it to {action}. It expires in {config.OTP_EXPIRE_MINUTES} minutes "
        f"and can be used up to {config.OTP_MAX_ATTEMPTS} times.\n\n"
        "If you did not request this code, you can ignore this email."
    )
    return message


def send_otp_email(to_email: str, code: str, purpose: str) -> dict:
    """Deliver an OTP to the exact recipient address.

    Returns {"delivery": "email"} on success. In local demo mode only, when
    SMTP is not configured, returns {"delivery": "demo", "dev_code": ...,
    "warning": ...}. Raises EmailDeliveryError in production or whenever SMTP
    delivery fails.
    """
    if not config.SMTP_CONFIGURED:
        if config.DEMO_MODE:
            return {
                "delivery": "demo",
                "dev_code": code,
                "warning": (
                    "SMTP is not configured. Showing the verification code locally "
                    "(demo mode). Set SMTP_HOST and SMTP_FROM_EMAIL to send real email."
                ),
            }
        raise EmailDeliveryError(
            "Email delivery is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, "
            "SMTP_PASSWORD and SMTP_FROM_EMAIL on the server before registering."
        )

    message = _build_message(to_email, code, purpose)
    context = ssl.create_default_context()
    try:
        if config.SMTP_SSL:
            with smtplib.SMTP_SSL(
                config.SMTP_HOST, config.SMTP_PORT, timeout=20, context=context
            ) as smtp:
                if config.SMTP_USER:
                    smtp.login(config.SMTP_USER, config.SMTP_PASSWORD)
                smtp.send_message(message)
        else:
            with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=20) as smtp:
                smtp.ehlo()
                if config.SMTP_TLS:
                    smtp.starttls(context=context)
                    smtp.ehlo()
                if config.SMTP_USER:
                    smtp.login(config.SMTP_USER, config.SMTP_PASSWORD)
                smtp.send_message(message)
        logger.info("OTP email sent to %s for purpose %s", to_email, purpose)
        return {"delivery": "email"}
    except Exception as exc:  # pragma: no cover - depends on external provider
        logger.error("SMTP delivery to %s failed: %s", to_email, exc)
        raise EmailDeliveryError(
            "Could not send the verification email. Check the SMTP settings "
            "(SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM_EMAIL, "
            "SMTP_TLS/SMTP_SSL) and try again."
        ) from exc
