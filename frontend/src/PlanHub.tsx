import { useEffect, useState } from "react";
import { Flame, CalendarDays, Sparkles, Clock } from "lucide-react";

import {
  fetchSubjectAnalytics,
  fetchSubjectQuestions,
  type Question,
  type Subject,
  type SubjectAnalytics
} from "./api";
import Analytics from "./Analytics";
import PriorityMascot from "./PriorityMascot";
import animeExamMode from "./assets/anime-exam-mode.png";
import animeStudyMode from "./assets/anime-study-mode.png";
import "./Hubs.css";

interface PlanHubProps {
  subjects: Subject[];
  selectedSubjectId: number | null;
  onSelectSubject: (id: number) => void;
  onPracticeTopic: (subjectId: number, topicId: number) => void;
}

function PlanHub({
  subjects,
  selectedSubjectId,
  onSelectSubject,
  onPracticeTopic
}: PlanHubProps) {
  const activeSubjectId = selectedSubjectId ?? subjects[0]?.id ?? null;
  const [lastNightMode, setLastNightMode] = useState(false);
  const [analyticsData, setAnalyticsData] = useState<SubjectAnalytics | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);

  useEffect(() => {
    if (activeSubjectId === null || !lastNightMode) return;
    let active = true;

    Promise.all([
      fetchSubjectAnalytics(activeSubjectId),
      fetchSubjectQuestions(activeSubjectId)
    ])
      .then(([an, qs]) => {
        if (!active) return;
        setAnalyticsData(an);
        setQuestions(qs);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [activeSubjectId, lastNightMode]);

  const highTopics =
    analyticsData?.topics.filter(t => t.priority === "High" || t.importance_score >= 60) ?? [];
  const highTopicIds = new Set(highTopics.map(t => t.topic_id));
  const mustDoQuestions = questions.filter(
    q => !q.solved && (highTopicIds.has(q.topic_id) || q.marks >= 7)
  );

  return (
    <div className="hub-container">
      <div className="hub-header-row">
        <div className="hub-subtabs">
          <button
            type="button"
            className={!lastNightMode ? "hub-pill active" : "hub-pill"}
            onClick={() => setLastNightMode(false)}
          >
            <CalendarDays size={16} />
            Study Plan
          </button>
          <button
            type="button"
            className={lastNightMode ? "hub-pill active danger" : "hub-pill"}
            onClick={() => setLastNightMode(true)}
          >
            <Flame size={16} />
            Last Night Mode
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

      {/* PINTERESTY STUDY PLAN HERO */}
      {!lastNightMode && (
        <section className="plan-hero-card">
          <div className="plan-hero-text">
            <span className="plan-hero-tag">
              <Clock size={14} />
              PERSONALIZED SCHEDULE
            </span>
            <h2>Your Daily Study Roadmap</h2>
            <p>
              Set your exam date below to unlock a focused, step-by-step study schedule tailored
              to topic weightage, repeated questions, and your practice progress.
            </p>
          </div>
          <div className="plan-hero-art">
            <img src={animeStudyMode} alt="Cozy study mode anime character" />
          </div>
        </section>
      )}

      {activeSubjectId === null ? (
        <section className="hub-card">
          <div className="hub-empty">
            Add a subject in Insights → Syllabus Map to generate a Study Plan.
          </div>
        </section>
      ) : lastNightMode ? (
        <div className="hub-stack">
          <section className="last-night-banner">
            <div className="last-night-anime-art">
              <img src={animeExamMode} alt="Exam mode anime character" />
            </div>
            <div>
              <h3>Last Night Mode Active</h3>
              <p>
                Showing only your highest-value Must Do topics &amp; high-mark unsolved questions.
              </p>
            </div>
          </section>

          <section className="hub-card">
            <div className="hub-card-head">
              <div>
                <h3>Highest-Value Topics Only</h3>
                <p>Focus on these topics first to maximize marks in minimal time</p>
              </div>
              <span className="hub-badge">{highTopics.length} critical topics</span>
            </div>

            {highTopics.length === 0 ? (
              <div className="hub-empty">
                No high-priority topics flagged yet. Add PYQs to unlock Last Night Mode filtering.
              </div>
            ) : (
              <div className="priority-rank-list">
                {highTopics.map(t => (
                  <article className="priority-rank-card" key={t.topic_id}>
                    <Sparkles size={18} className="hub-accent-icon" />
                    <div className="priority-rank-info">
                      <h4>{t.topic_name}</h4>
                      <small>
                        {t.question_count} PYQs · {t.total_marks} marks · Score {t.importance_score}/100
                      </small>
                    </div>
                    <span
                      className="hub-chip repeated"
                      style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                    >
                      <PriorityMascot level="Must Do" size={16} />
                      Must Do
                    </span>
                    <button
                      type="button"
                      className="hub-btn-primary"
                      onClick={() => onPracticeTopic(activeSubjectId, t.topic_id)}
                    >
                      Revise Now
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          {mustDoQuestions.length > 0 && (
            <section className="hub-card">
              <div className="hub-card-head">
                <div>
                  <h3>Top Unsolved Questions ({mustDoQuestions.length})</h3>
                  <p>High-mark &amp; critical-topic questions to skim tonight</p>
                </div>
              </div>
              <div className="bank-list">
                {mustDoQuestions.slice(0, 8).map(q => (
                  <article className="bank-item" key={q.id}>
                    <div className="bank-item-meta">
                      <span
                        className="hub-chip repeated"
                        style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                      >
                        <PriorityMascot level="Must Do" size={16} />
                        Must Do
                      </span>
                      <span className="hub-chip">{q.marks} Marks</span>
                      <span className="hub-chip">{q.exam_year}</span>
                    </div>
                    <h4>{q.question_text}</h4>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <Analytics
          key={`planner-${activeSubjectId}`}
          subjectId={activeSubjectId}
          subjectName={subjects.find(s => s.id === activeSubjectId)?.name ?? ""}
          onPracticeTopic={topicId => onPracticeTopic(activeSubjectId, topicId)}
          mode="planner"
        />
      )}
    </div>
  );
}

export default PlanHub;
