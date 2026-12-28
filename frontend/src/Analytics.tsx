import { useEffect, useState } from "react";
import {
  fetchSubjectAnalytics,
  fetchSubjectTrends,
  fetchSyllabus,
  fetchSubjectQuestions,
  type Question,
  type SubjectSyllabus,
  type SubjectAnalytics,
  type SubjectTrends,
} from "./api";

import "./Analytics.css";
import PriorityMascot from "./PriorityMascot";
import animeExamMode from "./assets/anime-exam-mode.png";
import animeStudyMode from "./assets/anime-study-mode.png";

interface AnalyticsProps {
  subjectId: number;
  subjectName: string;
  onPracticeTopic: (topicId: number) => void;
  mode?: "analytics" | "planner";
}

function Analytics({
  subjectId,
  subjectName,
  onPracticeTopic,
  mode = "analytics",
}: AnalyticsProps) {
  const [data, setData] = useState<SubjectAnalytics | null>(null);
  const [trends, setTrends] = useState<SubjectTrends | null>(null);
  const [syllabus, setSyllabus] = useState<SubjectSyllabus | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [examDate, setExamDate] = useState(() => {
    try {
      return localStorage.getItem(`examiq-exam-date-${subjectId}`) || "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    let active = true;

    async function loadAnalytics() {
      try {
        setLoading(true);
        setError("");
        setData(null);
        setTrends(null);
        setSyllabus(null);
        setQuestions([]);

        const [result, trendResult, syllabusResult, questionResult] =
          await Promise.all([
            fetchSubjectAnalytics(subjectId),
            fetchSubjectTrends(subjectId),
            fetchSyllabus(subjectId),
            fetchSubjectQuestions(subjectId),
          ]);

        if (!active) return;

        setData(result);
        setTrends(trendResult);
        setSyllabus(syllabusResult);
        setQuestions(questionResult);
      } catch {
        if (active) {
          setError("Unable to load analytics.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadAnalytics();

    return () => {
      active = false;
    };
  }, [subjectId]);

  if (loading) {
    return (
      <div className="analytics-page">
        <p>Analyzing exam data...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="analytics-page">
        <p>{error || "No analytics available."}</p>
      </div>
    );
  }

  const priorities = [
    {
      name: "High",
      count: data.high_priority_count,
      color: "high",
    },
    {
      name: "Medium",
      count: data.medium_priority_count,
      color: "medium",
    },
    {
      name: "Low",
      count: data.low_priority_count,
      color: "low",
    },
  ];

  const topTopic = data.topics[0];

  const completedTopicIds = new Set(
    syllabus?.units.flatMap((unit) =>
      unit.topics
        .filter((topic) => topic.completed)
        .map((topic) => topic.id)
    ) || []
  );

  const totalSyllabusTopics =
    syllabus?.units.reduce(
      (total, unit) => total + unit.topics.length,
      0
    ) || 0;

  const syllabusCompletion =
    totalSyllabusTopics > 0
      ? Math.round(
          (completedTopicIds.size / totalSyllabusTopics) * 100
        )
      : 0;

  const totalImportance = data.topics.reduce(
    (total, topic) => total + topic.importance_score,
    0
  );

  const completedImportance = data.topics.reduce(
    (total, topic) =>
      total +
      (completedTopicIds.has(topic.topic_id)
        ? topic.importance_score
        : 0),
    0
  );

  const weightedCompletion =
    totalImportance > 0
      ? Math.round(
          (completedImportance / totalImportance) * 100
        )
      : 0;

  const completedPYQs = questions.filter(
    (question) => question.solved
  ).length;

  const pyqCoverage =
    questions.length > 0
      ? Math.round(
          (completedPYQs / questions.length) * 100
        )
      : 0;

  const readinessScore = Math.round(
    syllabusCompletion * 0.3 +
      weightedCompletion * 0.4 +
      pyqCoverage * 0.3
  );

  const readinessFeedback =
    readinessScore === 100
      ? "All tracked preparation completed."
      : readinessScore >= 75
        ? "Strong preparation. Focus on revision."
        : readinessScore >= 50
          ? "Good progress. Keep revising."
          : readinessScore >= 25
            ? "Building your foundation. Stay consistent."
            : "Start with important topics first.";

  const weakTopics = data.topics
    .map((topic) => {
      const topicQuestions = questions.filter(
        (question) =>
          question.topic_id === topic.topic_id
      );

      const solvedCount = topicQuestions.filter(
        (question) => question.solved
      ).length;

      return {
        ...topic,
        solvedCount,
        unsolvedCount:
          topicQuestions.length - solvedCount,
        practiceProgress:
          topicQuestions.length > 0
            ? Math.round(
                (solvedCount / topicQuestions.length) * 100
              )
            : 0,
      };
    })
    .filter((topic) => topic.unsolvedCount > 0)
    .sort(
      (a, b) => b.importance_score - a.importance_score
    );

  const revisionTopics = data.topics
    .map((topic) => {
      const topicQuestions = questions.filter(
        (question) =>
          question.topic_id === topic.topic_id
      );

      const solvedCount = topicQuestions.filter(
        (question) => question.solved
      ).length;

      const practiceProgress =
        topicQuestions.length > 0
          ? (solvedCount / topicQuestions.length) * 100
          : 0;

      const syllabusCompleted =
        completedTopicIds.has(topic.topic_id);

      const urgencyScore = Math.round(
        topic.importance_score * 0.5 +
          (100 - practiceProgress) * 0.3 +
          (syllabusCompleted ? 0 : 20)
      );

      return {
        ...topic,
        solvedCount,
        unsolvedCount:
          topicQuestions.length - solvedCount,
        practiceProgress,
        syllabusCompleted,
        urgencyScore,
      };
    })
    .filter(
      (topic) =>
        topic.question_count > 0 &&
        (!topic.syllabusCompleted ||
          topic.unsolvedCount > 0)
    )
    .sort(
      (a, b) => b.urgencyScore - a.urgencyScore
    )
    .slice(0, 5);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const selectedExamDate = examDate
    ? new Date(`${examDate}T00:00:00`)
    : null;

  const daysRemaining = selectedExamDate
    ? Math.round(
        (selectedExamDate.getTime() - today.getTime()) /
          (1000 * 60 * 60 * 24)
      )
    : null;

  const studyMode =
    daysRemaining === null
      ? {
          name: "Regular Mode",
          topics: 3,
          message:
            "Prepare consistently at your own pace.",
        }
      : daysRemaining === 0
        ? {
            name: "Quick Revision",
            topics: 3,
            message:
              "Focus on key concepts and formulas.",
          }
        : daysRemaining < 0
          ? {
              name: "Exam Date Passed",
              topics: 0,
              message:
                "Set your next exam date to create a new plan.",
            }
          : daysRemaining <= 7
            ? {
                name: "Exam Mode",
                topics: 5,
                message:
                  "Focus on high-priority topics and PYQs.",
              }
            : daysRemaining <= 14
              ? {
                  name: "Revision Mode",
                  topics: 4,
                  message:
                    "Revise important concepts and practice questions.",
                }
              : daysRemaining <= 30
                ? {
                    name: "Preparation Mode",
                    topics: 3,
                    message:
                      "Complete important topics consistently.",
                  }
                : {
                    name: "Foundation Mode",
                    topics: 2,
                    message:
                      "Build strong fundamentals first.",
                  };

  const dailyPlan = revisionTopics
    .slice(0, studyMode.topics)
    .map((topic) => ({
      ...topic,
      dailyTask:
        daysRemaining !== null &&
        daysRemaining >= 0 &&
        daysRemaining <= 7
          ? "High-priority revision"
          : !topic.syllabusCompleted
            ? "Revise concepts"
            : topic.unsolvedCount > 0
              ? "Practice PYQs"
              : "Quick revision",
    }));

  const busiestYear = trends?.yearly_trends.reduce<
    (typeof trends.yearly_trends)[number] | undefined
  >(
    (best, current) =>
      !best ||
      current.question_count > best.question_count
        ? current
        : best,
    undefined
  );

  const highestFrequency =
    trends?.topic_trends[0]?.total_questions || 0;

  const mostFrequentTopics =
    trends?.topic_trends.filter(
      (topic) =>
        highestFrequency > 0 &&
        topic.total_questions === highestFrequency
    ) || [];

  const maxQuestions = Math.max(
    ...(trends?.yearly_trends.map(
      (item) => item.question_count
    ) || []),
    1
  );

  const maxTopicFrequency = Math.max(
    ...(trends?.topic_trends.map(
      (item) => item.total_questions
    ) || []),
    1
  );

  return (
    <div className="analytics-page">
      {mode === "analytics" && (
        <>
          <div className="analytics-heading">
            <span className="analytics-eyebrow">
              EXAM INTELLIGENCE
            </span>

            <h1>Exam Analytics</h1>

            <p>
              Understand exam patterns and prioritize your
              preparation for {subjectName}.
            </p>
          </div>

          {/* EXAM READINESS + YOUR PROGRESS */}

          <div className="analytics-grid">
          <section className="analytics-panel insight-panel">
            <span className="analytics-eyebrow">
              EXAM READINESS
            </span>

            <h2>How prepared are you?</h2>

            <p>
              <strong>{readinessFeedback}</strong>
            </p>

            <div className="insight-score">
              <strong>{readinessScore}%</strong>
              <span> estimated readiness</span>
            </div>

            <div className="priority-track">
              <div
                className="priority-fill high"
                style={{
                  width: `${readinessScore}%`,
                }}
              />
            </div>

            <p style={{ marginTop: "12px" }}>
              Weighted from syllabus progress, topic importance &amp; solved PYQs.
            </p>
          </section>

          {/* YOUR PROGRESS */}

          <section className="analytics-panel">
            <span className="analytics-eyebrow">
              YOUR PROGRESS
            </span>

            <h2>Syllabus Completion · {syllabusCompletion}%</h2>

            <p>
              {completedTopicIds.size} of{" "}
              {totalSyllabusTopics} topics completed
            </p>

            <div className="priority-track" style={{ marginTop: "8px" }}>
              <div
                className="priority-fill high"
                style={{
                  width: `${syllabusCompletion}%`,
                }}
              />
            </div>

            <div style={{ marginTop: "18px" }}>
              <h3>Weighted Completion · {weightedCompletion}%</h3>
              <p>
                Based on completed high-importance topics.
              </p>
            </div>

            <div style={{ marginTop: "18px" }}>
              <h3>PYQ Coverage · {pyqCoverage}%</h3>

              <p>
                {completedPYQs} of {questions.length}{" "}
                questions solved.
              </p>

              <div className="priority-track" style={{ marginTop: "8px" }}>
                <div
                  className="priority-fill high"
                  style={{
                    width: `${pyqCoverage}%`,
                  }}
                />
              </div>
            </div>
          </section>
          </div>

          {/* STATISTICS */}

          <div className="analytics-stats">
            <div className="analytics-stat blue">
              <span>Total PYQs</span>
              <strong>{data.total_questions}</strong>
              <small>Recorded questions</small>
            </div>

            <div className="analytics-stat pink">
              <span>Total Marks</span>
              <strong>{data.total_marks}</strong>
              <small>Cumulative question marks</small>
            </div>

            <div className="analytics-stat purple">
              <span>Topics Analyzed</span>
              <strong>{data.total_topics}</strong>
              <small>Across all units</small>
            </div>

            <div className="analytics-stat green">
              <span>High Priority</span>
              <strong>{data.high_priority_count}</strong>
              <small>Topics scoring 70 or above</small>
            </div>
          </div>

          {/* WEAK TOPICS */}

          <section className="analytics-panel weak-topics-panel">
            <div className="weak-topics-header">
              <div>
                <p className="weak-topics-label">
                  PERSONALIZED INTELLIGENCE
                </p>

                <h2>Discover Your Weak Topics</h2>

                <p>
                  Focus on important topics with unsolved
                  questions.
                </p>
              </div>

              <span className="weak-topics-icon" aria-hidden="true">
                <PriorityMascot level="Must Do" size={32} />
              </span>
            </div>

            {weakTopics.length === 0 ? (
              <div className="analytics-empty">
                {questions.length === 0
                  ? "Add previous-year questions to discover weak topics."
                  : "No pending questions detected. All recorded PYQs are marked solved."}
              </div>
            ) : (
              <div className="weak-topics-list">
                {weakTopics.map((topic, index) => (
                  <div
                    className="weak-topic-card"
                    key={topic.topic_id}
                  >
                    <div>
                      <h3>{topic.topic_name}</h3>

                      {index === 0 && (
                        <span className="study-next-badge">
                          Study Next
                        </span>
                      )}

                      <p>{topic.unit_name}</p>
                    </div>

                    <div className="weak-topic-stats">
                      <span>
                        {topic.unsolvedCount} unsolved
                      </span>

                      <span>
                        {topic.solvedCount} solved
                      </span>

                      <span>
                        {topic.importance_score}/100
                        importance
                      </span>
                    </div>

                    <div className="weak-topic-progress">
                      <div className="weak-progress-info">
                        <span>PYQ Progress</span>

                        <span>
                          {topic.practiceProgress}%
                        </span>
                      </div>

                      <div className="weak-progress-track">
                        <div
                          className="weak-progress-fill"
                          style={{
                            width: `${topic.practiceProgress}%`,
                          }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      className="primary-button"
                      onClick={() =>
                        onPracticeTopic(topic.topic_id)
                      }
                    >
                      Practice Now
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* PRIORITY DISTRIBUTION AND INSIGHT */}

          <div className="analytics-grid">
            <section className="analytics-panel">
              <h2>Priority Distribution</h2>

              <p>
                Classification of your syllabus topics.
              </p>

              <div className="priority-list">
                {priorities.map((item) => {
                  const percentage = data.total_topics
                    ? Math.round(
                        (item.count / data.total_topics) *
                          100
                      )
                    : 0;

                  return (
                    <div
                      className="priority-row"
                      key={item.name}
                    >
                      <div className="priority-label">
                        <span>
                          <i className={item.color} />

                          {item.name} Priority
                        </span>

                        <strong>{item.count}</strong>
                      </div>

                      <div className="priority-track">
                        <div
                          className={`priority-fill ${item.color}`}
                          style={{
                            width: `${percentage}%`,
                          }}
                        />
                      </div>

                      <small>
                        {percentage}% of topics
                      </small>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="analytics-panel insight-panel">
              <span className="analytics-eyebrow">
                STUDY INSIGHT
              </span>

              <h2>
                {topTopic?.question_count
                  ? topTopic.topic_name
                  : "Add previous-year questions"}
              </h2>

              <p>
                {topTopic?.question_count
                  ? `This topic currently has the highest recorded importance score in ${subjectName}.`
                  : "Add PYQs to your syllabus topics to discover exam patterns."}
              </p>

              {topTopic?.question_count ? (
                <div className="insight-score">
                  <strong>
                    {topTopic.importance_score}
                  </strong>

                  <span>
                    / 100 importance score
                  </span>
                </div>
              ) : null}

              <small>
                Based only on questions currently saved
                in ExamIQ.
              </small>
            </section>
          </div>

          {/* TOPIC RANKING */}

          <section className="analytics-panel topic-panel">
            <h2>Topic Importance Ranking</h2>

            <p>
              Topics ranked by question frequency and
              cumulative marks.
            </p>

            {data.topics.length === 0 ? (
              <div className="analytics-empty">
                Add syllabus topics and questions to
                start analyzing.
              </div>
            ) : (
              <div className="analytics-topics">
                {data.topics.map((topic, index) => (
                  <div
                    className="analytics-topic"
                    key={topic.topic_id}
                  >
                    <div className="topic-rank">
                      {String(index + 1).padStart(2, "0")}
                    </div>

                    <div className="analytics-topic-content">
                      <div className="analytics-topic-title">
                        <div>
                          <h3>{topic.topic_name}</h3>
                          <small>{topic.unit_name}</small>
                        </div>

                        <span
                          className={`priority-badge ${topic.priority.toLowerCase()}`}
                        >
                          {topic.priority}
                        </span>
                      </div>

                      <div className="topic-metrics">
                        <span>
                          {topic.question_count} questions
                        </span>

                        <span>
                          {topic.total_marks} total marks
                        </span>

                        <span>
                          Highest: {topic.highest_marks}
                        </span>
                      </div>

                      <div className="topic-score-row">
                        <div className="topic-score-track">
                          <div
                            className={`topic-score-fill ${topic.priority.toLowerCase()}`}
                            style={{
                              width: `${topic.importance_score}%`,
                            }}
                          />
                        </div>

                        <strong>
                          {topic.importance_score}/100
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* YEAR-WISE QUESTION TREND */}

          {trends &&
            trends.yearly_trends.length > 0 && (
              <div className="trend-panel">
                <h3>Year-wise Question Trend</h3>

                <p>
                  Number of PYQs asked each year
                </p>

                <div className="trend-chart">
                  {trends.yearly_trends.map((item) => (
                    <div
                      className="trend-column"
                      key={item.year}
                    >
                      <span>{item.question_count}</span>

                      <div
                        className="trend-bar"
                        style={{
                          height: `${
                            (item.question_count /
                              maxQuestions) *
                            180
                          }px`,
                        }}
                      />

                      <span>{item.year}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* TOPIC FREQUENCY HEATMAP */}

          {trends &&
            trends.topic_trends.length > 0 && (
              <div className="trend-panel">
                <h3>Topic Frequency Heatmap</h3>

                <p>
                  Which topics appear most frequently?
                </p>

                <div className="heatmap">
                  {trends.topic_trends.map((topic) => (
                    <div
                      className="heatmap-row"
                      key={topic.topic_name}
                    >
                      <span>{topic.topic_name}</span>

                      <div className="heatmap-track">
                        <div
                          className="heatmap-fill"
                          style={{
                            width: `${
                              (topic.total_questions /
                                maxTopicFrequency) *
                              100
                            }%`,
                          }}
                        />
                      </div>

                      <strong>
                        {topic.total_questions}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* YEAR-WISE SUMMARY */}

          {trends && (
            <section className="analytics-panel">
              <h2>Year-wise Exam Summary</h2>

              <p>
                Compare question frequency and marks
                across previous exams.
              </p>

              <table className="exam-summary-table">
                <thead>
                  <tr>
                    <th>Exam Year</th>
                    <th>Questions</th>
                    <th>Total Marks</th>
                  </tr>
                </thead>

                <tbody>
                  {trends.yearly_trends.map((item) => (
                    <tr key={item.year}>
                      <td>{item.year}</td>
                      <td>{item.question_count}</td>
                      <td>{item.total_marks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* AUTOMATIC INSIGHTS */}

          {busiestYear &&
            mostFrequentTopics.length > 0 && (
              <section className="analytics-panel insight-panel">
                <span className="analytics-eyebrow">
                  AUTOMATIC EXAM INSIGHTS
                </span>

                <h2>What should you focus on?</h2>

                <p>
                  The highest recorded question count
                  was in {busiestYear.year}, with{" "}
                  {busiestYear.question_count} questions.
                </p>

                <p>
                  <strong>
                    {mostFrequentTopics
                      .map((topic) => topic.topic_name)
                      .join(", ")}
                  </strong>

                  {" — "}
                  {highestFrequency} recorded questions
                  each.
                </p>

                <small>
                  Use these insights to guide revision,
                  not as guaranteed exam predictions.
                </small>
              </section>
            )}

          {/* YEAR-BY-YEAR TOPIC HEATMAP */}

          {trends && trends.years.length > 0 && (
            <section className="analytics-panel">
              <h2>Year-by-Year Topic Heatmap</h2>

              <p>
                Discover which topics appeared in each
                exam year.
              </p>

              <div className="year-heatmap-wrapper">
                <table className="year-heatmap-table">
                  <thead>
                    <tr>
                      <th>Topic</th>

                      {trends.years.map((year) => (
                        <th key={year}>{year}</th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {trends.topic_trends.map((topic) => (
                      <tr key={topic.topic_name}>
                        <td>{topic.topic_name}</td>

                        {trends.years.map((year) => {
                          const count =
                            topic.year_counts[
                              String(year)
                            ] || 0;

                          const level = Math.min(count, 4);

                          return (
                            <td key={year}>
                              <span
                                className={`heat-cell level-${level}`}
                              >
                                {count}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ANALYTICS FOOTER */}

          <div className="analytics-footer-note">
            <strong>
              How is importance calculated?
            </strong>

            <p>
              60% weight is given to question frequency
              and 40% to cumulative marks. Scores are
              capped at 100. These are initial rule-based
              estimates, not predictions.
            </p>
          </div>
        </>
      )}

      {/* ============================== */}
      {/* PERSONALIZED STUDY PLANNER */}
      {/* ============================== */}

      {mode === "planner" && (
        <>
          {/* 2-COLUMN COUNTDOWN + STUDY MODE */}
          <div className="analytics-grid">
            <section className="analytics-panel exam-countdown-panel">
              <span className="analytics-eyebrow">
                EXAM COUNTDOWN
              </span>

              <h2>Countdown to {subjectName || "Exam"}</h2>

              <p>Select your upcoming exam date to calibrate daily goals.</p>

              <input
                type="date"
                className="exam-date-input"
                value={examDate}
                onChange={(event) => {
                  const value = event.target.value;
                  setExamDate(value);
                  localStorage.setItem(
                    `examiq-exam-date-${subjectId}`,
                    value
                  );
                }}
              />

              {daysRemaining !== null ? (
                <div className="exam-countdown-result">
                  <strong>
                    {daysRemaining > 0
                      ? daysRemaining
                      : daysRemaining === 0
                        ? "Today"
                        : "Passed"}
                  </strong>

                  {daysRemaining > 0 && (
                    <span>days remaining</span>
                  )}
                </div>
              ) : (
                <p style={{ marginTop: "12px" }}>
                  Set a date to start your countdown.
                </p>
              )}
            </section>

            <section className="analytics-panel insight-panel">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "14px" }}>
                <div>
                  <span className="analytics-eyebrow">
                    ADAPTIVE PACING
                  </span>
                  <h2>{studyMode.name}</h2>
                  <p>{studyMode.message}</p>
                </div>
                <div className="situation-anime-badge">
                  <img
                    src={
                      daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 7
                        ? animeExamMode
                        : animeStudyMode
                    }
                    alt={studyMode.name}
                  />
                </div>
              </div>

              <div className="insight-score">
                <strong>{dailyPlan.length}</strong>
                <span>focus topics today</span>
              </div>

              <div className="priority-track">
                <div
                  className="priority-fill high"
                  style={{ width: `${readinessScore}%` }}
                />
              </div>
              <small>Current readiness: {readinessScore}%</small>
            </section>
          </div>

          {/* DAILY STUDY PLAN */}

          <section className="analytics-panel daily-plan-panel">
            <span className="analytics-eyebrow">
              TODAY'S SCHEDULE
            </span>

            <h2>Today's Study Plan</h2>

            <p>
              Small, consistent sessions lead to calm exam confidence.
            </p>

            {dailyPlan.length > 0 ? (
              <div className="daily-plan-list">
                {dailyPlan.map((topic, index) => (
                  <div
                    className="daily-plan-card"
                    key={topic.topic_id}
                  >
                    <span className="daily-plan-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <div className="daily-plan-details">
                      <strong>{topic.topic_name}</strong>

                      <small>{topic.dailyTask}</small>

                      <span>
                        Urgency: {topic.urgencyScore}/100
                      </span>
                    </div>

                    <button
                      type="button"
                      className="daily-plan-button"
                      onClick={() =>
                        onPracticeTopic(topic.topic_id)
                      }
                    >
                      Open Topic →
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="analytics-empty">
                {daysRemaining !== null &&
                daysRemaining < 0
                  ? "Select a new exam date to restart your study plan."
                  : "No urgent topics right now. Keep revising!"}
              </div>
            )}
          </section>

          {/* SMART REVISION PLANNER */}

          <section className="analytics-panel">
            <span className="analytics-eyebrow">
              SMART STUDY PLANNER
            </span>

            <h2>Recommended Revision Order</h2>

            <p>
              Start with topics that have the highest
              urgency scores.
            </p>

            {revisionTopics.length > 0 ? (
              <div className="revision-list">
                {revisionTopics.map((topic, index) => (
                  <div
                    className="revision-item"
                    key={topic.topic_id}
                  >
                    <span className="revision-number">
                      {index + 1}
                    </span>

                    <div className="revision-details">
                      <strong>{topic.topic_name}</strong>

                      <small>
                        {topic.question_count} PYQs ·{" "}
                        {topic.total_marks} marks
                      </small>

                      <div className="revision-progress">
                        <span>
                          {Math.round(topic.practiceProgress)}%
                          practiced
                        </span>

                        <div className="revision-progress-track">
                          <div
                            className="revision-progress-fill"
                            style={{
                              width: `${topic.practiceProgress}%`,
                            }}
                          />
                        </div>
                      </div>

                      <span className="revision-urgency">
                        Urgency Score:{" "}
                        {topic.urgencyScore}/100
                      </span>

                      <small>
                        {topic.unsolvedCount} unsolved
                        questions ·{" "}
                        {topic.syllabusCompleted
                          ? "Syllabus completed"
                          : "Syllabus pending"}
                      </small>

                      <button
                        type="button"
                        className="revision-practice-button"
                        onClick={() =>
                          onPracticeTopic(topic.topic_id)
                        }
                      >
                        Practice Topic →
                      </button>
                    </div>

                    <span
                      className={`priority-badge ${topic.priority.toLowerCase()}`}
                      style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                    >
                      <PriorityMascot
                        level={
                          topic.priority === "High"
                            ? "Must Do"
                            : topic.priority === "Medium"
                              ? "Practise More"
                              : "Revise Later"
                        }
                        size={18}
                      />
                      {topic.priority === "High"
                        ? "Must Do"
                        : topic.priority === "Medium"
                          ? "Practise More"
                          : "Revise Later"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="analytics-empty">
                {data.total_questions === 0
                  ? "Add previous-year questions to generate your revision recommendations."
                  : "No pending revision recommendations based on your current syllabus progress."}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default Analytics;