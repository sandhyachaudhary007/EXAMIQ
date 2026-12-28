import os
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

import models
import schemas
import analytics
import pdf_analyzer

from database import Base, engine, get_db


def ensure_sqlite_columns() -> None:
    """Safely add new columns to existing SQLite tables if upgrading in place."""
    migrations = [
        ("subjects", "university", "VARCHAR(150) DEFAULT '' NOT NULL"),
        ("subjects", "course", "VARCHAR(100) DEFAULT '' NOT NULL"),
        ("subjects", "branch", "VARCHAR(100) DEFAULT '' NOT NULL"),
        ("subjects", "semester", "VARCHAR(50) DEFAULT '' NOT NULL"),
        ("topics", "progress_status", "VARCHAR(30) DEFAULT 'Not Started' NOT NULL"),
        ("questions", "source_paper", "VARCHAR(255) DEFAULT '' NOT NULL"),
    ]
    with engine.begin() as conn:
        for table, column, col_def in migrations:
            existing = {
                row[1]
                for row in conn.execute(text(f"PRAGMA table_info({table})")).fetchall()
            }
            if existing and column not in existing:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {col_def}"))


Base.metadata.create_all(bind=engine)

if engine.dialect.name == "sqlite":
    ensure_sqlite_columns()

app = FastAPI(
    title="ExamIQ API",
    description="PYQ Analyzer & Exam Planner — Upload question papers. Discover patterns. Study smarter.",
    version="1.0.0"
)


_extra_origins = [
    o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        *_extra_origins,
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# =========================
# HOME AND HEALTH
# =========================

@app.get("/")
def home():
    return {
        "message": "Welcome to ExamIQ API"
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy"
    }


# =========================
# SUBJECT APIs
# =========================

@app.post(
    "/api/subjects",
    response_model=schemas.SubjectResponse,
    status_code=201
)
def create_subject(
    subject: schemas.SubjectCreate,
    db: Session = Depends(get_db)
):
    if not subject.name.strip():
        raise HTTPException(
            status_code=400,
            detail="Subject name cannot be empty"
        )

    new_subject = models.Subject(
        name=subject.name.strip(),
        description=subject.description,
        university=subject.university.strip(),
        course=subject.course.strip(),
        branch=subject.branch.strip(),
        semester=subject.semester.strip(),
    )

    db.add(new_subject)
    db.commit()
    db.refresh(new_subject)

    return new_subject


@app.get(
    "/api/subjects",
    response_model=list[schemas.SubjectResponse]
)
def get_subjects(
    db: Session = Depends(get_db)
):
    return (
        db.query(models.Subject)
        .order_by(models.Subject.id.desc())
        .all()
    )


@app.delete("/api/subjects/{subject_id}")
def delete_subject(
    subject_id: int,
    db: Session = Depends(get_db)
):
    subject = db.query(models.Subject).filter(
        models.Subject.id == subject_id
    ).first()

    if subject is None:
        raise HTTPException(
            status_code=404,
            detail="Subject not found"
        )

    db.delete(subject)
    db.commit()

    return {
        "message": "Subject deleted successfully"
    }


# =========================
# SYLLABUS API
# =========================

@app.get(
    "/api/subjects/{subject_id}/syllabus",
    response_model=schemas.SubjectSyllabus
)
def get_syllabus(
    subject_id: int,
    db: Session = Depends(get_db)
):
    subject = db.query(models.Subject).filter(
        models.Subject.id == subject_id
    ).first()

    if subject is None:
        raise HTTPException(
            status_code=404,
            detail="Subject not found"
        )

    return subject


# =========================
# UNIT APIs
# =========================

@app.post(
    "/api/subjects/{subject_id}/units",
    response_model=schemas.UnitResponse,
    status_code=201
)
def create_unit(
    subject_id: int,
    unit: schemas.UnitCreate,
    db: Session = Depends(get_db)
):
    subject = db.query(models.Subject).filter(
        models.Subject.id == subject_id
    ).first()

    if subject is None:
        raise HTTPException(
            status_code=404,
            detail="Subject not found"
        )

    if not unit.title.strip():
        raise HTTPException(
            status_code=400,
            detail="Unit title cannot be empty"
        )

    new_unit = models.Unit(
        title=unit.title.strip(),
        subject_id=subject_id
    )

    db.add(new_unit)
    db.commit()
    db.refresh(new_unit)

    return new_unit


@app.delete("/api/units/{unit_id}")
def delete_unit(
    unit_id: int,
    db: Session = Depends(get_db)
):
    unit = db.query(models.Unit).filter(
        models.Unit.id == unit_id
    ).first()

    if unit is None:
        raise HTTPException(
            status_code=404,
            detail="Unit not found"
        )

    db.delete(unit)
    db.commit()

    return {
        "message": "Unit deleted successfully"
    }


# =========================
# TOPIC APIs
# =========================

@app.post(
    "/api/units/{unit_id}/topics",
    response_model=schemas.TopicResponse,
    status_code=201
)
def create_topic(
    unit_id: int,
    topic: schemas.TopicCreate,
    db: Session = Depends(get_db)
):
    unit = db.query(models.Unit).filter(
        models.Unit.id == unit_id
    ).first()

    if unit is None:
        raise HTTPException(
            status_code=404,
            detail="Unit not found"
        )

    if not topic.title.strip():
        raise HTTPException(
            status_code=400,
            detail="Topic title cannot be empty"
        )

    new_topic = models.Topic(
        title=topic.title.strip(),
        completed=False,
        progress_status="Not Started",
        unit_id=unit_id
    )

    db.add(new_topic)
    db.commit()
    db.refresh(new_topic)

    return new_topic


@app.patch(
    "/api/topics/{topic_id}",
    response_model=schemas.TopicResponse
)
def update_topic(
    topic_id: int,
    update: schemas.TopicUpdate,
    db: Session = Depends(get_db)
):
    topic = db.query(models.Topic).filter(
        models.Topic.id == topic_id
    ).first()

    if topic is None:
        raise HTTPException(
            status_code=404,
            detail="Topic not found"
        )

    if update.progress_status is not None:
        topic.progress_status = update.progress_status
        topic.completed = update.progress_status in ("Revised", "Confident")
    elif update.completed is not None:
        topic.completed = update.completed
        topic.progress_status = "Confident" if update.completed else "Not Started"

    db.commit()
    db.refresh(topic)

    return topic


@app.delete("/api/topics/{topic_id}")
def delete_topic(
    topic_id: int,
    db: Session = Depends(get_db)
):
    topic = db.query(models.Topic).filter(
        models.Topic.id == topic_id
    ).first()

    if topic is None:
        raise HTTPException(
            status_code=404,
            detail="Topic not found"
        )

    db.delete(topic)
    db.commit()

    return {
        "message": "Topic deleted successfully"
    }


# =========================
# PYQ BANK APIs
# =========================

# ADD QUESTION

@app.post(
    "/api/topics/{topic_id}/questions",
    response_model=schemas.QuestionResponse,
    status_code=201
)
def create_question(
    topic_id: int,
    question: schemas.QuestionCreate,
    db: Session = Depends(get_db)
):
    topic = db.query(models.Topic).filter(
        models.Topic.id == topic_id
    ).first()

    if topic is None:
        raise HTTPException(
            status_code=404,
            detail="Topic not found"
        )

    if not question.question_text.strip():
        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty"
        )

    cleaned_text = question.question_text.strip()
    existing = (
        db.query(models.Question)
        .filter(
            models.Question.topic_id == topic_id,
            models.Question.question_text == cleaned_text
        )
        .first()
    )
    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="Duplicate question already exists in this topic"
        )

    new_question = models.Question(
        question_text=cleaned_text,
        exam_year=question.exam_year,
        marks=question.marks,
        question_type=question.question_type,
        topic_id=topic_id
    )

    db.add(new_question)
    db.commit()
    db.refresh(new_question)

    return new_question


# GET QUESTIONS BY TOPIC

@app.get(
    "/api/topics/{topic_id}/questions",
    response_model=list[schemas.QuestionResponse]
)
def get_topic_questions(
    topic_id: int,
    db: Session = Depends(get_db)
):
    topic = db.query(models.Topic).filter(
        models.Topic.id == topic_id
    ).first()

    if topic is None:
        raise HTTPException(
            status_code=404,
            detail="Topic not found"
        )

    return (
        db.query(models.Question)
        .filter(models.Question.topic_id == topic_id)
        .order_by(models.Question.exam_year.desc())
        .all()
    )


# GET QUESTIONS BY SUBJECT
# WITH OPTIONAL FILTERS

@app.get(
    "/api/subjects/{subject_id}/questions",
    response_model=list[schemas.QuestionResponse]
)
def get_subject_questions(
    subject_id: int,
    year: int | None = None,
    marks: int | None = None,
    db: Session = Depends(get_db)
):
    subject = db.query(models.Subject).filter(
        models.Subject.id == subject_id
    ).first()

    if subject is None:
        raise HTTPException(
            status_code=404,
            detail="Subject not found"
        )

    query = (
        db.query(models.Question)
        .join(models.Topic)
        .join(models.Unit)
        .filter(models.Unit.subject_id == subject_id)
    )

    if year is not None:
        query = query.filter(
            models.Question.exam_year == year
        )

    if marks is not None:
        query = query.filter(
            models.Question.marks == marks
        )

    return query.order_by(
        models.Question.exam_year.desc(),
        models.Question.id.desc()
    ).all()


# DELETE QUESTION

@app.delete("/api/questions/{question_id}")
def delete_question(
    question_id: int,
    db: Session = Depends(get_db)
):
    question = db.query(models.Question).filter(
        models.Question.id == question_id
    ).first()

    if question is None:
        raise HTTPException(
            status_code=404,
            detail="Question not found"
        )

    db.delete(question)
    db.commit()

    return {
        "message": "Question deleted successfully"
    }

@app.get("/api/subjects/{subject_id}/analytics")
def subject_analytics(
    subject_id: int,
    db: Session = Depends(get_db)
):

    subject = (
        db.query(models.Subject)
        .filter(models.Subject.id == subject_id)
        .first()
    )

    if not subject:
        raise HTTPException(
            status_code=404,
            detail="Subject not found"
        )

    return analytics.get_subject_analytics(
        db,
        subject_id
    )

@app.get("/api/subjects/{subject_id}/trends")
def subject_trends(
    subject_id: int,
    db: Session = Depends(get_db)
):

    subject = (
        db.query(models.Subject)
        .filter(models.Subject.id == subject_id)
        .first()
    )

    if not subject:
        raise HTTPException(
            status_code=404,
            detail="Subject not found"
        )

    return analytics.get_yearly_trends(
        db,
        subject_id
    )

@app.patch(
    "/api/questions/{question_id}",
    response_model=schemas.QuestionResponse
)
def update_question(
    question_id: int,
    question_data: schemas.QuestionUpdate,
    db: Session = Depends(get_db)
):
    question = db.query(models.Question).filter(
        models.Question.id == question_id
    ).first()

    if not question:
        raise HTTPException(
            status_code=404,
            detail="Question not found"
        )

    if question_data.solved is not None:
        question.solved = question_data.solved
    if question_data.question_text is not None:
        question.question_text = question_data.question_text.strip()
    if question_data.exam_year is not None:
        question.exam_year = question_data.exam_year
    if question_data.marks is not None:
        question.marks = question_data.marks
    if question_data.question_type is not None:
        question.question_type = question_data.question_type

    db.commit()
    db.refresh(question)

    return question


# =========================
# PDF EXAM ANALYZER API
# =========================

@app.post("/api/analyze-pdf")
async def analyze_pdf(
    file: UploadFile = File(...),
    subject_id: int | None = Form(None),
    db: Session = Depends(get_db)
):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a valid .pdf file."
        )

    pdf_bytes = await file.read()
    if not pdf_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded PDF file is empty."
        )

    if len(pdf_bytes) > 20 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="PDF file is too large (max 20 MB)."
        )

    try:
        return pdf_analyzer.analyze_pdf_for_subject(
            pdf_bytes=pdf_bytes,
            filename=file.filename,
            db=db,
            subject_id=subject_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to analyze PDF: {exc}"
        ) from exc


@app.post("/api/analyze-pdfs")
async def analyze_multiple_pdfs(
    files: list[UploadFile] = File(...),
    subject_id: int | None = Form(None),
    university: str = Form(""),
    course: str = Form(""),
    branch: str = Form(""),
    semester: str = Form(""),
    exam_year: int | None = Form(None),
    db: Session = Depends(get_db)
):
    if not files:
        raise HTTPException(
            status_code=400,
            detail="Please upload at least one .pdf file."
        )

    pdf_payloads: list[tuple[str, bytes]] = []
    for file in files:
        if not file.filename or not file.filename.lower().endswith(".pdf"):
            raise HTTPException(
                status_code=400,
                detail=f"Invalid file '{file.filename}'. Only .pdf files are supported."
            )
        content = await file.read()
        if not content:
            continue
        if len(content) > 20 * 1024 * 1024:
            raise HTTPException(
                status_code=400,
                detail=f"'{file.filename}' exceeds the 20 MB limit."
            )
        pdf_payloads.append((file.filename, content))

    if not pdf_payloads:
        raise HTTPException(
            status_code=400,
            detail="Uploaded PDF files are empty."
        )

    try:
        analysis = pdf_analyzer.analyze_pdfs_for_subject(
            pdf_files=pdf_payloads,
            db=db,
            subject_id=subject_id,
        )
        subject_obj = (
            db.query(models.Subject).filter(models.Subject.id == subject_id).first()
            if subject_id is not None
            else None
        )
        combined_text = analysis.pop("combined_text", "")
        for fname, _bytes in pdf_payloads:
            paper = models.UploadedPaper(
                filename=fname,
                university=university or (subject_obj.university if subject_obj else ""),
                course=course or (subject_obj.course if subject_obj else ""),
                branch=branch or (subject_obj.branch if subject_obj else ""),
                semester=semester or (subject_obj.semester if subject_obj else ""),
                subject_name=subject_obj.name if subject_obj else "General",
                subject_id=subject_id,
                exam_year=exam_year or analysis["detected_year"],
                page_count=analysis["page_count"],
                question_count=analysis["total_questions"],
                extracted_text=combined_text[:30000],
                is_shared_in_pool=False,
                shared_by="Student",
            )
            db.add(paper)
        db.commit()
        return analysis
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to analyze PDFs: {exc}"
        ) from exc


# =========================
# SAVED PAPERS VAULT
# =========================

@app.get("/api/papers", response_model=list[schemas.UploadedPaperResponse])
def list_papers(
    university: str | None = None,
    course: str | None = None,
    branch: str | None = None,
    semester: str | None = None,
    subject_id: int | None = None,
    year: int | None = None,
    db: Session = Depends(get_db)
):
    query = db.query(models.UploadedPaper)
    if university:
        query = query.filter(models.UploadedPaper.university.ilike(f"%{university}%"))
    if course:
        query = query.filter(models.UploadedPaper.course.ilike(f"%{course}%"))
    if branch:
        query = query.filter(models.UploadedPaper.branch.ilike(f"%{branch}%"))
    if semester:
        query = query.filter(models.UploadedPaper.semester.ilike(f"%{semester}%"))
    if subject_id is not None:
        query = query.filter(models.UploadedPaper.subject_id == subject_id)
    if year is not None:
        query = query.filter(models.UploadedPaper.exam_year == year)
    return query.order_by(models.UploadedPaper.id.desc()).all()


@app.delete("/api/papers/{paper_id}")
def delete_paper(paper_id: int, db: Session = Depends(get_db)):
    paper = db.query(models.UploadedPaper).filter(models.UploadedPaper.id == paper_id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
    db.delete(paper)
    db.commit()
    return {"message": "Paper deleted from Saved Papers"}


# =========================
# ASK MY PAPERS, ANSWER COACH & MOCK PAPER GRADER
# =========================

@app.post("/api/ask-papers")
def ask_my_papers(req: schemas.AskPapersRequest, db: Session = Depends(get_db)):
    return pdf_analyzer.answer_from_papers(db, req.query, req.subject_id)


@app.post("/api/answer-coach")
def answer_coach(req: schemas.AnswerCoachRequest):
    return pdf_analyzer.generate_answer_coach(req.question_text, req.marks, req.question_type)


@app.post("/api/mock-paper")
def mock_paper(req: schemas.MockPaperRequest, db: Session = Depends(get_db)):
    try:
        return pdf_analyzer.generate_mock_paper(db, req.subject_id, req.university, req.total_marks)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/grade-mock-paper")
def grade_mock_paper(req: schemas.GradeMockPaperRequest):
    return pdf_analyzer.grade_mock_paper([item.model_dump() for item in req.items])