"""Auth primitives: PBKDF2 password hashing, JWT access tokens, OTP lifecycle."""
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from . import config
from .database import get_db
from .emailer import send_otp_email
from .models import OTPCode, User, utcnow

ALGORITHM = "HS256"
PBKDF2_ITERATIONS = 260_000
bearer = HTTPBearer(auto_error=False)


# --------------------------------------------------------------------------
# Passwords
# --------------------------------------------------------------------------
def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), PBKDF2_ITERATIONS
    )
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, iterations, salt, expected = stored.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        digest = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), salt.encode("utf-8"), int(iterations)
        )
        return hmac.compare_digest(digest.hex(), expected)
    except (ValueError, TypeError):
        return False


# --------------------------------------------------------------------------
# JWT
# --------------------------------------------------------------------------
def create_access_token(user_id: int, minutes: int | None = None) -> str:
    now = datetime.utcnow()
    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": now + timedelta(minutes=minutes or config.ACCESS_TOKEN_EXPIRE_MINUTES),
        "typ": "access",
    }
    return jwt.encode(payload, config.SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: str) -> dict:
    return jwt.decode(token, config.SECRET_KEY, algorithms=[ALGORITHM])


# --------------------------------------------------------------------------
# Dependencies
# --------------------------------------------------------------------------
def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        payload = decode_token(credentials.credentials)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid session token.")
    if payload.get("typ") != "access":
        raise HTTPException(status_code=401, detail="Invalid session token.")
    user = db.get(User, int(payload.get("sub", 0)))
    if user is None:
        raise HTTPException(status_code=401, detail="Account no longer exists.")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Admin access required.")
    return user


# --------------------------------------------------------------------------
# OTP lifecycle
# --------------------------------------------------------------------------
def _recent_otp_count(db: Session, email: str, purpose: str) -> int:
    cutoff = utcnow() - timedelta(minutes=10)
    return (
        db.query(OTPCode)
        .filter(
            OTPCode.email == email,
            OTPCode.purpose == purpose,
            OTPCode.created_at >= cutoff,
        )
        .count()
    )


def create_otp(db: Session, email: str, purpose: str) -> dict:
    email = email.strip().lower()
    if _recent_otp_count(db, email, purpose) >= 5:
        raise HTTPException(
            status_code=429,
            detail="Too many verification codes requested. Please wait a few minutes.",
        )
    db.query(OTPCode).filter(
        OTPCode.email == email,
        OTPCode.purpose == purpose,
        OTPCode.consumed.is_(False),
    ).update({"consumed": True})
    code = f"{secrets.randbelow(1_000_000):06d}"
    db.add(
        OTPCode(
            email=email,
            code=code,
            purpose=purpose,
            expires_at=utcnow() + timedelta(minutes=config.OTP_EXPIRE_MINUTES),
        )
    )
    db.commit()
    delivery = send_otp_email(email, code, purpose)
    return {"email": email, **delivery}


def verify_otp(db: Session, email: str, code: str, purpose: str) -> None:
    email = email.strip().lower()
    otp = (
        db.query(OTPCode)
        .filter(
            OTPCode.email == email,
            OTPCode.purpose == purpose,
            OTPCode.consumed.is_(False),
        )
        .order_by(OTPCode.id.desc())
        .first()
    )
    if otp is None:
        raise HTTPException(status_code=400, detail="Request a verification code first.")
    if otp.expires_at < utcnow():
        otp.consumed = True
        db.commit()
        raise HTTPException(status_code=400, detail="This code has expired. Request a new one.")
    if otp.attempts >= 5:
        otp.consumed = True
        db.commit()
        raise HTTPException(status_code=429, detail="Too many failed attempts. Request a new code.")
    if not hmac.compare_digest(otp.code, (code or "").strip()):
        otp.attempts += 1
        db.commit()
        raise HTTPException(status_code=400, detail="Incorrect verification code.")
    otp.consumed = True
    db.commit()


def is_admin_email(email: str) -> bool:
    return email.strip().lower() in config.ADMIN_EMAILS
