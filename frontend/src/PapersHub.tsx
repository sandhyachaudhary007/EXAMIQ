import { useEffect, useState, type FormEvent } from "react";
import {
  FolderUp,
  FileText,
  Radar,
  MessageSquareText,
  Search,
  CheckCircle2,
  Circle,
  Pencil,
  Trash2,
  Sparkles,
  Send,
  Plus,
  X,
  Layers
} from "lucide-react";

import {
  askMyPapers,
  createQuestion,
  deletePaper,
  deleteQuestion,
  fetchAnswerCoach,
  fetchPapers,
  fetchSubjectQuestions,
  fetchSyllabus,
  updateQuestion,
  type AnswerCoachResponse,
  type AskPapersResponse,
  type Question,
  type Subject,
  type SubjectSyllabus,
  type UploadedPaper
} from "./api";

import PdfAnalyzer from "./PdfAnalyzer";
import PriorityMascot from "./PriorityMascot";
import "./Hubs.css";

export type PapersSubTab =
  | "vault"
  | "bank"
  | "radar"
  | "flashcards"
  | "ask";

interface PapersHubProps {
  subjects: Subject[];
  selectedSubjectId: number | null;
  onSelectSubject: (id: number) => void;
  initialSubTab?: PapersSubTab;
  studentMeta: {
    name: string;
    university: string;
    course: string;
    branch: string;
    semester: string;
  };
  offlineMode: boolean;
}

const QUESTION_TYPES = [
  "Short answer",
  "Long answer",
  "Numerical",
  "Diagram",
  "MCQ"
];

function PapersHub({
  subjects,
  selectedSubjectId,
  onSelectSubject,
  initialSubTab = "vault",
  studentMeta,
  offlineMode
}: PapersHubProps) {
  const [subTab, setSubTab] = useState<PapersSubTab>(initialSubTab);

  // Saved Papers state
  const [papers, setPapers] = useState<UploadedPaper[]>([]);
  const [vaultFilterUni, setVaultFilterUni] = useState("");
  const [vaultFilterCourse, setVaultFilterCourse] = useState("");
  const [vaultFilterBranch, setVaultFilterBranch] = useState("");
  const [vaultFilterSem, setVaultFilterSem] = useState("");
  const [vaultFilterYear, setVaultFilterYear] = useState("");

  // Question Bank state
  const [questions, setQuestions] = useState<Question[]>([]);
  const [syllabus, setSyllabus] = useState<SubjectSyllabus | null>(null);
  const [bankSearch, setBankSearch] = useState("");
  const [bankTypeFilter, setBankTypeFilter] = useState("All");
  const [bankStatusFilter, setBankStatusFilter] = useState<"all" | "solved" | "unsolved">("all");
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [editForm, setEditForm] = useState({
    question_text: "",
    exam_year: "2025",
    marks: "5",
    question_type: "Short answer"
  });

  // Quick Add Question
  const [showAddForm, setShowAddForm] = useState(false);
  const [newQText, setNewQText] = useState("");
  const [newQYear, setNewQYear] = useState("2025");
  const [newQMarks, setNewQMarks] = useState("5");
  const [newQType, setNewQType] = useState("Short answer");
  const [newQTopic, setNewQTopic] = useState("");

  // Answer Coach modal
  const [coachData, setCoachData] = useState<{
    question: string;
    result: AnswerCoachResponse;
  } | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);

  // Flashcards Active Recall state
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [cardOutline, setCardOutline] = useState<AnswerCoachResponse | null>(null);

  // Ask My Papers chat
  const [askQuery, setAskQuery] = useState("");
  const [askLoading, setAskLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState<
    { role: "user" | "assistant"; text: string; citations?: AskPapersResponse["citations"] }[]
  >([
    {
      role: "assistant",
      text: "Ask me anything from your uploaded papers, notes, or Question Bank! Try: 'What are the key questions on deadlock or paging?'"
    }
  ]);

  const activeSubjectId = selectedSubjectId ?? subjects[0]?.id ?? null;

  useEffect(() => {
    let active = true;
    fetchPapers({
      university: vaultFilterUni || undefined,
      course: vaultFilterCourse || undefined,
      branch: vaultFilterBranch || undefined,
      semester: vaultFilterSem || undefined,
      year: vaultFilterYear ? Number(vaultFilterYear) : undefined
    })
      .then(data => {
        if (active) setPapers(data);
      })
      .catch(() => {
        // offline fallback
      });

    return () => {
      active = false;
    };
  }, [vaultFilterUni, vaultFilterCourse, vaultFilterBranch, vaultFilterSem, vaultFilterYear, subTab]);

  useEffect(() => {
    if (activeSubjectId === null) return;
    let active = true;

    Promise.all([
      fetchSubjectQuestions(activeSubjectId),
      fetchSyllabus(activeSubjectId)
    ])
      .then(([qs, syl]) => {
        if (!active) return;
        setQuestions(qs);
        setSyllabus(syl);
        const firstTopic = syl.units.flatMap(u => u.topics)[0];
        if (firstTopic && !newQTopic) setNewQTopic(String(firstTopic.id));
        if (offlineMode) {
          try {
            localStorage.setItem(`examiq-offline-qs-${activeSubjectId}`, JSON.stringify(qs));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        if (offlineMode) {
          try {
            const cached = localStorage.getItem(`examiq-offline-qs-${activeSubjectId}`);
            if (cached && active) setQuestions(JSON.parse(cached));
          } catch {
            // ignore
          }
        }
      });

    return () => {
      active = false;
    };
  }, [activeSubjectId, offlineMode, newQTopic]);

  async function refreshQuestions() {
    if (activeSubjectId === null) return;
    const qs = await fetchSubjectQuestions(activeSubjectId);
    setQuestions(qs);
  }

  async function handleAddQuestion(e: FormEvent) {
    e.preventDefault();
    if (!newQTopic || !newQText.trim()) return;
    await createQuestion(Number(newQTopic), {
      question_text: newQText.trim(),
      exam_year: Number(newQYear),
      marks: Number(newQMarks),
      question_type: newQType
    });
    setNewQText("");
    setShowAddForm(false);
    await refreshQuestions();
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingQuestion) return;
    await updateQuestion(editingQuestion.id, {
      question_text: editForm.question_text.trim(),
      exam_year: Number(editForm.exam_year),
      marks: Number(editForm.marks),
      question_type: editForm.question_type
    });
    setEditingQuestion(null);
    await refreshQuestions();
  }

  async function openCoach(qText: string, marks: number, qType: string) {
    setCoachLoading(true);
    try {
      const res = await fetchAnswerCoach(qText, marks, qType);
      setCoachData({ question: qText, result: res });
    } finally {
      setCoachLoading(false);
    }
  }

  async function handleAskSubmit(e: FormEvent) {
    e.preventDefault();
    const q = askQuery.trim();
    if (!q || askLoading) return;
    setAskQuery("");
    setChatHistory(prev => [...prev, { role: "user", text: q }]);
    setAskLoading(true);
    try {
      const res = await askMyPapers(q, activeSubjectId ?? undefined);
      setChatHistory(prev => [
        ...prev,
        { role: "assistant", text: res.answer, citations: res.citations }
      ]);
    } catch {
      setChatHistory(prev => [
        ...prev,
        {
          role: "assistant",
          text: "Could not reach the backend right now. Make sure the server is running."
        }
      ]);
    } finally {
      setAskLoading(false);
    }
  }

  const filteredBank = questions.filter(q => {
    const matchesSearch =
      !bankSearch.trim() ||
      q.question_text.toLowerCase().includes(bankSearch.trim().toLowerCase());
    const matchesType =
      bankTypeFilter === "All" || q.question_type === bankTypeFilter;
    const matchesStatus =
      bankStatusFilter === "all" ||
      (bankStatusFilter === "solved" && q.solved) ||
      (bankStatusFilter === "unsolved" && !q.solved);
    return matchesSearch && matchesType && matchesStatus;
  });

  // Repeat Radar grouping on saved Question Bank
  const radarGroups = (() => {
    const groups: { key: string; label: string; items: Question[] }[] = [];
    for (const q of questions) {
      const words = q.question_text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, "")
        .split(/\s+/)
        .filter(w => w.length > 3);
      const qSet = new Set(words);
      let placed = false;
      for (const g of groups) {
        const gWords = new Set(
          g.items[0].question_text
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, "")
            .split(/\s+/)
            .filter(w => w.length > 3)
        );
        const inter = [...qSet].filter(w => gWords.has(w)).length;
        const union = new Set([...qSet, ...gWords]).size || 1;
        if (inter / union >= 0.4) {
          g.items.push(q);
          placed = true;
          break;
        }
      }
      if (!placed) {
        groups.push({
          key: String(q.id),
          label: q.question_text.slice(0, 72),
          items: [q]
        });
      }
    }
    return groups.sort((a, b) => b.items.length - a.items.length);
  })();

  return (
    <div className="hub-container">
      {/* SUB-TAB PILLS */}
      <div className="hub-header-row">
        <div className="hub-subtabs">
          <button
            type="button"
            className={subTab === "vault" ? "hub-pill active" : "hub-pill"}
            onClick={() => setSubTab("vault")}
          >
            <FolderUp size={16} />
            Saved Papers
          </button>
          <button
            type="button"
            className={subTab === "bank" ? "hub-pill active" : "hub-pill"}
            onClick={() => setSubTab("bank")}
          >
            <FileText size={16} />
            Question Bank
          </button>
          <button
            type="button"
            className={subTab === "radar" ? "hub-pill active" : "hub-pill"}
            onClick={() => setSubTab("radar")}
          >
            <Radar size={16} />
            Repeated Questions
          </button>
          <button
            type="button"
            className={subTab === "flashcards" ? "hub-pill active" : "hub-pill"}
            onClick={() => {
              setSubTab("flashcards");
              setCardIndex(0);
              setCardFlipped(false);
              setCardOutline(null);
            }}
          >
            <Layers size={16} />
            Flashcards
          </button>
          <button
            type="button"
            className={subTab === "ask" ? "hub-pill active" : "hub-pill"}
            onClick={() => setSubTab("ask")}
          >
            <MessageSquareText size={16} />
            Ask My Papers
          </button>
        </div>

        {subjects.length > 0 && (
          <select
            className="hub-subject-select"
            value={activeSubjectId ?? ""}
            onChange={e => onSelectSubject(Number(e.target.value))}
            aria-label="Select subject"
          >
            {subjects.map(s => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* 1. PAPER VAULT */}
      {subTab === "vault" && (
        <div className="hub-stack">
          <PdfAnalyzer
            subjects={subjects}
            initialSubjectId={activeSubjectId}
            studentMeta={studentMeta}
            onSavedToBank={() => {
              void refreshQuestions();
              setSubTab("bank");
            }}
          />

          <section className="hub-card">
            <div className="hub-card-head">
              <div>
                <h3>Saved Papers</h3>
                <p>Organised by University → Course → Branch → Semester → Subject → Year</p>
              </div>
              <span className="hub-badge">{papers.length} papers</span>
            </div>

            <div className="vault-filters">
              <input
                placeholder="University"
                value={vaultFilterUni}
                onChange={e => setVaultFilterUni(e.target.value)}
              />
              <input
                placeholder="Course"
                value={vaultFilterCourse}
                onChange={e => setVaultFilterCourse(e.target.value)}
              />
              <input
                placeholder="Branch"
                value={vaultFilterBranch}
                onChange={e => setVaultFilterBranch(e.target.value)}
              />
              <input
                placeholder="Semester"
                value={vaultFilterSem}
                onChange={e => setVaultFilterSem(e.target.value)}
              />
              <input
                type="number"
                placeholder="Year"
                value={vaultFilterYear}
                onChange={e => setVaultFilterYear(e.target.value)}
              />
            </div>

            {papers.length === 0 ? (
              <div className="hub-empty">
                Upload PDFs above to store them in your Paper Vault.
              </div>
            ) : (
              <div className="vault-grid">
                {papers.map(p => (
                  <article className="vault-item" key={p.id}>
                    <div className="vault-item-top">
                      <strong>{p.filename}</strong>
                      <span className="hub-chip">{p.exam_year}</span>
                    </div>
                    <p className="vault-hierarchy">
                      {[p.university || "University", p.course || "Course", p.branch || "Branch", p.semester || "Sem", p.subject_name]
                        .filter(Boolean)
                        .join(" → ")}
                    </p>
                    <small>
                      {p.page_count} pages · {p.question_count} questions extracted
                    </small>
                    <div className="vault-actions">
                      <span className="hub-chip">{p.subject_name}</span>
                      <button
                        type="button"
                        className="hub-btn-danger"
                        onClick={() =>
                          void deletePaper(p.id).then(() =>
                            setPapers(prev => prev.filter(x => x.id !== p.id))
                          )
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 2. QUESTION BANK */}
      {subTab === "bank" && (
        <section className="hub-card">
          <div className="hub-card-head">
            <div>
              <h3>Question Bank</h3>
              <p>Searchable &amp; editable questions with 2, 5, and 10 mark Answer Coach</p>
            </div>
            <button
              type="button"
              className="hub-btn-primary"
              onClick={() => setShowAddForm(prev => !prev)}
            >
              <Plus size={16} />
              Add Question
            </button>
          </div>

          {showAddForm && (
            <form className="hub-inline-form" onSubmit={handleAddQuestion}>
              <select
                value={newQTopic}
                onChange={e => setNewQTopic(e.target.value)}
                required
              >
                <option value="">Select syllabus topic</option>
                {syllabus?.units.map(u => (
                  <optgroup key={u.id} label={u.title}>
                    {u.topics.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <textarea
                placeholder="Enter exam question..."
                value={newQText}
                onChange={e => setNewQText(e.target.value)}
                required
              />
              <div className="hub-form-row">
                <input
                  type="number"
                  min={2000}
                  max={2100}
                  value={newQYear}
                  onChange={e => setNewQYear(e.target.value)}
                  placeholder="Year"
                />
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={newQMarks}
                  onChange={e => setNewQMarks(e.target.value)}
                  placeholder="Marks"
                />
                <select value={newQType} onChange={e => setNewQType(e.target.value)}>
                  {QUESTION_TYPES.map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <button type="submit" className="hub-btn-primary">
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="bank-controls">
            <div className="bank-search">
              <Search size={16} />
              <input
                type="search"
                placeholder="Search questions..."
                value={bankSearch}
                onChange={e => setBankSearch(e.target.value)}
              />
            </div>

            <select
              value={bankTypeFilter}
              onChange={e => setBankTypeFilter(e.target.value)}
            >
              <option value="All">All Types</option>
              {QUESTION_TYPES.map(t => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              value={bankStatusFilter}
              onChange={e => setBankStatusFilter(e.target.value as "all" | "solved" | "unsolved")}
            >
              <option value="all">All Status</option>
              <option value="unsolved">Unsolved</option>
              <option value="solved">Solved</option>
            </select>
          </div>

          {filteredBank.length === 0 ? (
            <div className="hub-empty">
              No questions match your filters yet. Upload a paper in Paper Vault or add one above.
            </div>
          ) : (
            <div className="bank-list">
              {filteredBank.map(q => (
                <article className="bank-item" key={q.id}>
                  {editingQuestion?.id === q.id ? (
                    <form className="hub-inline-form" onSubmit={handleSaveEdit}>
                      <textarea
                        value={editForm.question_text}
                        onChange={e =>
                          setEditForm(f => ({ ...f, question_text: e.target.value }))
                        }
                        required
                      />
                      <div className="hub-form-row">
                        <input
                          type="number"
                          value={editForm.exam_year}
                          onChange={e =>
                            setEditForm(f => ({ ...f, exam_year: e.target.value }))
                          }
                        />
                        <input
                          type="number"
                          value={editForm.marks}
                          onChange={e =>
                            setEditForm(f => ({ ...f, marks: e.target.value }))
                          }
                        />
                        <select
                          value={editForm.question_type}
                          onChange={e =>
                            setEditForm(f => ({ ...f, question_type: e.target.value }))
                          }
                        >
                          {QUESTION_TYPES.map(t => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <button type="submit" className="hub-btn-primary">
                          Update
                        </button>
                        <button
                          type="button"
                          className="hub-btn-soft"
                          onClick={() => setEditingQuestion(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="bank-item-meta">
                        <span className="hub-chip">{q.exam_year}</span>
                        <span className="hub-chip">{q.marks} Marks</span>
                        <span className="hub-chip">{q.question_type}</span>
                      </div>
                      <h4>{q.question_text}</h4>
                      <div className="bank-item-actions">
                        <button
                          type="button"
                          className={q.solved ? "hub-btn-success" : "hub-btn-soft"}
                          onClick={() =>
                            void updateQuestion(q.id, !q.solved).then(() => refreshQuestions())
                          }
                        >
                          {q.solved ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                          {q.solved ? "Solved" : "Mark Solved"}
                        </button>

                        <button
                          type="button"
                          className="hub-btn-soft"
                          disabled={coachLoading}
                          onClick={() => void openCoach(q.question_text, q.marks, q.question_type)}
                        >
                          <Sparkles size={15} />
                          Answer Coach
                        </button>

                        <button
                          type="button"
                          className="hub-btn-soft"
                          onClick={() => {
                            setEditingQuestion(q);
                            setEditForm({
                              question_text: q.question_text,
                              exam_year: String(q.exam_year),
                              marks: String(q.marks),
                              question_type: q.question_type
                            });
                          }}
                        >
                          <Pencil size={14} />
                          Edit
                        </button>

                        <button
                          type="button"
                          className="hub-btn-danger"
                          onClick={() =>
                            void deleteQuestion(q.id).then(() => refreshQuestions())
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3. REPEATED QUESTIONS (SMART MATCH) */}
      {subTab === "radar" && (
        <section className="hub-card">
          <div className="hub-card-head">
            <div>
              <h3>Repeated Questions · Smart Match</h3>
              <p>Groups repeated &amp; differently worded questions across your saved PYQs</p>
            </div>
            <span className="hub-badge">{radarGroups.length} clusters</span>
          </div>

          {radarGroups.length === 0 ? (
            <div className="hub-empty">
              Save questions from Saved Papers to see Smart Match clusters here.
            </div>
          ) : (
            <div className="radar-list">
              {radarGroups.map((group, idx) => (
                <article className="radar-card" key={group.key}>
                  <div className="radar-top">
                    <span
                      className={group.items.length > 1 ? "hub-chip repeated" : "hub-chip low"}
                      style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                    >
                      <PriorityMascot
                        level={group.items.length > 1 ? "Must Do" : "Revise Later"}
                        size={16}
                      />
                      {group.items.length > 1
                        ? `Repeated ${group.items.length}×`
                        : "Single Appearance"}
                    </span>
                    <span className="hub-chip">Cluster #{idx + 1}</span>
                  </div>
                  <h4>{group.items[0].question_text}</h4>
                  <div className="radar-years">
                    Asked in:{" "}
                    {Array.from(new Set(group.items.map(i => i.exam_year)))
                      .sort((a, b) => b - a)
                      .join(", ")}
                  </div>
                  {group.items.length > 1 && (
                    <ul className="radar-variations">
                      {group.items.slice(1).map(v => (
                        <li key={v.id}>
                          [{v.exam_year} · {v.marks}M] {v.question_text}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4. FLASHCARDS (ACTIVE RECALL) */}
      {subTab === "flashcards" && (
        <section className="hub-card">
          <div className="hub-card-head">
            <div>
              <h3>Active Recall Flashcards</h3>
              <p>Flip cards to test yourself, reveal structured answer hints, and mark mastered</p>
            </div>
            <span className="hub-badge">
              {questions.length > 0 ? `${(cardIndex % questions.length) + 1} / ${questions.length}` : "0 cards"}
            </span>
          </div>

          {questions.length === 0 ? (
            <div className="hub-empty">
              Add questions in Saved Papers or Question Bank to practice with Flashcards.
            </div>
          ) : (() => {
            const current = questions[cardIndex % questions.length];
            return (
              <div className="flashcard-stage">
                <div
                  className={`flashcard-box ${cardFlipped ? "flipped" : ""}`}
                  onClick={() => {
                    const nextFlip = !cardFlipped;
                    setCardFlipped(nextFlip);
                    if (nextFlip && !cardOutline) {
                      void fetchAnswerCoach(
                        current.question_text,
                        current.marks,
                        current.question_type
                      ).then(setCardOutline);
                    }
                  }}
                >
                  {!cardFlipped ? (
                    <div className="flashcard-face front">
                      <div className="bank-item-meta">
                        <span className="hub-chip">{current.marks} Marks</span>
                        <span className="hub-chip">{current.question_type}</span>
                        <span className="hub-chip">{current.exam_year}</span>
                      </div>
                      <h3>{current.question_text}</h3>
                      <small>Click card to flip &amp; reveal answer structure</small>
                    </div>
                  ) : (
                    <div className="flashcard-face back">
                      <span className="hub-chip">Answer Guide · {current.marks}M</span>
                      {cardOutline ? (
                        <ul className="coach-outline">
                          {cardOutline.outline.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ul>
                      ) : (
                        <p>Loading answer guide...</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flashcard-controls">
                  <button
                    type="button"
                    className="hub-btn-soft"
                    onClick={() => {
                      setCardIndex(i => (i + 1) % questions.length);
                      setCardFlipped(false);
                      setCardOutline(null);
                    }}
                  >
                    Review Again →
                  </button>
                  <button
                    type="button"
                    className="hub-btn-success"
                    onClick={() => {
                      void updateQuestion(current.id, true).then(() => refreshQuestions());
                      setCardIndex(i => (i + 1) % questions.length);
                      setCardFlipped(false);
                      setCardOutline(null);
                    }}
                  >
                    <CheckCircle2 size={15} />
                    Got It (Mark Solved)
                  </button>
                </div>
              </div>
            );
          })()}
        </section>
      )}

      {/* 5. ASK MY PAPERS */}
      {subTab === "ask" && (
        <section className="hub-card ask-card">
          <div className="hub-card-head">
            <div>
              <h3>Ask My Papers</h3>
              <p>Chat grounded in your Saved Papers PDFs and Question Bank</p>
            </div>
            <Sparkles size={20} className="hub-accent-icon" />
          </div>

          <div className="ask-chat-box">
            {chatHistory.map((msg, idx) => (
              <div key={idx} className={`ask-msg ${msg.role}`}>
                <p>{msg.text}</p>
                {msg.citations && msg.citations.length > 0 && (
                  <div className="ask-citations">
                    {msg.citations.map((c, cIdx) => (
                      <span key={cIdx} className="hub-chip">
                        {c.source}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <form className="ask-input-row" onSubmit={handleAskSubmit}>
            <input
              placeholder="Ask about any topic, question, or year in your papers..."
              value={askQuery}
              onChange={e => setAskQuery(e.target.value)}
            />
            <button type="submit" className="hub-btn-primary" disabled={askLoading}>
              <Send size={16} />
              {askLoading ? "Searching..." : "Ask"}
            </button>
          </form>
        </section>
      )}

      {/* ANSWER COACH MODAL */}
      {coachData && (
        <div className="modal-backdrop" onClick={() => setCoachData(null)}>
          <div className="settings-modal coach-modal" onClick={e => e.stopPropagation()}>
            <div className="settings-modal-header">
              <h2>Answer Coach · {coachData.result.target_marks} Marks</h2>
              <button
                type="button"
                className="icon-button"
                onClick={() => setCoachData(null)}
              >
                <X size={18} />
              </button>
            </div>
            <p className="coach-question">{coachData.question}</p>
            <div className="coach-meta">
              <span className="hub-chip">{coachData.result.word_limit}</span>
              <span className="hub-chip">{coachData.result.time_budget}</span>
            </div>
            <ul className="coach-outline">
              {coachData.result.outline.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
            <p className="coach-tip">💡 {coachData.result.tip}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default PapersHub;
