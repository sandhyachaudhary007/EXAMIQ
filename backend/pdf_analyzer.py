import re
from collections import Counter
import pymupdf as fitz
from sqlalchemy.orm import Session
import models


STOP_WORDS = {
    "the", "and", "for", "that", "this", "with", "from", "are", "was", "were",
    "have", "has", "had", "not", "but", "what", "when", "where", "which", "who",
    "how", "why", "can", "will", "would", "should", "could", "may", "might",
    "into", "about", "any", "all", "each", "more", "most", "other", "some",
    "such", "than", "then", "there", "these", "they", "their", "them", "your",
    "you", "our", "out", "use", "using", "used", "between", "under", "over",
    "give", "write", "explain", "define", "describe", "discuss", "state",
    "note", "notes", "short", "long", "question", "questions", "answer",
    "marks", "mark", "section", "part", "unit", "time", "hours", "hour",
    "max", "maximum", "total", "attempt", "following", "below", "above",
    "also", "only", "one", "two", "three", "four", "five", "page", "paper",
    "exam", "examination", "semester", "year", "date", "code", "course",
}

ACTION_VERB_PATTERN = re.compile(
    r"^(explain|define|describe|discuss|derive|compare|differentiate|"
    r"distinguish|state|prove|calculate|compute|find|solve|evaluate|"
    r"analyze|analyse|design|implement|write|list|enumerate|illustrate|"
    r"draw|sketch|what\s+is|what\s+are|how\s+does|how\s+do|why\s+is|why\s+do)\b",
    re.IGNORECASE,
)

QUESTION_START_PATTERN = re.compile(
    r"^(?:Q\.?\s*\d+[\.\):]?|\d+[\.\)]\s+|\([a-zA-Z0-9]+\)\s+|[a-zA-Z]\)\s+)"
)

MARKS_PATTERN = re.compile(
    r"(?:\[|\()\s*(\d{1,2})\s*(?:marks?|m)?\s*(?:\]|\))|\b(\d{1,2})\s*marks?\b",
    re.IGNORECASE,
)

YEAR_PATTERN = re.compile(r"\b(20[0-2]\d)\b")


def extract_pdf_text(pdf_bytes: bytes) -> tuple[str, int]:
    """Extract text from PDF bytes using PyMuPDF and return (text, page_count)."""
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    pages_text: list[str] = []
    for page in doc:
        text = page.get_text("text")
        if text:
            pages_text.append(text)
    page_count = len(doc)
    doc.close()
    return "\n".join(pages_text), page_count


def extract_marks(text: str) -> int:
    match = MARKS_PATTERN.search(text)
    if not match:
        return 5
    val = int(match.group(1) or match.group(2) or 5)
    return max(1, min(val, 100))


def detect_question_type(text: str, marks: int) -> str:
    """Classify into: Short answer, Long answer, Numerical, Diagram, MCQ."""
    lower = text.lower()
    if re.search(r"\b(mcq|choose the correct|multiple choice)\b", lower) or (
        "(a)" in lower and "(b)" in lower and "(c)" in lower
    ):
        return "MCQ"
    if re.search(r"\b(draw|diagram|sketch|block diagram|architecture|flowchart|neat labeled)\b", lower):
        return "Diagram"
    if re.search(r"\b(calculate|compute|solve|find the value|numerical|given that|determine the|evaluate)\b", lower):
        return "Numerical"
    if marks >= 7 or re.search(r"\b(in detail|elaborate|derive|explain with example|compare and contrast)\b", lower):
        return "Long answer"
    return "Short answer"


def clean_question_text(raw: str) -> str:
    cleaned = QUESTION_START_PATTERN.sub("", raw).strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned[:1900]


def extract_questions_from_text(text: str) -> list[dict]:
    """Parse probable exam questions from raw PDF text."""
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    candidates: list[str] = []
    buffer = ""

    for line in lines:
        if len(line) < 4:
            continue
        if re.match(r"^(page\s+\d+|section\s+[a-z0-9]+|part\s+[a-z0-9]+|time\s*:|max\.?\s*marks)", line, re.I):
            continue

        is_new_q = bool(QUESTION_START_PATTERN.match(line)) or bool(ACTION_VERB_PATTERN.match(line))
        if is_new_q:
            if buffer:
                candidates.append(buffer.strip())
            buffer = line
        elif buffer:
            buffer += " " + line
            if line.endswith("?") or len(buffer) > 360:
                candidates.append(buffer.strip())
                buffer = ""
        elif line.endswith("?") and len(line) > 18:
            candidates.append(line)

    if buffer:
        candidates.append(buffer.strip())

    seen: set[str] = set()
    parsed: list[dict] = []

    for item in candidates:
        cleaned = clean_question_text(item)
        if len(cleaned) < 16:
            continue
        if not (cleaned.endswith("?") or ACTION_VERB_PATTERN.match(cleaned) or MARKS_PATTERN.search(item)):
            continue

        norm = cleaned.lower()[:80]
        if norm in seen:
            continue
        seen.add(norm)

        marks = extract_marks(item)
        q_type = detect_question_type(cleaned, marks)
        parsed.append({
            "question_text": cleaned,
            "marks": marks,
            "question_type": q_type,
        })

    return parsed


def extract_key_topics(text: str, limit: int = 10) -> list[dict]:
    """Extract top recurring concepts/keywords from the combined PDF text."""
    words = re.findall(r"\b[a-zA-Z][a-zA-Z\-]{3,}\b", text.lower())
    filtered = [w for w in words if w not in STOP_WORDS]
    counts = Counter(filtered)
    top = counts.most_common(limit)
    max_freq = top[0][1] if top else 1
    return [
        {
            "keyword": word.title(),
            "mentions": freq,
            "relevance": round((freq / max_freq) * 100),
        }
        for word, freq in top
    ]


def generate_study_questions_from_keywords(keywords: list[dict]) -> list[dict]:
    """Fallback for lecture-note PDFs that contain concepts rather than explicit questions."""
    generated: list[dict] = []
    templates = [
        ("Explain the core concepts and working of {kw} in detail.", 10, "Long answer"),
        ("Compare and contrast key approaches related to {kw}.", 5, "Short answer"),
        ("Draw a neat diagram and explain {kw}.", 5, "Diagram"),
        ("Solve or analyze a numerical problem involving {kw}.", 10, "Numerical"),
    ]
    for idx, item in enumerate(keywords[:6]):
        tpl, marks, q_type = templates[idx % len(templates)]
        generated.append({
            "question_text": tpl.format(kw=item["keyword"]),
            "marks": marks,
            "question_type": q_type,
        })
    return generated


def normalize_stem(word: str) -> str:
    for suffix in ("ation", "tions", "ments", "ing", "ies", "ied", "ed", "es", "s"):
        if len(word) > len(suffix) + 3 and word.endswith(suffix):
            return word[: -len(suffix)]
    return word


def tokenize_meaningful(text: str) -> set[str]:
    words = re.findall(r"\b[a-zA-Z]{3,}\b", text.lower())
    return {normalize_stem(w) for w in words if w not in STOP_WORDS}


def char_trigrams(text: str) -> set[str]:
    cleaned = re.sub(r"[^a-z0-9]", "", text.lower())
    if len(cleaned) < 3:
        return {cleaned} if cleaned else set()
    return {cleaned[i : i + 3] for i in range(len(cleaned) - 2)}


def smart_match_similarity(text_a: str, tokens_a: set[str], text_b: str, tokens_b: set[str]) -> float:
    """Smart Match combining stemmed token Jaccard and character trigram similarity."""
    token_sim = (len(tokens_a & tokens_b) / len(tokens_a | tokens_b)) if (tokens_a and tokens_b) else 0.0
    tri_a = char_trigrams(text_a)
    tri_b = char_trigrams(text_b)
    tri_sim = (len(tri_a & tri_b) / len(tri_a | tri_b)) if (tri_a and tri_b) else 0.0
    return round(token_sim * 0.72 + tri_sim * 0.28, 3)


def analyze_pdfs_for_subject(
    pdf_files: list[tuple[str, bytes]],
    db: Session,
    subject_id: int | None = None,
) -> dict:
    """Analyze one or more PDF files together for Smart Match, Repeat Radar, duplicates, and Study Plan."""
    combined_texts: list[str] = []
    total_pages = 0
    raw_entries: list[dict] = []
    notes_files_count = 0
    detected_years: list[int] = []

    for filename, pdf_bytes in pdf_files:
        text, page_count = extract_pdf_text(pdf_bytes)
        if not text.strip():
            continue
        total_pages += page_count
        combined_texts.append(text)

        year_matches = YEAR_PATTERN.findall(text[:1500])
        file_year = int(year_matches[0]) if year_matches else 2025
        detected_years.append(file_year)

        extracted = extract_questions_from_text(text)
        if not extracted:
            notes_files_count += 1
            file_keywords = extract_key_topics(text, limit=6)
            extracted = generate_study_questions_from_keywords(file_keywords)

        for q in extracted:
            raw_entries.append({
                **q,
                "source_file": filename,
                "exam_year": file_year,
            })

    if not combined_texts:
        raise ValueError(
            "No readable text was found in the uploaded PDF(s). Please upload text-based PDFs."
        )

    full_text = "\n".join(combined_texts)
    key_topics = extract_key_topics(full_text, limit=10)
    keyword_map = {normalize_stem(k["keyword"].lower()): k["mentions"] for k in key_topics}

    syllabus_topics: list[tuple[int, str, str, bool]] = []
    existing_pyqs: list[tuple[str, int, set[str]]] = []

    if subject_id is not None:
        units = db.query(models.Unit).filter(models.Unit.subject_id == subject_id).all()
        for unit in units:
            for topic in unit.topics:
                syllabus_topics.append((topic.id, topic.title, unit.title, topic.completed))

        saved_questions = (
            db.query(models.Question)
            .join(models.Topic)
            .join(models.Unit)
            .filter(models.Unit.subject_id == subject_id)
            .all()
        )
        for sq in saved_questions:
            existing_pyqs.append((sq.question_text, sq.exam_year, tokenize_meaningful(sq.question_text)))

    raw_tokens = [tokenize_meaningful(q["question_text"]) for q in raw_entries]

    # Smart Match grouping across all extracted items
    group_assignments: dict[int, int] = {}
    group_members: dict[int, list[int]] = {}
    next_group_id = 1

    for i in range(len(raw_entries)):
        if i in group_assignments:
            continue
        gid = next_group_id
        next_group_id += 1
        group_assignments[i] = gid
        group_members[gid] = [i]
        for j in range(i + 1, len(raw_entries)):
            if j not in group_assignments:
                sim = smart_match_similarity(
                    raw_entries[i]["question_text"],
                    raw_tokens[i],
                    raw_entries[j]["question_text"],
                    raw_tokens[j],
                )
                if sim >= 0.48:
                    group_assignments[j] = gid
                    group_members[gid].append(j)

    analyzed_questions: list[dict] = []
    seen_batch_norms: set[str] = set()

    for idx, q in enumerate(raw_entries):
        q_lower = q["question_text"].lower()
        q_words = raw_tokens[idx]
        norm_key = re.sub(r"[^a-z0-9]", "", q_lower)[:90]

        is_duplicate = False
        duplicate_source: str | None = None

        if norm_key in seen_batch_norms:
            is_duplicate = True
            duplicate_source = "Duplicate in uploaded PDFs"
        else:
            seen_batch_norms.add(norm_key)

        similar_years: set[int] = set()
        db_similar_count = 0

        for sq_text, sq_year, sq_words in existing_pyqs:
            sim = smart_match_similarity(q["question_text"], q_words, sq_text, sq_words)
            if sim >= 0.82 or sq_text.strip().lower() == q_lower.strip():
                is_duplicate = True
                duplicate_source = f"Already in Question Bank ({sq_year})"
            if sim >= 0.45:
                db_similar_count += 1
                similar_years.add(sq_year)

        gid = group_assignments[idx]
        peers = [raw_entries[m] for m in group_members[gid] if m != idx]
        for p in peers:
            similar_years.add(p["exam_year"])

        repeat_count = 1 + db_similar_count + len(peers)
        similar_variations = [
            f"{p['question_text'][:90]} ({p['source_file']})"
            for p in peers[:3]
        ]

        matched_topic_id: int | None = None
        matched_topic_name: str | None = None
        topic_completed = False
        best_overlap = 0

        for t_id, t_title, _u_title, t_done in syllabus_topics:
            t_words = tokenize_meaningful(t_title)
            overlap = len(q_words & t_words)
            if t_title.lower() in q_lower:
                overlap += 3
            if overlap > best_overlap:
                best_overlap = overlap
                matched_topic_id = t_id
                matched_topic_name = t_title
                topic_completed = t_done

        marks_component = min(q["marks"] / 10, 1.0) * 40
        freq_hits = sum(keyword_map.get(w, 0) for w in q_words)
        freq_component = min(freq_hits / 8, 1.0) * 25
        repeat_bonus = min((repeat_count - 1) * 15, 20)
        syllabus_gap_bonus = 15 if (matched_topic_id is None or not topic_completed) else 4

        score = min(100, round(marks_component + freq_component + repeat_bonus + syllabus_gap_bonus))
        if score >= 70:
            priority = "High"
            study_bucket = "Must Do"
        elif score >= 45:
            priority = "Medium"
            study_bucket = "Practise More"
        else:
            priority = "Low"
            study_bucket = "Revise Later"

        reason_parts: list[str] = []
        if repeat_count > 1:
            years_str = ", ".join(str(y) for y in sorted(similar_years))
            reason_parts.append(
                f"Smart Match: {repeat_count}×" + (f" (years: {years_str})" if years_str else "")
            )
        if q["marks"] >= 7:
            reason_parts.append(f"High weightage ({q['marks']} marks)")
        if freq_hits >= 3:
            reason_parts.append("High-frequency concept")
        if matched_topic_name and not topic_completed:
            reason_parts.append(f"Syllabus gap: {matched_topic_name}")
        elif matched_topic_name:
            reason_parts.append(f"Matches: {matched_topic_name}")
        if not reason_parts:
            reason_parts.append("Core exam concept")

        analyzed_questions.append({
            "id": idx + 1,
            "question_text": q["question_text"],
            "marks": q["marks"],
            "question_type": q["question_type"],
            "exam_year": q["exam_year"],
            "source_file": q["source_file"],
            "priority": priority,
            "study_bucket": study_bucket,
            "priority_score": score,
            "repeat_count": repeat_count,
            "similar_years": sorted(similar_years),
            "group_id": gid,
            "similar_variations": similar_variations,
            "is_duplicate": is_duplicate,
            "duplicate_source": duplicate_source,
            "matched_topic_id": matched_topic_id,
            "matched_topic_name": matched_topic_name,
            "reason": " · ".join(reason_parts),
        })

    analyzed_questions.sort(key=lambda item: item["priority_score"], reverse=True)

    must_do = [q for q in analyzed_questions if q["study_bucket"] == "Must Do"]
    practise_more = [q for q in analyzed_questions if q["study_bucket"] == "Practise More"]
    revise_later = [q for q in analyzed_questions if q["study_bucket"] == "Revise Later"]

    revision_plan = [
        {
            "phase": "Phase 1 · Must Do",
            "bucket": "Must Do",
            "count": len(must_do),
            "advice": "Master these high-weightage & repeated questions first.",
            "top_questions": [q["question_text"] for q in must_do[:3]],
        },
        {
            "phase": "Phase 2 · Practise More",
            "bucket": "Practise More",
            "count": len(practise_more),
            "advice": "Practice these moderate-weightage concepts to build confidence.",
            "top_questions": [q["question_text"] for q in practise_more[:3]],
        },
        {
            "phase": "Phase 3 · Revise Later",
            "bucket": "Revise Later",
            "count": len(revise_later),
            "advice": "Quickly skim these after completing Phases 1 and 2.",
            "top_questions": [q["question_text"] for q in revise_later[:3]],
        },
    ]

    return {
        "filenames": [name for name, _ in pdf_files],
        "file_count": len(pdf_files),
        "page_count": total_pages,
        "word_count": len(full_text.split()),
        "detected_year": max(detected_years) if detected_years else 2025,
        "document_mode": (
            "Study Notes (AI-Generated Questions)"
            if notes_files_count == len(pdf_files)
            else "Question Paper / Bank"
        ),
        "total_questions": len(analyzed_questions),
        "must_study_count": len(must_do),
        "study_next_count": len(practise_more),
        "lower_priority_count": len(revise_later),
        "repeated_patterns_count": sum(1 for q in analyzed_questions if q["repeat_count"] > 1),
        "duplicate_count": sum(1 for q in analyzed_questions if q["is_duplicate"]),
        "key_topics": key_topics,
        "revision_plan": revision_plan,
        "questions": analyzed_questions,
        "combined_text": full_text,
    }


def analyze_pdf_for_subject(
    pdf_bytes: bytes,
    filename: str,
    db: Session,
    subject_id: int | None = None,
) -> dict:
    return analyze_pdfs_for_subject([(filename, pdf_bytes)], db, subject_id)


def generate_answer_coach(question_text: str, marks: int, question_type: str) -> dict:
    """Answer Coach: produces a structured exam answer outline tailored to 2, 5, or 10 marks."""
    tokens = [w.title() for w in sorted(tokenize_meaningful(question_text))][:4]
    topic_focus = ", ".join(tokens) if tokens else "the core concept"

    if marks <= 3:
        target_marks = 2
        word_limit = "35–50 words (3–4 crisp lines)"
        time_budget = "2–3 minutes"
        outline = [
            f"1. Direct Definition: State the exact definition or formula of {topic_focus} in 1–2 sentences.",
            "2. Key Point / Example: Add one concrete keyword, unit, or real-world example to earn full 2 marks.",
        ]
    elif marks <= 6:
        target_marks = 5
        word_limit = "120–160 words (half to one page)"
        time_budget = "6–8 minutes"
        outline = [
            f"1. Introduction (1 mark): Define {topic_focus} clearly.",
            "2. Core Explanation (2.5 marks): Break into 3–4 bullet points or steps.",
            f"3. {'Neat Diagram / Formula' if question_type in ('Diagram', 'Numerical') else 'Example / Comparison'} (1.5 marks): Reinforce with a labeled sketch or example.",
        ]
    else:
        target_marks = 10
        word_limit = "300–450 words (2–3 structured pages)"
        time_budget = "12–15 minutes"
        outline = [
            f"1. Definition & Context (2 marks): Introduce {topic_focus} and why it matters.",
            "2. Architecture / Neat Labeled Diagram (2 marks): Draw a clean diagram before diving into steps.",
            "3. Detailed Mechanism / Derivation / Algorithm (4 marks): Walk through each phase or case systematically.",
            "4. Advantages, Limitations & Real-World Use Case (2 marks): End with a crisp summary table or comparison.",
        ]

    return {
        "target_marks": target_marks,
        "question_type": question_type,
        "word_limit": word_limit,
        "time_budget": time_budget,
        "outline": outline,
        "tip": "Underline key technical terms and box final formulas/results for quick examiner grading.",
    }


def generate_mock_paper(
    db: Session,
    subject_id: int,
    university: str,
    total_marks: int = 70,
) -> dict:
    """Mock Paper: builds a university-pattern practice paper from saved PYQs."""
    subject = db.query(models.Subject).filter(models.Subject.id == subject_id).first()
    if not subject:
        raise ValueError("Subject not found")

    questions = (
        db.query(models.Question)
        .join(models.Topic)
        .join(models.Unit)
        .filter(models.Unit.subject_id == subject_id)
        .order_by(models.Question.marks.asc(), models.Question.exam_year.desc())
        .all()
    )

    short_qs = [q for q in questions if q.marks <= 3]
    med_qs = [q for q in questions if 4 <= q.marks <= 6]
    long_qs = [q for q in questions if q.marks >= 7]

    sections: list[dict] = []
    running_marks = 0

    def pick(pool: list[models.Question], limit: int, default_marks: int) -> list[dict]:
        nonlocal running_marks
        picked = []
        for q in pool[:limit]:
            m = q.marks or default_marks
            running_marks += m
            picked.append({
                "id": q.id,
                "question_text": q.question_text,
                "marks": m,
                "question_type": q.question_type,
                "exam_year": q.exam_year,
                "topic_name": q.topic.title if q.topic else "General",
            })
        return picked

    sec_a = pick(short_qs, 5, 2)
    sec_b = pick(med_qs, 4, 5)
    sec_c = pick(long_qs, 4, 10)

    if not (sec_a or sec_b or sec_c):
        # Fallback if subject has fewer questions
        sec_b = pick(questions, 6, 5)

    if sec_a:
        sections.append({"title": "Section A · Short Answer (2 Marks)", "questions": sec_a})
    if sec_b:
        sections.append({"title": "Section B · Medium Answer (5 Marks)", "questions": sec_b})
    if sec_c:
        sections.append({"title": "Section C · Long / Analytical (10 Marks)", "questions": sec_c})

    return {
        "subject_name": subject.name,
        "university": university or subject.university or "University Pattern",
        "course_info": " · ".join(
            part for part in [subject.course, subject.branch, subject.semester] if part
        ) or "Semester Examination",
        "target_marks": total_marks,
        "actual_marks": running_marks,
        "duration_minutes": 180 if running_marks >= 50 else 90,
        "sections": sections,
    }


def answer_from_papers(db: Session, query: str, subject_id: int | None = None) -> dict:
    """Ask My Papers: retrieves relevant snippets from Paper Vault & Question Bank."""
    q_tokens = tokenize_meaningful(query)
    if not q_tokens:
        q_tokens = {w.lower() for w in re.findall(r"\w+", query) if len(w) >= 2}

    papers_q = db.query(models.UploadedPaper)
    if subject_id is not None:
        papers_q = papers_q.filter(models.UploadedPaper.subject_id == subject_id)
    papers = papers_q.order_by(models.UploadedPaper.id.desc()).all()

    matches: list[dict] = []

    for paper in papers:
        chunks = [c.strip() for c in re.split(r"\n{1,2}", paper.extracted_text) if len(c.strip()) > 20]
        for chunk in chunks:
            c_tokens = tokenize_meaningful(chunk)
            overlap = len(q_tokens & c_tokens)
            if overlap > 0:
                matches.append({
                    "score": overlap,
                    "source": f"{paper.filename} ({paper.exam_year})",
                    "snippet": chunk[:320],
                    "kind": "Uploaded Paper",
                })

    q_bank = db.query(models.Question).join(models.Topic).join(models.Unit)
    if subject_id is not None:
        q_bank = q_bank.filter(models.Unit.subject_id == subject_id)
    for item in q_bank.all():
        t_tokens = tokenize_meaningful(item.question_text)
        overlap = len(q_tokens & t_tokens)
        if overlap > 0:
            matches.append({
                "score": overlap + 1,
                "source": f"Question Bank · {item.exam_year} ({item.marks}M)",
                "snippet": item.question_text,
                "kind": "Question Bank",
            })

    matches.sort(key=lambda m: m["score"], reverse=True)
    top_matches = matches[:5]

    if not top_matches:
        return {
            "answer": "I couldn't find matching content in your uploaded papers or Question Bank yet. Upload a PDF to Paper Vault first, or try different keywords.",
            "citations": [],
        }

    summary_lines = [f"Found {len(top_matches)} relevant match(es) across your papers:"]
    for idx, m in enumerate(top_matches[:3], start=1):
        summary_lines.append(f"{idx}. [{m['source']}] {m['snippet']}")

    return {
        "answer": "\n".join(summary_lines),
        "citations": top_matches,
    }


def grade_mock_paper(items: list[dict]) -> dict:
    """AI Assistant grader: evaluates student answers against question concepts, length & marks."""
    graded_items: list[dict] = []
    total_awarded = 0.0
    total_max = 0
    weak_topics: list[str] = []

    for item in items:
        q_text = item["question_text"]
        ans = (item.get("student_answer") or "").strip()
        max_marks = int(item.get("marks") or 5)
        topic_name = item.get("topic_name") or "General"
        total_max += max_marks

        if not ans:
            graded_items.append({
                "id": item["id"],
                "awarded_marks": 0.0,
                "max_marks": max_marks,
                "feedback": "No answer written. Review this topic and try writing key definitions and steps.",
                "status": "Needs Work",
            })
            if topic_name not in weak_topics:
                weak_topics.append(topic_name)
            continue

        q_tokens = tokenize_meaningful(q_text)
        a_tokens = tokenize_meaningful(ans)
        word_count = len(ans.split())

        # Relevance ratio (concept coverage)
        overlap = len(q_tokens & a_tokens)
        relevance = min(1.0, overlap / max(1, min(len(q_tokens), 4)))

        # Expected depth based on marks
        expected_words = 18 if max_marks <= 3 else (45 if max_marks <= 6 else 85)
        depth_score = min(1.0, word_count / expected_words)

        # Structure bonus (sentences / bullet points / formulas)
        structure_bonus = 0.12 if (len(re.findall(r"[.\n;:]", ans)) >= 2) else 0.0

        raw_ratio = min(1.0, relevance * 0.45 + depth_score * 0.45 + structure_bonus)
        awarded = round((raw_ratio * max_marks) * 2) / 2  # nearest 0.5 mark
        total_awarded += awarded

        pct = (awarded / max_marks) * 100 if max_marks > 0 else 0
        if pct >= 75:
            status = "Strong"
            feedback = "Well-structured answer covering key concepts and appropriate detail."
        elif pct >= 45:
            status = "Good Start"
            feedback = (
                f"Covers core idea, but expand with more technical depth/examples (~{expected_words}+ words for {max_marks}M)."
            )
        else:
            status = "Needs Work"
            feedback = (
                f"Too brief or missing key terms from the question. Aim for clear definitions, steps, and diagrams."
            )
            if topic_name not in weak_topics:
                weak_topics.append(topic_name)

        graded_items.append({
            "id": item["id"],
            "awarded_marks": awarded,
            "max_marks": max_marks,
            "feedback": feedback,
            "status": status,
        })

    overall_pct = round((total_awarded / total_max) * 100) if total_max > 0 else 0
    return {
        "total_awarded": total_awarded,
        "total_max": total_max,
        "percentage": overall_pct,
        "weak_topics": weak_topics,
        "items": graded_items,
    }
