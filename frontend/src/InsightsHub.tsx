import { useEffect, useState, type FormEvent } from "react";
import {
  BarChart3,
  ListOrdered,
  Map as MapIcon,
  FileSpreadsheet,
  Target,
  Plus,
  Trash2,
  Printer,
  Sparkles
} from "lucide-react";

import {
  createSubject,
  createTopic,
  createUnit,
  deleteSubject,
  deleteTopic,
  deleteUnit,
  fetchSubjectAnalytics,
  fetchSyllabus,
  generateMockPaper,
  gradeMockPaper,
  updateTopic,
  type GradeMockPaperResponse,
  type MockPaperResponse,
  type Subject,
  type SubjectAnalytics,
  type SubjectSyllabus,
  type TopicProgressStatus
} from "./api";

import Analytics from "./Analytics";
import PriorityMascot from "./PriorityMascot";
import "./Hubs.css";

export type InsightsSubTab =
  | "topics"
  | "priority"
  | "syllabus"
  | "mock"
  | "weak";

interface InsightsHubProps {
  subjects: Subject[];
  selectedSubjectId: number | null;
  onSelectSubject: (id: number) => void;
  onSubjectsChanged: (updater: (prev: Subject[]) => Subject[]) => void;
  onPracticeTopic: (subjectId: number, topicId: number) => void;
  studentMeta: {
    university: string;
    course: string;
    branch: string;
    semester: string;
  };
  initialSubTab?: InsightsSubTab;
}

const PROGRESS_STATES: TopicProgressStatus[] = [
  "Not Started",
  "Learning",
  "Revised",
  "Confident"
];

function InsightsHub({
  subjects,
  selectedSubjectId,
  onSelectSubject,
  onSubjectsChanged,
  onPracticeTopic,
  studentMeta,
  initialSubTab = "topics"
}: InsightsHubProps) {
  const [subTab, setSubTab] = useState<InsightsSubTab>(initialSubTab);
  const activeSubjectId = selectedSubjectId ?? subjects[0]?.id ?? null;

  // Syllabus Map state
  const [syllabus, setSyllabus] = useState<SubjectSyllabus | null>(null);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectDesc, setNewSubjectDesc] = useState("");
  const [newUnitTitle, setNewUnitTitle] = useState("");
  const [topicInputs, setTopicInputs] = useState<Record<number, string>>({});

  // Priority List state
  const [analyticsData, setAnalyticsData] = useState<SubjectAnalytics | null>(null);

  // Mock Paper & AI Grader state
  const [mockUni, setMockUni] = useState(studentMeta.university || "University Pattern");
  const [mockMarks, setMockMarks] = useState("70");
  const [mockPaper, setMockPaper] = useState<MockPaperResponse | null>(null);
  const [mockLoading, setMockLoading] = useState(false);
  const [mockAnswers, setMockAnswers] = useState<Record<number, string>>({});
  const [grading, setGrading] = useState(false);
  const [gradeReport, setGradeReport] = useState<GradeMockPaperResponse | null>(null);
  const [weakSpotStats, setWeakSpotStats] = useState<{
    attempted: number;
    correct: number;
    weakTopics: string[];
  }>(() => {
    try {
      return JSON.parse(
        localStorage.getItem("examiq-weak-spot-stats") ??
          '{"attempted":0,"correct":0,"weakTopics":[]}'
      );
    } catch {
      return { attempted: 0, correct: 0, weakTopics: [] };
    }
  });

  useEffect(() => {
    if (activeSubjectId === null) return;
    let active = true;

    Promise.all([
      fetchSyllabus(activeSubjectId),
      fetchSubjectAnalytics(activeSubjectId)
    ])
      .then(([syl, an]) => {
        if (!active) return;
        setSyllabus(syl);
        setAnalyticsData(an);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [activeSubjectId]);

  async function refreshSyllabus() {
    if (activeSubjectId === null) return;
    const syl = await fetchSyllabus(activeSubjectId);
    setSyllabus(syl);
  }

  async function handleCreateSubject(e: FormEvent) {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    const created = await createSubject(newSubjectName.trim(), newSubjectDesc.trim(), {
      university: studentMeta.university,
      course: studentMeta.course,
      branch: studentMeta.branch,
      semester: studentMeta.semester
    });
    onSubjectsChanged(prev => [created, ...prev]);
    onSelectSubject(created.id);
    setNewSubjectName("");
    setNewSubjectDesc("");
  }

  async function handleAddUnit(e: FormEvent) {
    e.preventDefault();
    if (activeSubjectId === null || !newUnitTitle.trim()) return;
    await createUnit(activeSubjectId, newUnitTitle.trim());
    setNewUnitTitle("");
    await refreshSyllabus();
  }

  async function handleAddTopic(e: FormEvent, unitId: number) {
    e.preventDefault();
    const title = topicInputs[unitId]?.trim();
    if (!title) return;
    await createTopic(unitId, title);
    setTopicInputs(prev => ({ ...prev, [unitId]: "" }));
    await refreshSyllabus();
  }

  async function handleStatusChange(topicId: number, status: TopicProgressStatus) {
    const done = status === "Revised" || status === "Confident";
    await updateTopic(topicId, done, status);
    await refreshSyllabus();
  }

  async function handleGenerateMock() {
    if (activeSubjectId === null) return;
    setMockLoading(true);
    try {
      const res = await generateMockPaper(
        activeSubjectId,
        mockUni.trim() || "University Pattern",
        Number(mockMarks) || 70
      );
      setMockPaper(res);
      setMockAnswers({});
      setGradeReport(null);
    } finally {
      setMockLoading(false);
    }
  }

  async function handleGradeMockPaper() {
    if (!mockPaper) return;
    const allQs = mockPaper.sections.flatMap(s => s.questions);
    setGrading(true);
    try {
      const report = await gradeMockPaper(
        allQs.map(q => ({
          id: q.id,
          question_text: q.question_text,
          marks: q.marks,
          topic_name: q.topic_name,
          student_answer: mockAnswers[q.id] ?? ""
        }))
      );
      setGradeReport(report);
      const strongCount = report.items.filter(i => i.status === "Strong").length;
      const nextStats = {
        attempted: report.items.length,
        correct: strongCount,
        weakTopics: report.weak_topics
      };
      setWeakSpotStats(nextStats);
      try {
        localStorage.setItem("examiq-weak-spot-stats", JSON.stringify(nextStats));
      } catch {
        // ignore
      }
    } finally {
      setGrading(false);
    }
  }

  return (
    <div className="hub-container">
      <div className="hub-header-row">
        <div className="hub-subtabs">
          <button
            type="button"
            className={subTab === "topics" ? "hub-pill active" : "hub-pill"}
            onClick={() => setSubTab("topics")}
          >
            <BarChart3 size={16} />
            Topic Insights
          </button>
          <button
            type="button"
            className={subTab === "priority" ? "hub-pill active" : "hub-pill"}
            onClick={() => setSubTab("priority")}
          >
            <ListOrdered size={16} />
            Priority List
          </button>
          <button
            type="button"
            className={subTab === "syllabus" ? "hub-pill active" : "hub-pill"}
            onClick={() => setSubTab("syllabus")}
          >
            <MapIcon size={16} />
            Syllabus Map
          </button>
          <button
            type="button"
            className={subTab === "mock" ? "hub-pill active" : "hub-pill"}
            onClick={() => setSubTab("mock")}
          >
            <FileSpreadsheet size={16} />
            Mock Paper
          </button>
          <button
            type="button"
            className={subTab === "weak" ? "hub-pill active" : "hub-pill"}
            onClick={() => setSubTab("weak")}
          >
            <Target size={16} />
            Weak Spot Tracker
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

      {/* 1. TOPIC INSIGHTS */}
      {subTab === "topics" && activeSubjectId !== null && (
        <Analytics
          key={`insights-${activeSubjectId}`}
          subjectId={activeSubjectId}
          subjectName={subjects.find(s => s.id === activeSubjectId)?.name ?? ""}
          onPracticeTopic={topicId => onPracticeTopic(activeSubjectId, topicId)}
          mode="analytics"
        />
      )}

      {/* 2. PRIORITY LIST */}
      {subTab === "priority" && (
        <section className="hub-card">
          <div className="hub-card-head">
            <div>
              <h3>Priority List</h3>
              <p>Ranks what to study first: Must Do, Practise More, and Revise Later</p>
            </div>
          </div>

          {!analyticsData || analyticsData.topics.length === 0 ? (
            <div className="hub-empty">
              Add syllabus topics and PYQs to generate your ranked Priority List.
            </div>
          ) : (
            <div className="priority-rank-list">
              {analyticsData.topics.map((t, idx) => {
                const level =
                  t.priority === "High"
                    ? "Must Do"
                    : t.priority === "Medium"
                      ? "Practise More"
                      : "Revise Later";
                return (
                  <article className="priority-rank-card" key={t.topic_id}>
                    <span className="priority-num">{String(idx + 1).padStart(2, "0")}</span>
                    <div className="priority-rank-info">
                      <h4>{t.topic_name}</h4>
                      <small>
                        {t.unit_name} · {t.question_count} PYQs · {t.total_marks} marks
                      </small>
                    </div>
                    <span
                      className={`hub-chip ${t.priority.toLowerCase()}`}
                      style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                    >
                      <PriorityMascot level={level} size={18} />
                      {level}
                    </span>
                    <button
                      type="button"
                      className="hub-btn-primary"
                      onClick={() =>
                        activeSubjectId !== null && onPracticeTopic(activeSubjectId, t.topic_id)
                      }
                    >
                      Practice
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 3. SYLLABUS MAP */}
      {subTab === "syllabus" && (
        <div className="hub-stack">
          <section className="hub-card">
            <div className="hub-card-head">
              <div>
                <h3>Subjects</h3>
                <p>Organise subjects for {studentMeta.university || "your university"}</p>
              </div>
              <span className="hub-badge">{subjects.length} subjects</span>
            </div>

            <form className="hub-form-row" onSubmit={handleCreateSubject}>
              <input
                placeholder="New subject (e.g. Operating Systems)"
                value={newSubjectName}
                onChange={e => setNewSubjectName(e.target.value)}
                required
              />
              <input
                placeholder="Description (optional)"
                value={newSubjectDesc}
                onChange={e => setNewSubjectDesc(e.target.value)}
              />
              <button type="submit" className="hub-btn-primary">
                <Plus size={16} />
                Add Subject
              </button>
            </form>

            {subjects.length > 0 && (
              <div className="subject-pill-strip">
                {subjects.map(s => (
                  <div
                    key={s.id}
                    className={
                      s.id === activeSubjectId ? "subject-strip-chip active" : "subject-strip-chip"
                    }
                    onClick={() => onSelectSubject(s.id)}
                  >
                    <span>{s.name}</span>
                    <button
                      type="button"
                      aria-label={`Delete ${s.name}`}
                      onClick={e => {
                        e.stopPropagation();
                        if (window.confirm(`Delete ${s.name}?`)) {
                          void deleteSubject(s.id).then(() =>
                            onSubjectsChanged(prev => prev.filter(x => x.id !== s.id))
                          );
                        }
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {syllabus && (
            <section className="hub-card">
              <div className="hub-card-head">
                <div>
                  <h3>Syllabus Map · {syllabus.name}</h3>
                  <p>Track every topic: Not Started → Learning → Revised → Confident</p>
                </div>
                <form className="hub-form-row" onSubmit={handleAddUnit}>
                  <input
                    placeholder="New unit title"
                    value={newUnitTitle}
                    onChange={e => setNewUnitTitle(e.target.value)}
                    required
                  />
                  <button type="submit" className="hub-btn-primary">
                    <Plus size={16} />
                    Add Unit
                  </button>
                </form>
              </div>

              <div className="syllabus-units-stack">
                {syllabus.units.map(unit => (
                  <article className="syllabus-unit-box" key={unit.id}>
                    <div className="syllabus-unit-head">
                      <h4>{unit.title}</h4>
                      <button
                        type="button"
                        className="hub-btn-danger"
                        onClick={() =>
                          void deleteUnit(unit.id).then(() => refreshSyllabus())
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="syllabus-topics-stack">
                      {unit.topics.map(topic => (
                        <div className="syllabus-topic-row" key={topic.id}>
                          <span className="syllabus-topic-name">{topic.title}</span>
                          <div className="progress-state-pills">
                            {PROGRESS_STATES.map(state => (
                              <button
                                key={state}
                                type="button"
                                className={
                                  (topic.progress_status ||
                                    (topic.completed ? "Confident" : "Not Started")) === state
                                    ? "state-pill active"
                                    : "state-pill"
                                }
                                onClick={() => void handleStatusChange(topic.id, state)}
                              >
                                {state}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            className="hub-btn-danger"
                            onClick={() =>
                              void deleteTopic(topic.id).then(() => refreshSyllabus())
                            }
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>

                    <form
                      className="hub-form-row"
                      onSubmit={e => void handleAddTopic(e, unit.id)}
                    >
                      <input
                        placeholder="Add topic to this unit..."
                        value={topicInputs[unit.id] ?? ""}
                        onChange={e =>
                          setTopicInputs(prev => ({ ...prev, [unit.id]: e.target.value }))
                        }
                        required
                      />
                      <button type="submit" className="hub-btn-soft">
                        <Plus size={15} />
                        Add Topic
                      </button>
                    </form>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* 4. MOCK PAPER */}
      {subTab === "mock" && (
        <section className="hub-card">
          <div className="hub-card-head">
            <div>
              <h3>Mock Paper Generator</h3>
              <p>Builds a university-pattern practice paper from your Question Bank</p>
            </div>
            <div className="hub-form-row">
              <input
                value={mockUni}
                onChange={e => setMockUni(e.target.value)}
                placeholder="University pattern"
              />
              <input
                type="number"
                value={mockMarks}
                onChange={e => setMockMarks(e.target.value)}
                placeholder="Marks"
                style={{ width: "90px" }}
              />
              <button
                type="button"
                className="hub-btn-primary"
                disabled={mockLoading || activeSubjectId === null}
                onClick={() => void handleGenerateMock()}
              >
                {mockLoading ? "Building..." : "Generate Paper"}
              </button>
            </div>
          </div>

          {!mockPaper ? (
            <div className="hub-empty">
              Click "Generate Paper" to assemble a timed mock exam from your saved questions.
            </div>
          ) : (
            <div className="mock-paper-sheet">
              <div className="mock-paper-header">
                <div>
                  <h4>{mockPaper.university}</h4>
                  <h3>{mockPaper.subject_name}</h3>
                  <small>
                    {mockPaper.course_info} · Max Marks: {mockPaper.actual_marks} · Duration:{" "}
                    {mockPaper.duration_minutes} mins
                  </small>
                </div>
                <button
                  type="button"
                  className="hub-btn-soft"
                  onClick={() => window.print()}
                >
                  <Printer size={15} />
                  Print
                </button>
              </div>

              {mockPaper.sections.map(sec => (
                <div className="mock-section" key={sec.title}>
                  <h5>{sec.title}</h5>
                  {sec.questions.map((q, idx) => {
                    const graded = gradeReport?.items.find(g => g.id === q.id);
                    return (
                      <div className="mock-q-card" key={q.id}>
                        <div className="mock-q-head">
                          <span>
                            <strong>Q{idx + 1}.</strong> {q.question_text}
                          </span>
                          <span className="hub-chip">{q.marks} Marks</span>
                        </div>

                        <textarea
                          className="mock-answer-box"
                          rows={q.marks <= 3 ? 2 : q.marks <= 6 ? 4 : 6}
                          placeholder={`Write your ${q.marks}-mark answer here...`}
                          value={mockAnswers[q.id] ?? ""}
                          onChange={e =>
                            setMockAnswers(prev => ({ ...prev, [q.id]: e.target.value }))
                          }
                        />

                        {graded && (
                          <div className={`mock-grade-feedback ${graded.status.toLowerCase().replace(" ", "-")}`}>
                            <div className="mock-grade-score">
                              <strong>
                                {graded.awarded_marks} / {graded.max_marks} Marks
                              </strong>
                              <span>{graded.status}</span>
                            </div>
                            <p>{graded.feedback}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}

              {gradeReport && (
                <div className="mock-total-banner">
                  <div>
                    <strong>
                      AI Grader Score: {gradeReport.total_awarded} / {gradeReport.total_max} Marks (
                      {gradeReport.percentage}%)
                    </strong>
                    <p>Weak topics have been automatically synced to Weak Spot Tracker.</p>
                  </div>
                  <button
                    type="button"
                    className="hub-btn-soft"
                    onClick={() => setSubTab("weak")}
                  >
                    View Weak Spots
                  </button>
                </div>
              )}

              <div className="mock-footer">
                <span>Write your answers above and let the AI Assistant evaluate &amp; grant marks:</span>
                <button
                  type="button"
                  className="hub-btn-primary"
                  disabled={grading}
                  onClick={() => void handleGradeMockPaper()}
                >
                  <Sparkles size={16} />
                  {grading ? "Checking Answers..." : "Check Answers & Grant Marks"}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 5. WEAK SPOT TRACKER */}
      {subTab === "weak" && (
        <section className="hub-card">
          <div className="hub-card-head">
            <div>
              <h3>Weak Spot Tracker</h3>
              <p>Uses Mock Paper &amp; practice results to adjust your study priorities</p>
            </div>
            <span className="hub-badge">
              {weakSpotStats.attempted > 0
                ? `${Math.round((weakSpotStats.correct / weakSpotStats.attempted) * 100)}% Accuracy`
                : "No quiz yet"}
            </span>
          </div>

          <div className="weak-tracker-grid">
            <article className="weak-tracker-stat">
              <span>Last Mock Score</span>
              <strong>
                {weakSpotStats.correct}/{weakSpotStats.attempted}
              </strong>
              <small>Questions answered confidently</small>
            </article>

            <article className="weak-tracker-stat">
              <span>Weak Topics Flagged</span>
              <strong>{weakSpotStats.weakTopics.length}</strong>
              <small>Auto-prioritized in Study Plan</small>
            </article>
          </div>

          {weakSpotStats.weakTopics.length > 0 ? (
            <div className="weak-chips-list">
              {weakSpotStats.weakTopics.map(topic => (
                <span
                  className="hub-chip repeated"
                  key={topic}
                  style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                >
                  <PriorityMascot level="Must Do" size={16} />
                  Needs Revision: {topic}
                </span>
              ))}
            </div>
          ) : (
            <div className="hub-empty">
              Complete a Mock Paper in the Mock Paper tab to automatically detect your weak spots!
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default InsightsHub;
