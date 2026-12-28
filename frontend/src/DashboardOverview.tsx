import { useEffect, useState, type ReactNode } from "react";

import {
  BookOpen,
  GraduationCap,
  ArrowUpRight,
  CalendarDays,
  Sparkles,
  CheckCircle2,
  Layers,
  Play,
  BarChart3
} from "lucide-react";

import heroStudyGirl from "./assets/hero-study-girl.png";
import cozyStudyCorner from "./assets/cozy-study-corner.jpg";
import cuteSmilingStar from "./assets/cute-smiling-star.png";

import {
  fetchSyllabus,
  fetchSubjectQuestions,
  type Subject
} from "./api";

import "./DashboardOverview.css";

interface DashboardOverviewProps {
  subjects: Subject[];
  learnerName?: string;
  onOpenSubject: (subjectId: number) => void;
  onOpenSubjectsPage?: () => void;
  onOpenPlanner?: (subjectId: number) => void;
  onOpenAnalytics?: (subjectId: number) => void;
  children?: ReactNode;
}

interface SubjectProgress {
  id: number;
  name: string;
  totalTopics: number;
  completedTopics: number;
  totalQuestions: number;
  solvedQuestions: number;
  progress: number;
  examDate: string | null;
}

const BAR_COLORS = [
  "#9E8AEF",
  "#F59AB0",
  "#F7A156",
  "#F9D16B",
  "#9BD47E",
  "#7EB5EE",
  "#B194F2"
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function DashboardOverview({
  subjects,
  learnerName = "Learner",
  onOpenSubject,
  onOpenSubjectsPage,
  onOpenPlanner,
  onOpenAnalytics,
  children
}: DashboardOverviewProps) {
  const [progressData, setProgressData] = useState<SubjectProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [chartMetric, setChartMetric] = useState<"progress" | "pyqs">("progress");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const results = await Promise.all(
          subjects.map(async subject => {
            const [syllabus, questions] = await Promise.all([
              fetchSyllabus(subject.id),
              fetchSubjectQuestions(subject.id)
            ]);

            const topics = syllabus.units.flatMap(unit => unit.topics);
            const totalTopics = topics.length;
            const completedTopics = topics.filter(topic => topic.completed).length;

            const totalQuestions = questions.length;
            const solvedQuestions = questions.filter(question => question.solved).length;

            const syllabusProgress =
              totalTopics > 0 ? (completedTopics / totalTopics) * 100 : 0;
            const questionProgress =
              totalQuestions > 0 ? (solvedQuestions / totalQuestions) * 100 : 0;

            const progress = Math.round((syllabusProgress + questionProgress) / 2);

            const examDate =
              localStorage.getItem(`examiq-exam-date-${subject.id}`) ??
              localStorage.getItem(`examiq_exam_date_${subject.id}`);

            return {
              id: subject.id,
              name: subject.name,
              totalTopics,
              completedTopics,
              totalQuestions,
              solvedQuestions,
              progress,
              examDate
            };
          })
        );

        if (active) {
          setProgressData(results);
        }
      } catch (err) {
        console.error(err);
        if (active) {
          setError("Failed to load dashboard statistics.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, [subjects]);

  const totalSubjects = subjects.length;

  const totalTopics = progressData.reduce(
    (sum, subject) => sum + subject.totalTopics,
    0
  );
  const completedTopics = progressData.reduce(
    (sum, subject) => sum + subject.completedTopics,
    0
  );
  const totalQuestions = progressData.reduce(
    (sum, subject) => sum + subject.totalQuestions,
    0
  );
  const solvedQuestions = progressData.reduce(
    (sum, subject) => sum + subject.solvedQuestions,
    0
  );

  const syllabusProgress =
    totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const questionProgress =
    totalQuestions > 0 ? Math.round((solvedQuestions / totalQuestions) * 100) : 0;

  const overallProgress = Math.round((syllabusProgress + questionProgress) / 2);
  const remainingQuestions = totalQuestions - solvedQuestions;
  const remainingTopics = totalTopics - completedTopics;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcomingExams = progressData
    .filter(subject => subject.examDate)
    .map(subject => {
      const date = new Date(`${subject.examDate}T00:00:00`);
      const days = Math.round((date.getTime() - today.getTime()) / 86400000);
      return { ...subject, days };
    })
    .filter(subject => subject.days >= 0)
    .sort((a, b) => a.days - b.days);

  const nextExam = upcomingExams[0];
  const greeting = getGreeting();

  // Donut breakdown segments
  const totalUnitsCount = completedTopics + remainingTopics + solvedQuestions + remainingQuestions;
  const breakdownItems =
    totalUnitsCount > 0
      ? [
          {
            label: "Syllabus Done",
            value: completedTopics,
            pct: Math.round((completedTopics / totalUnitsCount) * 100),
            color: "#A590F2"
          },
          {
            label: "PYQs Solved",
            value: solvedQuestions,
            pct: Math.round((solvedQuestions / totalUnitsCount) * 100),
            color: "#F69BB2"
          },
          {
            label: "Topics Left",
            value: remainingTopics,
            pct: Math.round((remainingTopics / totalUnitsCount) * 100),
            color: "#F9D371"
          },
          {
            label: "PYQs Left",
            value: remainingQuestions,
            pct: Math.max(
              0,
              100 -
                Math.round((completedTopics / totalUnitsCount) * 100) -
                Math.round((solvedQuestions / totalUnitsCount) * 100) -
                Math.round((remainingTopics / totalUnitsCount) * 100)
            ),
            color: "#7BB4EE"
          }
        ]
      : [
          { label: "Syllabus Done", value: 0, pct: 0, color: "#A590F2" },
          { label: "PYQs Solved", value: 0, pct: 0, color: "#F69BB2" },
          { label: "Topics Left", value: 0, pct: 0, color: "#F9D371" },
          { label: "PYQs Left", value: 0, pct: 0, color: "#7BB4EE" }
        ];

  // SVG Donut calculations
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  const maxPyqCount = Math.max(
    ...progressData.map(item => Math.max(item.totalQuestions, 1)),
    1
  );

  if (loading) {
    return (
      <div className="overview-message">
        <GraduationCap size={36} />
        <h3>Preparing your dashboard...</h3>
        <p>Loading your latest study progress.</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="overview-message">
        <h3>Oops! Something went wrong.</h3>
        <p>{error}</p>
        <button
          type="button"
          className="overview-open-button"
          onClick={() => window.location.reload()}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="overview-page">
      {/* HERO WELCOME BANNER */}
      <section className="overview-hero">
        <div className="overview-hero-art-left">
          <div className="hero-character-frame">
            <img
              src={heroStudyGirl}
              alt="Cute student studying"
              className="hero-character-img"
            />
          </div>
          <span className="hero-float-note note-one" aria-hidden="true">✦</span>
          <span className="hero-float-note note-two" aria-hidden="true">★</span>
        </div>

        <div className="overview-hero-content">
          <h1>
            {greeting}, {learnerName}!
          </h1>
          <p>
            Track your syllabus, solve previous year questions, and stay ahead of your exams.
          </p>
          <div className="overview-hero-actions">
            {progressData.length > 0 ? (
              <button
                type="button"
                className="overview-hero-button"
                onClick={() => onOpenSubject(progressData[0].id)}
              >
                <Play size={16} fill="currentColor" />
                Start Studying
              </button>
            ) : (
              <button
                type="button"
                className="overview-hero-button"
                onClick={onOpenSubjectsPage}
              >
                <BookOpen size={16} />
                Add First Subject
              </button>
            )}
          </div>
        </div>

        <div className="overview-hero-art-right" aria-hidden="true">
          <div className="hero-potted-plant">
            <svg viewBox="0 0 80 96" className="potted-plant-svg">
              <ellipse cx="40" cy="88" rx="22" ry="5" fill="rgba(14,27,72,0.16)" />
              <path d="M22 58 L58 58 L52 86 C51 89 29 89 28 86 Z" fill="#F2D7BD" stroke="#E5C09D" strokeWidth="2" />
              <ellipse cx="40" cy="58" rx="18" ry="5" fill="#D4A67F" />
              <path d="M40 56 C38 38 22 30 16 20 C28 20 38 30 40 46 Z" fill="#8CC574" />
              <path d="M40 56 C42 36 58 28 64 18 C52 18 42 28 40 46 Z" fill="#74B35B" />
              <path d="M40 56 C40 34 38 18 40 8 C47 18 45 36 40 56 Z" fill="#9FD687" />
            </svg>
          </div>
        </div>
      </section>

      {/* 4-COLUMN CLAYMORPHIC STAT CARDS */}
      <div className="overview-stats">
        <article className="overview-stat blush">
          <div className="overview-stat-icon">
            <BookOpen size={20} />
          </div>
          <p>Total Subjects</p>
          <h2>{totalSubjects}</h2>
          <small>Active courses</small>
        </article>

        <article className="overview-stat sky">
          <div className="overview-stat-icon">
            <Layers size={20} />
          </div>
          <p>Topics Completed</p>
          <h2>{completedTopics}</h2>
          <small>of {totalTopics} total</small>
        </article>

        <article className="overview-stat mauve">
          <div className="overview-stat-icon">
            <CheckCircle2 size={20} />
          </div>
          <p>PYQs Solved</p>
          <h2>{solvedQuestions}</h2>
          <small>{remainingQuestions} remaining</small>
        </article>

        <article className="overview-stat slate">
          <div className="overview-stat-icon">
            <Sparkles size={20} />
          </div>
          <p>Exam Readiness</p>
          <h2>{overallProgress}%</h2>
          <small>Overall score</small>
        </article>
      </div>

      {/* 2-COLUMN ANALYTICS ROW: BAR CHART + DONUT CHART */}
      <div className="overview-charts-grid">
        <section className="overview-panel">
          <div className="overview-panel-heading">
            <div>
              <h2>Subject Overview</h2>
            </div>

            <div className="chart-toggle">
              <button
                type="button"
                className={chartMetric === "progress" ? "active" : ""}
                onClick={() => setChartMetric("progress")}
              >
                Progress %
              </button>
              <button
                type="button"
                className={chartMetric === "pyqs" ? "active" : ""}
                onClick={() => setChartMetric("pyqs")}
              >
                PYQs
              </button>
            </div>
          </div>

          {progressData.length === 0 ? (
            <div className="overview-chart-empty">
              <BarChart3 size={34} />
              <p>Add subjects to visualize your progress.</p>
            </div>
          ) : (
            <div className="clay-bar-chart">
              <div className="clay-bar-y-axis" aria-hidden="true">
                <span>{chartMetric === "progress" ? "100%" : maxPyqCount}</span>
                <span>{chartMetric === "progress" ? "50%" : Math.ceil(maxPyqCount / 2)}</span>
                <span>0</span>
              </div>
              <div className="clay-bar-columns">
                {progressData.slice(0, 7).map((subject, idx) => {
                  const pct =
                    chartMetric === "progress"
                      ? Math.max(subject.progress, 8)
                      : Math.max(
                          Math.round((subject.solvedQuestions / maxPyqCount) * 100),
                          subject.totalQuestions > 0 ? 12 : 8
                        );
                  const displayVal =
                    chartMetric === "progress"
                      ? `${subject.progress}%`
                      : `${subject.solvedQuestions}/${subject.totalQuestions}`;

                  return (
                    <button
                      type="button"
                      key={subject.id}
                      className="clay-bar-item"
                      onClick={() => onOpenSubject(subject.id)}
                      title={`${subject.name}: ${displayVal}`}
                    >
                      <div className="clay-bar-track">
                        <div
                          className="clay-bar-fill"
                          style={{
                            height: `${pct}%`,
                            backgroundColor: BAR_COLORS[idx % BAR_COLORS.length]
                          }}
                        >
                          <span className="clay-bar-tooltip">{displayVal}</span>
                        </div>
                      </div>
                      <span className="clay-bar-label">
                        {subject.name.length > 8
                          ? `${subject.name.slice(0, 7)}…`
                          : subject.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section className="overview-panel">
          <div className="overview-panel-heading">
            <div>
              <h2>Prep Breakdown</h2>
            </div>
            <span className="overview-pill">{overallProgress}% Ready</span>
          </div>

          <div className="donut-layout">
            <div className="donut-svg-wrap">
              <svg viewBox="0 0 140 140" className="donut-svg">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#eef2f7"
                  strokeWidth="22"
                />
                {totalUnitsCount > 0 &&
                  breakdownItems.map(item => {
                    const segLength = (item.pct / 100) * circumference;
                    const offset = cumulativeOffset;
                    cumulativeOffset += segLength;
                    if (segLength <= 0) return null;
                    return (
                      <circle
                        key={item.label}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        stroke={item.color}
                        strokeWidth="22"
                        strokeDasharray={`${segLength} ${circumference}`}
                        strokeDashoffset={-offset}
                        transform="rotate(-90 70 70)"
                      />
                    );
                  })}
              </svg>
              <div className="donut-center">
                <strong>{overallProgress}%</strong>
                <span>Total</span>
              </div>
            </div>

            <div className="donut-legend">
              {breakdownItems.map(item => (
                <div className="donut-legend-row" key={item.label}>
                  <span className="donut-legend-label">
                    <i style={{ backgroundColor: item.color }} />
                    {item.label}
                  </span>
                  <strong>{item.pct}%</strong>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* 2-COLUMN BOTTOM ROW: MY SUBJECTS LIST + FEATURED EXAM / FOCUS CARD */}
      <div className="overview-main-grid">
        <section className="overview-panel">
          <div className="overview-panel-heading">
            <div>
              <h2>My Subjects</h2>
            </div>
            {onOpenSubjectsPage && (
              <button
                type="button"
                className="see-all-button"
                onClick={onOpenSubjectsPage}
              >
                See All
              </button>
            )}
          </div>

          {progressData.length === 0 ? (
            <div className="overview-empty">
              <BookOpen size={36} />
              <h3>No subjects yet</h3>
              <p>Add your first subject to start tracking your exam preparation.</p>
            </div>
          ) : (
            <div className="subject-mini-list">
              {progressData.slice(0, 4).map((subject, index) => (
                <div
                  className="subject-mini-row"
                  key={subject.id}
                  onClick={() => onOpenSubject(subject.id)}
                >
                  <div
                    className="subject-mini-thumb"
                    style={{
                      background:
                        index % 2 === 0
                          ? "linear-gradient(135deg, #9E8AEF, #7D68DE)"
                          : "linear-gradient(135deg, #F59AB0, #EB737C)"
                    }}
                  >
                    <BookOpen size={18} />
                  </div>

                  <div className="subject-mini-info">
                    <h3>{subject.name}</h3>
                    <p>
                      {subject.completedTopics}/{subject.totalTopics} topics ·{" "}
                      {subject.solvedQuestions}/{subject.totalQuestions} PYQs
                    </p>
                  </div>

                  <span className="subject-mini-pct">{subject.progress}%</span>

                  <button
                    type="button"
                    className="subject-mini-play"
                    aria-label={`Open ${subject.name}`}
                    onClick={e => {
                      e.stopPropagation();
                      onOpenSubject(subject.id);
                    }}
                  >
                    <Play size={14} fill="currentColor" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="overview-panel">
          <div className="overview-panel-heading">
            <div>
              <h2>Upcoming Exam</h2>
            </div>
            {progressData.length > 0 && onOpenPlanner && (
              <button
                type="button"
                className="see-all-button"
                onClick={() => onOpenPlanner(nextExam?.id ?? progressData[0].id)}
              >
                Planner
              </button>
            )}
          </div>

          <div className="featured-exam-card">
            <img
              src={cozyStudyCorner}
              alt="Cozy study corner"
              className="featured-exam-bg"
            />
            <div className="featured-exam-scrim" />
            <div className="featured-exam-overlay">
              <span className="featured-badge">
                <CalendarDays size={14} />
                {nextExam ? "NEXT EXAM COUNTDOWN" : "STUDY PLANNER"}
              </span>

              {nextExam ? (
                <>
                  <h3>{nextExam.name}</h3>
                  <p>
                    {nextExam.days === 0
                      ? "Exam is today! You've got this."
                      : `${nextExam.days} ${nextExam.days === 1 ? "day" : "days"} remaining · ${new Date(
                          `${nextExam.examDate}T00:00:00`
                        ).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short"
                        })}`}
                  </p>
                </>
              ) : (
                <>
                  <h3>Plan Your Exam</h3>
                  <p>Set an exam date in Study Planner to track your countdown.</p>
                </>
              )}
            </div>

            <button
              type="button"
              className="featured-play-btn"
              aria-label="Open study focus"
              onClick={() => {
                if (nextExam) {
                  onOpenSubject(nextExam.id);
                } else if (progressData.length > 0 && onOpenPlanner) {
                  onOpenPlanner(progressData[0].id);
                } else if (onOpenSubjectsPage) {
                  onOpenSubjectsPage();
                }
              }}
            >
              <Play size={18} fill="currentColor" />
            </button>
          </div>
        </section>
      </div>

      {/* SMART STUDY RECOMMENDATION (CHILDREN) */}
      {children}

      {/* BOTTOM CALLOUT BANNER */}
      <section className="discover-banner">
        <div className="discover-star">
          <img
            src={cuteSmilingStar}
            alt="Cute smiling star"
            className="discover-star-img"
          />
        </div>

        <div className="discover-text">
          <h3>Analyze an Exam PDF</h3>
          <p>Upload question papers or notes to see exactly what questions to prepare</p>
        </div>

        <button
          type="button"
          className="discover-cta"
          onClick={() => {
            if (onOpenAnalytics) {
              onOpenAnalytics(progressData[0]?.id ?? 0);
            } else if (onOpenSubjectsPage) {
              onOpenSubjectsPage();
            }
          }}
        >
          Upload PDF
          <ArrowUpRight size={17} />
        </button>
      </section>
    </div>
  );
}

export default DashboardOverview;
