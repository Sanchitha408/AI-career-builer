from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import config
from ..auth import (
    create_access_token,
    create_otp,
    get_current_user,
    hash_password,
    is_admin_email,
    verify_otp,
    verify_password,
)
from ..database import get_db
from ..models import User
from ..schemas import LoginIn, OTPRequestIn, OnboardingIn, RegisterIn, ResetPasswordIn, VerifyOTPIn
from ..utils import ensure_profile, serialize_profile, serialize_user

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _auth_payload(user: User, db: Session) -> dict:
    profile = ensure_profile(user, db)
    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user": serialize_user(user),
        "profile": serialize_profile(profile),
    }


def _otp_response(otp: dict, message: str, email: str, purpose: str) -> dict:
    payload = {
        "message": message,
        "email": email,
        "purpose": purpose,
        "delivery": otp.get("delivery"),
        "expires_minutes": config.OTP_EXPIRE_MINUTES,
        "resend_after_seconds": otp.get("resend_after_seconds", config.OTP_RESEND_COOLDOWN_SECONDS),
    }
    # Never expose verification codes outside explicit local demo mode.
    if config.DEMO_MODE and otp.get("dev_code"):
        payload["dev_code"] = otp["dev_code"]
        payload["warning"] = otp.get("warning")
    return payload


@router.post("/register")
def register(payload: RegisterIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if user and user.is_verified:
        raise HTTPException(status_code=409, detail="An account with this email already exists. Sign in instead.")
    if user:
        user.password_hash = hash_password(payload.password)
        if payload.full_name:
            user.full_name = payload.full_name
    else:
        user = User(
            email=payload.email,
            password_hash=hash_password(payload.password),
            full_name=payload.full_name,
            is_admin=is_admin_email(payload.email),
        )
        db.add(user)
    db.commit()
    db.refresh(user)
    ensure_profile(user, db)
    otp = create_otp(db, user.email, "signup")
    return _otp_response(
        otp,
        "Account created. Verify your email to continue.",
        user.email,
        "signup",
    )


@router.post("/request-otp")
def request_otp(payload: OTPRequestIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()

    if payload.purpose == "signup":
        if user is None:
            raise HTTPException(status_code=404, detail="No account found for this email. Create an account first.")
        if user.is_verified:
            raise HTTPException(status_code=400, detail="This email is already verified. Please sign in.")
        if payload.full_name:
            user.full_name = payload.full_name.strip()
            db.commit()
    elif payload.purpose == "verify":
        if user is None:
            raise HTTPException(status_code=404, detail="No account found for this email.")
        if user.is_verified:
            return {
                "message": "This email is already verified.",
                "email": user.email,
                "already_verified": True,
                "delivery": "none",
            }
    else:  # reset — avoid revealing whether the account exists
        if user is None:
            return {
                "message": "If an account exists for this email, a verification code has been sent.",
                "email": payload.email,
                "delivery": "none",
            }

    otp = create_otp(db, payload.email, payload.purpose)
    return _otp_response(otp, "Verification code sent.", payload.email, payload.purpose)


@router.post("/resend-otp")
def resend_otp(payload: OTPRequestIn, db: Session = Depends(get_db)):
    return request_otp(payload, db)


@router.post("/verify-otp")
def verify_email(payload: VerifyOTPIn, db: Session = Depends(get_db)):
    if payload.purpose == "reset":
        raise HTTPException(
            status_code=400,
            detail="Use the reset password form with the code to set a new password.",
        )
    verify_otp(db, payload.email, payload.code, payload.purpose)
    user = db.query(User).filter(User.email == payload.email).first()
    if user is None:
        raise HTTPException(status_code=404, detail="Account not found.")
    user.is_verified = True
    if is_admin_email(user.email):
        user.is_admin = True
    db.commit()
    db.refresh(user)
    return {**_auth_payload(user, db), "message": "Email verified successfully."}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if user is None:
        raise HTTPException(status_code=400, detail="Invalid code or email.")
    verify_otp(db, payload.email, payload.code, "reset")
    user.password_hash = hash_password(payload.new_password)
    user.is_verified = True
    db.commit()
    return {"message": "Password updated. You can sign in now."}


@router.post("/login")
def login(payload: LoginIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password.")
    if not user.is_verified:
        raise HTTPException(
            status_code=403,
            detail="Email not verified. Enter the verification code sent to your email.",
        )
    return _auth_payload(user, db)


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = ensure_profile(user, db)
    return {"user": serialize_user(user), "profile": serialize_profile(profile)}


@router.post("/onboarding")
def onboarding(
    payload: OnboardingIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user.full_name = payload.full_name.strip()
    if payload.starting_role:
        user.starting_role = payload.starting_role.strip()
    if payload.target_role:
        user.target_role = payload.target_role.strip()
    user.onboarding_complete = True
    profile = ensure_profile(user, db)
    if payload.interests:
        profile.interests = payload.interests[:12]
    db.commit()
    db.refresh(user)
    return {"user": serialize_user(user), "profile": serialize_profile(profile)}


@router.post("/logout")
def logout(_user: User = Depends(get_current_user)):
    return {"message": "Signed out. Remove the token on the client."}
