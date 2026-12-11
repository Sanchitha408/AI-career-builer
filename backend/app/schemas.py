import re
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PASSWORD_MIN = 8


def _clean_email(value: str) -> str:
    value = (value or "").strip().lower()
    if not EMAIL_RE.match(value):
        raise ValueError("Enter a valid email address.")
    return value


class RegisterIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    email: str
    password: str
    full_name: str = Field(default="", max_length=120)

    @field_validator("email")
    @classmethod
    def email_valid(cls, value: str) -> str:
        return _clean_email(value)

    @field_validator("password")
    @classmethod
    def password_valid(cls, value: str) -> str:
        if len(value) < PASSWORD_MIN:
            raise ValueError(f"Password must be at least {PASSWORD_MIN} characters.")
        return value

    @field_validator("full_name")
    @classmethod
    def name_clean(cls, value: str) -> str:
        return value.strip()


class LoginIn(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def email_valid(cls, value: str) -> str:
        return _clean_email(value)


class OTPRequestIn(BaseModel):
    email: str
    purpose: Literal["signup", "verify", "reset"] = "signup"
    full_name: str = ""

    @field_validator("email")
    @classmethod
    def email_valid(cls, value: str) -> str:
        return _clean_email(value)


class VerifyOTPIn(BaseModel):
    email: str
    code: str = Field(min_length=4, max_length=10)
    purpose: Literal["signup", "verify", "reset"] = "signup"

    @field_validator("email")
    @classmethod
    def email_valid(cls, value: str) -> str:
        return _clean_email(value)


class ResetPasswordIn(BaseModel):
    email: str
    code: str = Field(min_length=4, max_length=10)
    new_password: str

    @field_validator("email")
    @classmethod
    def email_valid(cls, value: str) -> str:
        return _clean_email(value)

    @field_validator("new_password")
    @classmethod
    def password_valid(cls, value: str) -> str:
        if len(value) < PASSWORD_MIN:
            raise ValueError(f"Password must be at least {PASSWORD_MIN} characters.")
        return value


class OnboardingIn(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    starting_role: str = Field(default="", max_length=120)
    target_role: str = Field(default="", max_length=120)
    interests: list[str] = Field(default_factory=list)

    @field_validator("full_name")
    @classmethod
    def name_clean(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Full name is required.")
        return value


class SkillIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    level: int = Field(default=1, ge=0, le=3)


class ProfileUpdateIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    full_name: Optional[str] = Field(default=None, max_length=120)
    education: Optional[list[dict[str, Any]]] = None
    interests: Optional[list[str]] = None
    skills: Optional[list[SkillIn]] = None
    projects: Optional[list[dict[str, Any]]] = None
    links: Optional[dict[str, str]] = None
    resume_text: Optional[str] = Field(default=None, max_length=60_000)
    weekly_hours: Optional[int] = Field(default=None, ge=1, le=60)
    target_role: Optional[str] = Field(default=None, max_length=120)


class AssessmentIn(BaseModel):
    interests: list[str] = Field(default_factory=list)
    subjects: list[str] = Field(default_factory=list)
    skills: list[str] = Field(default_factory=list)
    work_preferences: list[str] = Field(default_factory=list)
    goals: list[str] = Field(default_factory=list)


class SimulatorIn(BaseModel):
    target_role: str = Field(min_length=1)
    weekly_hours: int = Field(default=8, ge=1, le=60)
    current_skills: Optional[list[SkillIn]] = None


class ProgressIn(BaseModel):
    role: str = Field(min_length=1)
    item_key: str = Field(min_length=1)
    completed: bool


class SaveResourceIn(BaseModel):
    status: Literal["Not Started", "In Progress", "Completed"] = "Not Started"
    notes: str = Field(default="", max_length=5_000)


class CopilotIn(BaseModel):
    message: str = Field(min_length=1, max_length=4_000)


class MentorIn(BaseModel):
    message: str = Field(default="", max_length=4_000)
    career: str = Field(default="", max_length=80)
    level: str = Field(default="beginner", max_length=20)
    project: str = Field(default="", max_length=120)


class ApplicationIn(BaseModel):
    internship_id: str
    status: Literal["Saved", "Applied", "Interview", "Rejected", "Selected"] = "Saved"
    notes: str = Field(default="", max_length=5_000)
    reminder_at: Optional[str] = Field(default=None, max_length=10)


class ApplicationUpdateIn(BaseModel):
    status: Optional[Literal["Saved", "Applied", "Interview", "Rejected", "Selected"]] = None
    notes: Optional[str] = Field(default=None, max_length=5_000)
    reminder_at: Optional[str] = Field(default=None, max_length=10)


class InterviewStartIn(BaseModel):
    role: str = Field(min_length=1, max_length=120)
    difficulty: Literal["easy", "medium", "hard"] = "medium"


class InterviewAnswer(BaseModel):
    question_id: str
    answer: str = Field(default="", max_length=10_000)


class InterviewSubmitIn(BaseModel):
    answers: list[InterviewAnswer] = Field(default_factory=list)


class AdminInternshipUpdate(BaseModel):
    verified: Optional[bool] = None
    status: Optional[Literal["open", "closed"]] = None
    deadline: Optional[str] = Field(default=None, max_length=10)
    url: Optional[str] = Field(default=None, max_length=500)
    last_verified: Optional[str] = Field(default=None, max_length=10)


class ResourceIn(BaseModel):
    id: Optional[str] = Field(default=None, max_length=80)
    title: str = Field(min_length=1, max_length=200)
    url: str = Field(min_length=1, max_length=500)
    type: str = Field(min_length=1, max_length=40)
    difficulty: str = Field(default="beginner", max_length=20)
    domain: str = Field(default="", max_length=60)
    skills: list[str] = Field(default_factory=list)
    free: bool = True
    provider: str = Field(default="", max_length=120)
    description: str = Field(default="", max_length=2_000)
    verified: bool = True


class SyncIn(BaseModel):
    source: str = Field(default="all", max_length=120)
