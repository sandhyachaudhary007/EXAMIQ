from sqlalchemy.orm import Session
import models


def calculate_priority(question_count, total_marks):
    """
    Calculate an importance score out of 100.
    Frequency has 60% weight.
    Marks have 40% weight.
    """

    frequency_score = min(question_count / 5, 1) * 60
    marks_score = min(total_marks / 25, 1) * 40

    score = round(frequency_score + marks_score, 2)

    if score >= 70:
        priority = "High"
    elif score >= 40:
        priority = "Medium"
    else:
        priority = "Low"

    return score, priority


def get_subject_analytics(db: Session, subject_id: int):

    units = (
        db.query(models.Unit)
        .filter(models.Unit.subject_id == subject_id)
        .all()
    )

    topic_analytics = []

    total_questions = 0
    total_subject_marks = 0

    for unit in units:

        topics = (
            db.query(models.Topic)
            .filter(models.Topic.unit_id == unit.id)
            .all()
        )

        for topic in topics:

            questions = (
                db.query(models.Question)
                .filter(
                    models.Question.topic_id == topic.id
                )
                .all()
            )

            question_count = len(questions)

            total_marks = sum(
                question.marks or 0
                for question in questions
            )

            highest_marks = max(
                (question.marks or 0 for question in questions),
                default=0
            )

            score, priority = calculate_priority(
                question_count,
                total_marks
            )

            total_questions += question_count
            total_subject_marks += total_marks

            topic_analytics.append({
                "topic_id": topic.id,
                "topic_name": topic.title,
                "unit_name": unit.title,
                "question_count": question_count,
                "total_marks": total_marks,
                "highest_marks": highest_marks,
                "importance_score": score,
                "priority": priority
            })

    # Sort most important topics first
    topic_analytics.sort(
        key=lambda topic: topic["importance_score"],
        reverse=True
    )

    high_priority_count = sum(
        1 for topic in topic_analytics
        if topic["priority"] == "High"
    )

    medium_priority_count = sum(
        1 for topic in topic_analytics
        if topic["priority"] == "Medium"
    )

    low_priority_count = sum(
        1 for topic in topic_analytics
        if topic["priority"] == "Low"
    )

    return {
        "subject_id": subject_id,
        "total_questions": total_questions,
        "total_marks": total_subject_marks,
        "total_topics": len(topic_analytics),
        "high_priority_count": high_priority_count,
        "medium_priority_count": medium_priority_count,
        "low_priority_count": low_priority_count,
        "topics": topic_analytics
    }

def get_yearly_trends(db: Session, subject_id: int):

    questions = (
        db.query(models.Question)
        .join(models.Topic)
        .join(models.Unit)
        .filter(models.Unit.subject_id == subject_id)
        .all()
    )

    yearly_data = {}
    topic_data = {}

    for question in questions:

        year = question.exam_year
        marks = question.marks or 0
        topic_name = question.topic.title

        # Skip questions without a year
        if year is None:
            continue

        # Year-wise analysis
        if year not in yearly_data:
            yearly_data[year] = {
                "year": year,
                "question_count": 0,
                "total_marks": 0
            }

        yearly_data[year]["question_count"] += 1
        yearly_data[year]["total_marks"] += marks

        # Topic-wise analysis
        if topic_name not in topic_data:
            topic_data[topic_name] = {}

        if year not in topic_data[topic_name]:
            topic_data[topic_name][year] = 0

        topic_data[topic_name][year] += 1

    years = sorted(yearly_data.keys())

    yearly_trends = [
        yearly_data[year]
        for year in years
    ]

    topic_trends = []

    for topic_name, year_counts in topic_data.items():

        topic_trends.append({
            "topic_name": topic_name,
            "total_questions": sum(year_counts.values()),
            "year_counts": {
                str(year): year_counts.get(year, 0)
                for year in years
            }
        })

    topic_trends.sort(
        key=lambda topic: topic["total_questions"],
        reverse=True
    )

    return {
        "subject_id": subject_id,
        "years": years,
        "yearly_trends": yearly_trends,
        "topic_trends": topic_trends
    }