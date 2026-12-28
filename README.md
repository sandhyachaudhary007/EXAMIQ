# ExamIQ — Intelligent PYQ Analyzer & Exam Preparation Platform

> **Upload question papers. Discover patterns. Study smarter.**

ExamIQ is a full-stack, data-driven exam preparation platform designed to help college and university students prepare efficiently for semester examinations. By combining PDF document processing, question similarity analysis, exam analytics, syllabus tracking, and personalized revision planning, ExamIQ transforms scattered previous-year question papers into actionable study insights.

---

## Key Features

### Phase 1 — Core Study Workspace
- **Dashboard Overview**: Real-time readiness score, subject progress bar chart, prep breakdown donut chart, and upcoming exam countdown.
- **Subjects & Syllabus Tracker**: Organize subjects into units and topics with live completion tracking.
- **PYQ Bank**: Store, filter (by year, marks, solved status), and practice previous-year questions.
- **Exam Analytics**: Topic importance ranking (60% frequency + 40% marks weightage), weak topic detection, year-wise question trends, and year-by-year topic heatmaps.
- **Study Planner**: Adaptive daily study modes (*Exam Mode*, *Revision Mode*, *Preparation Mode*, *Foundation Mode*) based on your exam countdown date.

### Phase 2 — Multi-PDF Intelligence
- **Multiple PDF Upload**: Drag-and-drop or browse multiple past question papers or lecture note PDFs in one batch (`POST /api/analyze-pdfs`).
- **Text & Question Extraction**: Powered by **PyMuPDF**, automatically extracts numbered/action-verb questions, marks weightage (`[10 marks]`, `(5M)`), exam year, and question type (`Theory`, `Numerical`, `MCQ`, `Practical`).
- **Preview Before Saving**: Review, filter, and select extracted questions before committing them to your PYQ Bank.
- **Duplicate Prevention**: Detects duplicates against both your saved PYQ Bank and within the uploaded batch (plus `409 Conflict` enforcement on duplicate topic questions).

### Phase 3 — Smart Pattern Analysis
- **Repeated Question Detection**: Identifies questions appearing across multiple exam papers and years (`Repeated N×` badges).
- **Similar Question Grouping**: Groups paraphrased or similar variations across PDFs using Jaccard token similarity.
- **Topic Frequency & Marks Weightage**: Highlights recurring concepts and high-mark questions.

### Phase 4 — Intelligent Recommendations
- **Actionable Study Buckets**: Automatically classifies every question into **Must Study**, **Study Next**, and **Lower Priority**.
- **Transparent Explanations**: Explains *why* each question is prioritized (repetition count, marks weightage, recurring concepts, incomplete syllabus topic).
- **Exam-Oriented 3-Phase Revision Plan**: Generates a structured Phase 1 → Phase 2 → Phase 3 preparation roadmap.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Lucide Icons, custom 3D Claymorphic CSS (`Nunito` typography)
- **Backend**: FastAPI, SQLAlchemy 2, Pydantic v2, SQLite, PyMuPDF (`pymupdf`)
- **Testing & Deployment**: `unittest` + FastAPI `TestClient`, Docker (`backend/Dockerfile`, `docker-compose.yml`), Vercel (`frontend/vercel.json`)

---

## Local Setup

### 1. Backend
```bash
cd backend
python -m venv .venv
# Windows:
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```
Backend runs at `http://127.0.0.1:8000` (Swagger docs at `/docs`).

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

---

## Running Tests & Verification

```bash
# Backend integration tests (CRUD, duplicate prevention, multi-PDF analysis, analytics)
cd backend
.\.venv\Scripts\python.exe -m unittest discover -s tests -v

# Frontend TypeScript check, production build & ESLint
cd frontend
npm run build
npm run lint
```

---

## Deployment

- **Backend (Docker / Render / Railway)**: Use `backend/Dockerfile` or `docker-compose up --build`.
- **Frontend (Vercel / Netlify)**: Deploy `frontend/` with `npm run build` (`dist/` output); `frontend/vercel.json` handles SPA routing.
