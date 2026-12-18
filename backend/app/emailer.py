"""OTP email delivery.

When BREVO_API_KEY is set, codes are sent through the Brevo HTTPS email API
(port 443), which works on hosts that block outbound SMTP ports such as
Render's free tier. SMTP is used only as a fallback when BREVO_API_KEY is
empty. In production (DEMO_MODE=false) every code is delivered over a real
provider and a misconfigured or failing provider raises a clear error — codes
are never returned through the API. In local demo mode only, if no email
provider is configured, the code is returned explicitly for local testing.
"""
import logging
import smtplib
import ssl
from email.message import EmailMessage

import httpx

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


def _brevo_sender_email() -> str:
    return config.SMTP_FROM_EMAIL or config.SMTP_USER or "no-reply@skillbridge.ai"


def _send_via_brevo(to_email: str, code: str, purpose: str) -> None:
    action = PURPOSE_LABEL.get(purpose, "continue")
    subject = f"SkillBridge AI verification code: {code}"
    text_content = (
        f"Your SkillBridge AI verification code is {code}.\n\n"
        f"Use it to {action}. It expires in {config.OTP_EXPIRE_MINUTES} minutes "
        f"and can be used up to {config.OTP_MAX_ATTEMPTS} times.\n\n"
        "If you did not request this code, you can ignore this email."
    )
    html_content = (
        f"<p>Your SkillBridge AI verification code is "
        f"<strong style=\"font-size:20px;letter-spacing:3px\">{code}</strong>.</p>"
        f"<p>Use it to {action}. It expires in {config.OTP_EXPIRE_MINUTES} minutes "
        f"and can be used up to {config.OTP_MAX_ATTEMPTS} times.</p>"
        "<p>If you did not request this code, you can ignore this email.</p>"
    )
    payload = {
        "sender": {
            "name": config.BREVO_SENDER_NAME,
            "email": _brevo_sender_email(),
        },
        "to": [{"email": to_email}],
        "subject": subject,
        "htmlContent": html_content,
        "textContent": text_content,
    }
    headers = {
        "api-key": config.BREVO_API_KEY,
        "content-type": "application/json",
        "accept": "application/json",
    }
    try:
        response = httpx.post(
            "https://api.brevo.com/v3/smtp/email",
            headers=headers,
            json=payload,
            timeout=20,
        )
    except Exception as exc:  # pragma: no cover - depends on network
        logger.error("Brevo delivery to %s failed before response: %s", to_email, exc)
        raise EmailDeliveryError(
            "Could not send the verification email through Brevo. The request to "
            "api.brevo.com failed. Check the server's network connection and try again."
        ) from exc

    if response.status_code >= 400:
        body = response.text[:1000]
        logger.error(
            "Brevo delivery to %s failed: status=%s response=%s",
            to_email,
            response.status_code,
            body,
        )
        detail = body
        try:
            parsed = response.json()
            detail = parsed.get("message") or parsed.get("code") or body
        except Exception:
            pass
        raise EmailDeliveryError(
            f"Could not send the verification email through Brevo "
            f"(status {response.status_code}): {detail}. Check BREVO_API_KEY and "
            f"that the sender email ({_brevo_sender_email()}) is verified in Brevo."
        )

    logger.info(
        "Brevo OTP email sent to %s for purpose %s (status %s)",
        to_email,
        purpose,
        response.status_code,
    )


def _send_via_smtp(to_email: str, code: str, purpose: str) -> None:
    message = _build_message(to_email, code, purpose)
    context = ssl.create_default_context()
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
    logger.info("SMTP OTP email sent to %s for purpose %s", to_email, purpose)


def send_otp_email(to_email: str, code: str, purpose: str) -> dict:
    """Deliver an OTP to the exact recipient address.

    Returns {"delivery": "email"} on success. In local demo mode only, when no
    email provider is configured, returns {"delivery": "demo", "dev_code": ...,
    "warning": ...}. Raises EmailDeliveryError in production or whenever
    delivery fails.
    """
    if not config.BREVO_API_KEY and not config.SMTP_CONFIGURED:
        if config.DEMO_MODE:
            return {
                "delivery": "demo",
                "dev_code": code,
                "warning": (
                    "Email is not configured. Showing the verification code locally "
                    "(demo mode). Set BREVO_API_KEY or SMTP settings to send real email."
                ),
            }
        raise EmailDeliveryError(
            "Email delivery is not configured. Set BREVO_API_KEY (recommended) or "
            "SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and SMTP_FROM_EMAIL on "
            "the server before registering."
        )

    if config.BREVO_API_KEY:
        _send_via_brevo(to_email, code, purpose)
        return {"delivery": "email"}

    try:
        _send_via_smtp(to_email, code, purpose)
        return {"delivery": "email"}
    except Exception as exc:  # pragma: no cover - depends on external provider
        logger.error("SMTP delivery to %s failed: %s", to_email, exc)
        raise EmailDeliveryError(
            "Could not send the verification email through SMTP. Check the SMTP "
            "settings (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, "
            "SMTP_FROM_EMAIL, SMTP_TLS/SMTP_SSL) or use BREVO_API_KEY instead."
        ) from exc
