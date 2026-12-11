from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .database import Base


def utcnow() -> datetime:
    """Naive UTC timestamp (portable between SQLite and PostgreSQL)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(120), default="", nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    is_admin = Column(Boolean, default=False, nullable=False)
    starting_role = Column(String(120), default="", nullable=False)
    target_role = Column(String(120), default="", nullable=False)
    onboarding_complete = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    profile = relationship(
        "Profile", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )


class OTPCode(Base):
    __tablename__ = "otp_codes"

    id = Column(Integer, primary_key=True)
    email = Column(String(255), index=True, nullable=False)
    code = Column(String(10), nullable=False)
    purpose = Column(String(20), nullable=False)
    consumed = Column(Boolean, default=False, nullable=False)
    attempts = Column(Integer, default=0, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class Profile(Base):
    __tablename__ = "profiles"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    education = Column(JSON, default=list, nullable=False)
    interests = Column(JSON, default=list, nullable=False)
    skills = Column(JSON, default=list, nullable=False)
    projects = Column(JSON, default=list, nullable=False)
    links = Column(JSON, default=dict, nullable=False)
    resume_text = Column(Text, default="", nullable=False)
    weekly_hours = Column(Integer, default=8, nullable=False)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="profile")


class LearningResource(Base):
    __tablename__ = "learning_resources"

    id = Column(String(80), primary_key=True)
    title = Column(String(200), nullable=False)
    url = Column(String(500), nullable=False)
    type = Column(String(40), nullable=False)
    difficulty = Column(String(20), nullable=False)
    domain = Column(String(60), nullable=False)
    skills = Column(JSON, default=list, nullable=False)
    free = Column(Boolean, default=True, nullable=False)
    provider = Column(String(120), default="", nullable=False)
    description = Column(Text, default="", nullable=False)
    last_verified = Column(String(10), default="", nullable=False)
    verified = Column(Boolean, default=False, nullable=False)
    demo = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class SavedResource(Base):
    __tablename__ = "saved_resources"
    __table_args__ = (UniqueConstraint("user_id", "resource_id", name="uq_saved_user_resource"),)

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    resource_id = Column(String(80), ForeignKey("learning_resources.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(20), default="Not Started", nullable=False)
    notes = Column(Text, default="", nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)


class Internship(Base):
    __tablename__ = "internships"

    id = Column(String(80), primary_key=True)
    title = Column(String(200), nullable=False)
    company = Column(String(160), nullable=False)
    location = Column(String(160), default="", nullable=False)
    remote = Column(Boolean, default=False, nullable=False)
    url = Column(String(500), default="", nullable=False)
    source = Column(String(120), default="", nullable=False)
    source_url = Column(String(500), default="", nullable=False)
    description = Column(Text, default="", nullable=False)
    skills = Column(JSON, default=list, nullable=False)
    domain = Column(String(60), default="", nullable=False)
    posted_at = Column(String(10), default="", nullable=False)
    deadline = Column(String(10), nullable=True)
    last_verified = Column(String(10), default="", nullable=False)
    verified = Column(Boolean, default=False, nullable=False)
    demo = Column(Boolean, default=True, nullable=False)
    status = Column(String(20), default="open", nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (UniqueConstraint("user_id", "internship_id", name="uq_app_user_internship"),)

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    internship_id = Column(String(80), ForeignKey("internships.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(20), default="Saved", nullable=False)
    notes = Column(Text, default="", nullable=False)
    reminder_at = Column(String(10), nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)


class AssessmentResult(Base):
    __tablename__ = "assessment_results"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    answers = Column(JSON, default=dict, nullable=False)
    results = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class RoadmapProgress(Base):
    __tablename__ = "roadmap_progress"
    __table_args__ = (
        UniqueConstraint("user_id", "roadmap_key", "item_key", name="uq_roadmap_progress"),
    )

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    roadmap_key = Column(String(80), nullable=False)
    item_key = Column(String(160), nullable=False)
    completed = Column(Boolean, default=False, nullable=False)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    mode = Column(String(20), default="copilot", nullable=False)
    role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    demo = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class ResumeAnalysis(Base):
    __tablename__ = "resume_analyses"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    filename = Column(String(255), default="", nullable=False)
    target_role = Column(String(120), default="", nullable=False)
    analysis = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(120), nullable=False)
    difficulty = Column(String(20), nullable=False)
    questions = Column(JSON, default=list, nullable=False)
    answers = Column(JSON, default=list, nullable=False)
    feedback = Column(JSON, default=dict, nullable=False)
    score = Column(Integer, default=0, nullable=False)
    status = Column(String(20), default="in_progress", nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class SyncLog(Base):
    __tablename__ = "sync_logs"

    id = Column(Integer, primary_key=True)
    source = Column(String(120), default="", nullable=False)
    status = Column(String(20), default="info", nullable=False)
    message = Column(Text, default="", nullable=False)
    items = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)
