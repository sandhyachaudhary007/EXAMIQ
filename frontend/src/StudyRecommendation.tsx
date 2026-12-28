import { useEffect, useState } from "react";

import {
  fetchSubjectAnalytics,
  fetchSubjectQuestions,
  fetchSyllabus
} from "./api";

import {
  Sparkles,
  ArrowUpRight
} from "lucide-react";

interface SubjectItem {
  id: number;
  name: string;
}

interface Recommendation {
  subjectId: number;
  subjectName: string;
  topicId: number;
  topicName: string;
  importance: number;
  unsolved: number;
  total: number;
  priority: number;
  syllabusCompleted: boolean;
}

interface Props {
  subjects: SubjectItem[];
  onPractice: (
    subjectId: number,
    topicId: number
  ) => void;
}

function StudyRecommendation({
  subjects,
  onPractice
}: Props) {
  const [recommendation, setRecommendation] =
    useState<Recommendation | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    let active = true;

    async function findWeakTopic() {
      try {
        setLoading(true);
        setError("");

        const results = await Promise.all(
          subjects.map(async (subject) => {
            const [
              analytics,
              questions,
              syllabus
            ] = await Promise.all([
              fetchSubjectAnalytics(subject.id),
              fetchSubjectQuestions(subject.id),
              fetchSyllabus(subject.id)
            ]);

            const completedTopicIds = new Set(
              syllabus.units.flatMap((unit) =>
                unit.topics
                  .filter((topic) => topic.completed)
                  .map((topic) => topic.id)
              )
            );

            const questionsByTopic = new Map<
  number,
  typeof questions
>();

for (const question of questions) {
  const existing =
    questionsByTopic.get(question.topic_id) ?? [];

  existing.push(question);

  questionsByTopic.set(
    question.topic_id,
    existing
  );
}

            return analytics.topics
              .map((topic) => {
               const topicQuestions =
               questionsByTopic.get(topic.topic_id) ?? [];

                const unsolved =
                  topicQuestions.filter(
                    (question) => !question.solved
                  ).length;

                const total =
                  topicQuestions.length;

                const unsolvedPercentage =
                  total > 0
                    ? (unsolved / total) * 100
                    : 0;

                const syllabusCompleted =
                  completedTopicIds.has(
                    topic.topic_id
                  );

                const priority = Math.round(
                  topic.importance_score * 0.5 +
                  unsolvedPercentage * 0.3 +
                  (syllabusCompleted ? 0 : 20)
                );

                return {
                  subjectId: subject.id,
                  subjectName: subject.name,
                  topicId: topic.topic_id,
                  topicName: topic.topic_name,
                  importance:
                    topic.importance_score,
                  unsolved,
                  total,
                  priority,
                  syllabusCompleted
                };
              })
              .filter((topic) => topic.unsolved > 0);
          })
        );

        const rankedTopics = results
          .flat()
          .sort(
            (a, b) => b.priority - a.priority
          );

        if (active) {
          setRecommendation(
            rankedTopics[0] ?? null
          );
        }
      } catch {
        if (active) {
          setError(
            "Unable to calculate study recommendations."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void findWeakTopic();

    return () => {
      active = false;
    };
  }, [subjects]);

  if (loading) {
  return (
    <section
      className="dashboard-recommendation recommendation-loading"
      aria-busy="true"
    >
      <div className="skeleton-icon" />

      <div className="recommendation-content">
        <div className="skeleton-line short" />
        <div className="skeleton-line long" />
        <div className="skeleton-line medium" />
        <div className="skeleton-line button-skeleton" />
      </div>
    </section>
  );
}

  if (error) {
    return (
      <section className="dashboard-recommendation">
        <p>{error}</p>
      </section>
    );
  }

  if (!recommendation) {
    return (
      <section className="dashboard-recommendation">
        <div className="recommendation-icon">
          <Sparkles size={24} />
        </div>

        <div className="recommendation-content">
          <span className="recommendation-label">
            YOUR NEXT MOVE
          </span>

          <h3>You're all caught up!</h3>

          <p>
            No unsolved saved questions were found.
            Add more PYQs to receive recommendations.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="dashboard-recommendation">
      <div className="recommendation-icon">
        <Sparkles size={24} />
      </div>

      <div className="recommendation-content">
        <span className="recommendation-label">
          SMART STUDY RECOMMENDATION
        </span>

        <h3>
          Practice {recommendation.topicName}
        </h3>

        <p>{recommendation.subjectName}</p>

        <div className="recommendation-stats">
          <span>
            Importance: {recommendation.importance}/100
          </span>

          <span>
            Unsolved: {recommendation.unsolved}/
            {recommendation.total}
          </span>

          <span>
            Syllabus: {
              recommendation.syllabusCompleted
                ? "Completed"
                : "Incomplete"
            }
          </span>

          <span>
            Priority: {recommendation.priority}/100
          </span>
        </div>

        <div className="recommendation-reason">
  <strong>Why this topic?</strong>

  <p>
    {recommendation.importance >= 70
      ? "Frequently important for exams. "
      : "Worth revising for upcoming exams. "}

    {recommendation.unsolved === recommendation.total
      ? "All saved questions need practice. "
      : `${recommendation.unsolved} of ${recommendation.total} questions still need practice. `}

    {!recommendation.syllabusCompleted
      ? "Complete the syllabus topic as well."
      : "Focus on question practice since the syllabus is complete."}
  </p>
</div>

        <button
          type="button"
          className="primary-button"
          onClick={() =>
            onPractice(
              recommendation.subjectId,
              recommendation.topicId
            )
          }
        >
          Practice Now <ArrowUpRight size={16} />
        </button>
      </div>
    </section>
  );
}

export default StudyRecommendation;