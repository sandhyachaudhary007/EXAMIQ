import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  UploadCloud,
  FileText,
  Sparkles,
  CheckCircle2,
  BookmarkPlus,
  Filter,
  AlertCircle,
  CopyCheck,
  CalendarCheck2
} from "lucide-react";

import {
  analyzePdfs,
  createQuestion,
  fetchSyllabus,
  type PdfAnalysisResult,
  type Subject,
  type SubjectSyllabus
} from "./api";

import "./PdfAnalyzer.css";
import PriorityMascot from "./PriorityMascot";

interface PdfAnalyzerProps {
  subjects: Subject[];
  initialSubjectId: number | null;
  studentMeta?: {
    name: string;
    university: string;
    course: string;
    branch: string;
    semester: string;
  };
  onSavedToBank: (subjectId: number) => void;
}

function PdfAnalyzer({
  subjects,
  initialSubjectId,
  studentMeta,
  onSavedToBank
}: PdfAnalyzerProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    initialSubjectId ? String(initialSubjectId) : subjects[0] ? String(subjects[0].id) : ""
  );
  const [syllabus, setSyllabus] = useState<SubjectSyllabus | null>(null);
  const [targetTopicId, setTargetTopicId] = useState<string>("");

  const [dragging, setDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  const [result, setResult] = useState<PdfAnalysisResult | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bucketFilter, setBucketFilter] = useState<
    "All" | "Must Do" | "Practise More" | "Revise Later"
  >("All");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    if (!selectedSubjectId) {
      return;
    }

    fetchSyllabus(Number(selectedSubjectId))
      .then(data => {
        if (!active) return;
        setSyllabus(data);
        const firstTopic = data.units.flatMap(u => u.topics)[0];
        setTargetTopicId(firstTopic ? String(firstTopic.id) : "");
      })
      .catch(() => {
        if (active) setSyllabus(null);
      });

    return () => {
      active = false;
    };
  }, [selectedSubjectId]);

  async function processFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList).filter(f =>
      f.name.toLowerCase().endsWith(".pdf")
    );
    if (files.length === 0) {
      setError("Please upload one or more valid .pdf files.");
      return;
    }

    setError("");
    setSaveMessage("");
    setAnalyzing(true);

    try {
      const data = await analyzePdfs(files, {
        subjectId: selectedSubjectId ? Number(selectedSubjectId) : undefined,
        university: studentMeta?.university,
        course: studentMeta?.course,
        branch: studentMeta?.branch,
        semester: studentMeta?.semester
      });
      setResult(data);
      const nonDuplicates = data.questions.filter(q => !q.is_duplicate);
      const mustStudyNonDup = nonDuplicates.filter(q => q.study_bucket === "Must Do");
      const defaultSet = mustStudyNonDup.length > 0 ? mustStudyNonDup : nonDuplicates;
      setSelectedIds(new Set(defaultSet.map(q => q.id)));
      setBucketFilter("All");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not analyze PDF(s).");
    } finally {
      setAnalyzing(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files?.length) {
      void processFiles(event.dataTransfer.files);
    }
  }

  function toggleSelection(id: number) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSaveSelected() {
    if (!result || selectedIds.size === 0 || !selectedSubjectId) return;

    const fallbackTopic = targetTopicId ? Number(targetTopicId) : null;
    const toSave = result.questions.filter(
      q => selectedIds.has(q.id) && !q.is_duplicate
    );

    const validItems = toSave.filter(
      q => q.matched_topic_id !== null || fallbackTopic !== null
    );
    if (validItems.length === 0) {
      setError(
        "Create a unit & topic in this subject's Syllabus first (or select non-duplicate questions)."
      );
      return;
    }

    setSaving(true);
    setError("");
    setSaveMessage("");

    let savedCount = 0;
    let skippedDupCount = 0;

    try {
      for (const q of validItems) {
        try {
          await createQuestion(q.matched_topic_id ?? (fallbackTopic as number), {
            question_text: q.question_text,
            exam_year: q.exam_year,
            marks: q.marks,
            question_type: q.question_type
          });
          savedCount += 1;
        } catch {
          // 409 duplicate or conflict skipped gracefully
          skippedDupCount += 1;
        }
      }
      setSaveMessage(
        `Saved ${savedCount} unique question(s) to PYQ Bank` +
          (skippedDupCount > 0 ? ` (${skippedDupCount} duplicate skipped)` : "!")
      );
    } finally {
      setSaving(false);
    }
  }

  const filteredQuestions =
    result?.questions.filter(
      q => bucketFilter === "All" || q.study_bucket === bucketFilter
    ) ?? [];

  const allTopics = syllabus?.units.flatMap(u => u.topics) ?? [];

  return (
    <div className="pdf-page">
      {/* MULTI-PDF UPLOAD CARD */}
      <section className="pdf-upload-card">
        <div className="pdf-upload-top">
          <div>
            <h2>Smart Multi-PDF Exam Analyzer</h2>
            <p>
              Upload one or more past question papers or notes PDFs to detect repeated patterns,
              group similar questions &amp; build an exam revision plan.
            </p>
          </div>

          <div className="pdf-subject-pick">
            <label htmlFor="pdf-subject-select">Subject</label>
            <select
              id="pdf-subject-select"
              value={selectedSubjectId}
              onChange={e => {
                const val = e.target.value;
                setSelectedSubjectId(val);
                if (!val) {
                  setSyllabus(null);
                  setTargetTopicId("");
                }
              }}
            >
              <option value="">General (No Subject)</option>
              {subjects.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          className={`pdf-dropzone ${dragging ? "dragging" : ""} ${analyzing ? "busy" : ""}`}
          onDragOver={e => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => !analyzing && fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            hidden
            onChange={e => {
              if (e.target.files?.length) void processFiles(e.target.files);
              e.target.value = "";
            }}
          />

          <div className="pdf-drop-icon">
            <UploadCloud size={30} />
          </div>

          {analyzing ? (
            <>
              <h3>Analyzing your PDFs...</h3>
              <p>Extracting questions, detecting repetitions &amp; grouping similar topics</p>
            </>
          ) : (
            <>
              <h3>Drop one or multiple PDFs here, or click to browse</h3>
              <p>
                Analyzes past exam papers &amp; study notes together · Auto-prevents duplicates
              </p>
            </>
          )}
        </div>

        {error && (
          <div className="pdf-alert error" role="alert">
            <AlertCircle size={17} />
            <span>{error}</span>
          </div>
        )}

        {saveMessage && (
          <div className="pdf-alert success">
            <CheckCircle2 size={17} />
            <span>{saveMessage}</span>
            {selectedSubjectId && (
              <button
                type="button"
                className="pdf-open-bank-btn"
                onClick={() => onSavedToBank(Number(selectedSubjectId))}
              >
                Open PYQ Bank →
              </button>
            )}
          </div>
        )}
      </section>

      {/* ANALYSIS RESULTS */}
      {result && (
        <>
          <div className="pdf-summary-grid">
            <article className="pdf-summary-pill lavender">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span>Must Do</span>
                <PriorityMascot level="Must Do" size={26} />
              </div>
              <strong>{result.must_study_count}</strong>
              <small>High weightage &amp; repeated</small>
            </article>

            <article className="pdf-summary-pill peach">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span>Practise More</span>
                <PriorityMascot level="Practise More" size={26} />
              </div>
              <strong>{result.study_next_count}</strong>
              <small>Moderate priority concepts</small>
            </article>

            <article className="pdf-summary-pill butter">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span>Revise Later</span>
                <PriorityMascot level="Revise Later" size={26} />
              </div>
              <strong>{result.lower_priority_count}</strong>
              <small>Revise after core topics</small>
            </article>

            <article className="pdf-summary-pill sky">
              <span>Patterns &amp; Files</span>
              <strong>{result.repeated_patterns_count} repeated</strong>
              <small>
                {result.file_count} PDF(s) · {result.page_count} pages · {result.duplicate_count} dup(s)
              </small>
            </article>
          </div>

          {/* EXAM-ORIENTED REVISION PLAN */}
          <section className="pdf-panel">
            <div className="pdf-panel-head">
              <div>
                <h3>Exam-Oriented Revision Plan</h3>
                <p>Recommended 3-phase preparation roadmap from your uploaded PDF(s)</p>
              </div>
              <CalendarCheck2 size={20} className="pdf-sparkle" />
            </div>

            <div className="pdf-revision-grid">
              {result.revision_plan.map(phase => (
                <article className="pdf-revision-card" key={phase.phase}>
                  <div className="pdf-revision-top">
                    <strong>{phase.phase}</strong>
                    <span className="pdf-chip">{phase.count} Qs</span>
                  </div>
                  <p>{phase.advice}</p>
                  {phase.top_questions.length > 0 && (
                    <ul>
                      {phase.top_questions.map((qText, idx) => (
                        <li key={idx}>{qText}</li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          </section>

          {result.key_topics.length > 0 && (
            <section className="pdf-panel">
              <div className="pdf-panel-head">
                <div>
                  <h3>Topic Frequency &amp; Key Concepts</h3>
                  <p>Most frequent concepts across {result.filenames.join(", ")}</p>
                </div>
                <Sparkles size={20} className="pdf-sparkle" />
              </div>

              <div className="pdf-keywords-wrap">
                {result.key_topics.map(item => (
                  <span className="pdf-keyword-chip" key={item.keyword}>
                    <strong>{item.keyword}</strong>
                    <small>{item.mentions}× · {item.relevance}%</small>
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* PREVIEW BEFORE SAVING + SIMILAR GROUPING + DUPLICATE PREVENTION */}
          <section className="pdf-panel">
            <div className="pdf-panel-head">
              <div>
                <h3>Preview &amp; Save Extracted Questions</h3>
                <p>
                  Prioritized by marks weightage, repetition &amp; syllabus gaps · Duplicates unchecked
                </p>
              </div>

              <div className="pdf-filter-pills">
                <Filter size={15} />
                {(["All", "Must Do", "Practise More", "Revise Later"] as const).map(level => (
                  <button
                    key={level}
                    type="button"
                    className={bucketFilter === level ? "active" : ""}
                    onClick={() => setBucketFilter(level)}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            {selectedSubjectId && (
              <div className="pdf-save-bar">
                <div className="pdf-save-target">
                  <label htmlFor="pdf-target-topic">Default Topic:</label>
                  <select
                    id="pdf-target-topic"
                    value={targetTopicId}
                    onChange={e => setTargetTopicId(e.target.value)}
                  >
                    {allTopics.length === 0 ? (
                      <option value="">No topics in syllabus</option>
                    ) : (
                      allTopics.map(t => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <button
                  type="button"
                  className="pdf-save-btn"
                  disabled={saving || selectedIds.size === 0}
                  onClick={() => void handleSaveSelected()}
                >
                  <BookmarkPlus size={17} />
                  {saving
                    ? "Saving..."
                    : `Save ${selectedIds.size} Selected to PYQ Bank`}
                </button>
              </div>
            )}

            <div className="pdf-question-list">
              {filteredQuestions.map(q => {
                const checked = selectedIds.has(q.id);
                return (
                  <article
                    key={q.id}
                    className={`pdf-question-card ${checked ? "selected" : ""} ${
                      q.is_duplicate ? "duplicate" : ""
                    }`}
                    onClick={() => toggleSelection(q.id)}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelection(q.id)}
                      onClick={e => e.stopPropagation()}
                      aria-label={`Select question ${q.id}`}
                    />

                    <div className="pdf-question-body">
                      <div className="pdf-question-meta">
                        <span className={`pdf-prio ${q.priority.toLowerCase()}`} style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                          <PriorityMascot level={q.study_bucket} size={16} />
                          {q.study_bucket} · {q.priority_score}/100
                        </span>
                        {q.repeat_count > 1 && (
                          <span className="pdf-chip repeated">
                            Repeated {q.repeat_count}×
                          </span>
                        )}
                        {q.is_duplicate && (
                          <span className="pdf-chip duplicate-badge">
                            <CopyCheck size={12} />
                            {q.duplicate_source ?? "Duplicate"}
                          </span>
                        )}
                        <span className="pdf-chip">{q.marks} Marks</span>
                        <span className="pdf-chip">{q.question_type}</span>
                        <span className="pdf-chip">{q.source_file}</span>
                        {q.matched_topic_name && (
                          <span className="pdf-chip matched">
                            <FileText size={12} />
                            {q.matched_topic_name}
                          </span>
                        )}
                      </div>

                      <h4>{q.question_text}</h4>
                      <p className="pdf-reason">{q.reason}</p>

                      {q.similar_variations.length > 0 && (
                        <div className="pdf-similar-box">
                          <strong>Similar Group #{q.group_id}:</strong>{" "}
                          {q.similar_variations.join(" · ")}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default PdfAnalyzer;
