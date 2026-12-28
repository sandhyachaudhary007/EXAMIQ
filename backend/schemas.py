from datetime import datetime
from pydantic import BaseModel, Field


# -------------------------
# SUBJECT SCHEMAS
# -------------------------

class SubjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=500)
    university: str = Field(default="", max_length=150)
    course: str = Field(default="", max_length=100)
    branch: str = Field(default="", max_length=100)
    semester: str = Field(default="", max_length=50)


class SubjectResponse(SubjectCreate):
    id: int

    model_config = {"from_attributes": True}


# -------------------------
# TOPIC SCHEMAS
# -------------------------

class TopicCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class TopicUpdate(BaseModel):
    completed: bool | None = None
    progress_status: str | None = Field(default=None, max_length=30)


class TopicResponse(BaseModel):
    id: int
    title: str
    completed: bool
    progress_status: str
    unit_id: int

    model_config = {"from_attributes": True}


# -------------------------
# UNIT SCHEMAS
# -------------------------

class UnitCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class UnitResponse(BaseModel):
    id: int
    title: str
    subject_id: int

    model_config = {"from_attributes": True}


# -------------------------
# COMPLETE SYLLABUS
# -------------------------

class UnitWithTopics(UnitResponse):
    topics: list[TopicResponse]


class SubjectSyllabus(SubjectResponse):
    units: list[UnitWithTopics]


# -------------------------
# PYQ BANK SCHEMAS
# -------------------------

class QuestionCreate(BaseModel):
    question_text: str = Field(min_length=1, max_length=2000)
    exam_year: int = Field(ge=2000, le=2100)
    marks: int = Field(ge=1, le=100)
    question_type: str = Field(default="Short answer", max_length=50)
    source_paper: str = Field(default="", max_length=255)


class QuestionUpdate(BaseModel):
    solved: bool | None = None
    question_text: str | None = Field(default=None, min_length=1, max_length=2000)
    exam_year: int | None = Field(default=None, ge=2000, le=2100)
    marks: int | None = Field(default=None, ge=1, le=100)
    question_type: str | None = Field(default=None, max_length=50)


class QuestionResponse(QuestionCreate):
    id: int
    topic_id: int
    solved: bool

    model_config = {"from_attributes": True}


# -------------------------
# PAPER VAULT & CLASS POOL
# -------------------------

class UploadedPaperResponse(BaseModel):
    id: int
    filename: str
    university: str
    course: str
    branch: str
    semester: str
    subject_name: str
    subject_id: int | None
    exam_year: int
    page_count: int
    question_count: int
    is_shared_in_pool: bool
    shared_by: str
    created_at: datetime

    model_config = {"from_attributes": True}


class AskPapersRequest(BaseModel):
    query: str = Field(min_length=2, max_length=500)
    subject_id: int | None = None


class AnswerCoachRequest(BaseModel):
    question_text: str = Field(min_length=3, max_length=2000)
    marks: int = Field(default=5, ge=1, le=100)
    question_type: str = Field(default="Short answer", max_length=50)


class MockPaperRequest(BaseModel):
    subject_id: int
    university: str = Field(default="University Pattern", max_length=150)
    total_marks: int = Field(default=70, ge=10, le=100)


class MockAnswerItem(BaseModel):
    id: int
    question_text: str
    marks: int = Field(ge=1, le=100)
    topic_name: str = Field(default="General")
    student_answer: str = Field(default="")


class GradeMockPaperRequest(BaseModel):
    items: list[MockAnswerItem]
