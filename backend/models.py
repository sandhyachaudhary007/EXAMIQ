from datetime import datetime, timezone
from sqlalchemy import (
    Integer,
    String,
    Boolean,
    ForeignKey,
    Text,
    DateTime
)

from sqlalchemy.orm import (
    Mapped,
    mapped_column,
    relationship
)

from database import Base


class Subject(Base):
    __tablename__ = "subjects"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    name: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )

    description: Mapped[str] = mapped_column(
        String(500),
        default=""
    )

    university: Mapped[str] = mapped_column(
        String(150),
        default="",
        nullable=False
    )

    course: Mapped[str] = mapped_column(
        String(100),
        default="",
        nullable=False
    )

    branch: Mapped[str] = mapped_column(
        String(100),
        default="",
        nullable=False
    )

    semester: Mapped[str] = mapped_column(
        String(50),
        default="",
        nullable=False
    )

    units: Mapped[list["Unit"]] = relationship(
        back_populates="subject",
        cascade="all, delete-orphan"
    )


class Unit(Base):
    __tablename__ = "units"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False
    )

    subject_id: Mapped[int] = mapped_column(
        ForeignKey("subjects.id"),
        nullable=False
    )

    subject: Mapped["Subject"] = relationship(
        back_populates="units"
    )

    topics: Mapped[list["Topic"]] = relationship(
        back_populates="unit",
        cascade="all, delete-orphan"
    )


class Topic(Base):
    __tablename__ = "topics"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False
    )

    completed: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False
    )

    progress_status: Mapped[str] = mapped_column(
        String(30),
        default="Not Started",
        nullable=False
    )

    unit_id: Mapped[int] = mapped_column(
        ForeignKey("units.id"),
        nullable=False
    )

    unit: Mapped["Unit"] = relationship(
        back_populates="topics"
    )

    questions: Mapped[list["Question"]] = relationship(
        back_populates="topic",
        cascade="all, delete-orphan"
    )


class Question(Base):
    __tablename__ = "questions"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    question_text: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    exam_year: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    marks: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    question_type: Mapped[str] = mapped_column(
        String(50),
        default="Short answer",
        nullable=False
    )

    solved: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False
    )

    source_paper: Mapped[str] = mapped_column(
        String(255),
        default="",
        nullable=False
    )

    topic_id: Mapped[int] = mapped_column(
        ForeignKey("topics.id"),
        nullable=False
    )

    topic: Mapped["Topic"] = relationship(
        back_populates="questions"
    )


class UploadedPaper(Base):
    __tablename__ = "uploaded_papers"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    filename: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    university: Mapped[str] = mapped_column(
        String(150),
        default="",
        nullable=False
    )

    course: Mapped[str] = mapped_column(
        String(100),
        default="",
        nullable=False
    )

    branch: Mapped[str] = mapped_column(
        String(100),
        default="",
        nullable=False
    )

    semester: Mapped[str] = mapped_column(
        String(50),
        default="",
        nullable=False
    )

    subject_name: Mapped[str] = mapped_column(
        String(120),
        default="",
        nullable=False
    )

    subject_id: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True
    )

    exam_year: Mapped[int] = mapped_column(
        Integer,
        default=2025,
        nullable=False
    )

    page_count: Mapped[int] = mapped_column(
        Integer,
        default=1,
        nullable=False
    )

    question_count: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False
    )

    extracted_text: Mapped[str] = mapped_column(
        Text,
        default="",
        nullable=False
    )

    is_shared_in_pool: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False
    )

    shared_by: Mapped[str] = mapped_column(
        String(80),
        default="Anonymous Student",
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )
