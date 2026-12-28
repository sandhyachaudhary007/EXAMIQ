import io
import os
import sys
import unittest

import pymupdf
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import main  # noqa: E402


def make_pdf_bytes(text: str) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


class ExamIQIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(main.app)

    def test_health_and_crud_with_duplicate_prevention(self) -> None:
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "healthy")

        # Create subject
        sub_res = self.client.post(
            "/api/subjects",
            json={"name": "Test OS Subject", "description": "Automated test"},
        )
        self.assertEqual(sub_res.status_code, 201)
        subject_id = sub_res.json()["id"]

        try:
            # Create unit & topic
            unit_res = self.client.post(
                f"/api/subjects/{subject_id}/units",
                json={"title": "Unit 1: Memory"},
            )
            self.assertEqual(unit_res.status_code, 201)
            unit_id = unit_res.json()["id"]

            topic_res = self.client.post(
                f"/api/units/{unit_id}/topics",
                json={"title": "Virtual Memory Paging"},
            )
            self.assertEqual(topic_res.status_code, 201)
            topic_id = topic_res.json()["id"]

            # Create question
            q_payload = {
                "question_text": "Explain virtual memory paging and page replacement algorithms.",
                "exam_year": 2024,
                "marks": 10,
                "question_type": "Theory",
            }
            q_res = self.client.post(f"/api/topics/{topic_id}/questions", json=q_payload)
            self.assertEqual(q_res.status_code, 201)

            # Duplicate prevention check (409)
            dup_res = self.client.post(f"/api/topics/{topic_id}/questions", json=q_payload)
            self.assertEqual(dup_res.status_code, 409)

            # Multi-PDF upload & smart analysis
            pdf1 = make_pdf_bytes(
                "Semester Exam 2024\n"
                "Q1. Explain virtual memory paging and page replacement algorithms. [10 marks]\n"
                "Q2. Define thrashing in operating systems. [2 marks]"
            )
            pdf2 = make_pdf_bytes(
                "Semester Exam 2025\n"
                "Q1. Explain virtual memory paging and page replacement algorithms in detail. [10 marks]\n"
                "Q2. Compare contiguous and linked file allocation. [5 marks]"
            )

            analyze_res = self.client.post(
                "/api/analyze-pdfs",
                data={"subject_id": str(subject_id)},
                files=[
                    ("files", ("os_2024.pdf", io.BytesIO(pdf1), "application/pdf")),
                    ("files", ("os_2025.pdf", io.BytesIO(pdf2), "application/pdf")),
                ],
            )
            self.assertEqual(analyze_res.status_code, 200)
            body = analyze_res.json()

            self.assertEqual(body["file_count"], 2)
            self.assertGreaterEqual(body["total_questions"], 3)
            self.assertGreaterEqual(body["repeated_patterns_count"], 1)
            self.assertGreaterEqual(body["duplicate_count"], 1)
            self.assertEqual(len(body["revision_plan"]), 3)
            self.assertEqual(body["revision_plan"][0]["bucket"], "🔴 Must Do")

            # Topic progress status update
            tp_res = self.client.patch(
                f"/api/topics/{topic_id}",
                json={"progress_status": "Revised"},
            )
            self.assertEqual(tp_res.status_code, 200)
            self.assertEqual(tp_res.json()["progress_status"], "Revised")
            self.assertTrue(tp_res.json()["completed"])

            # Paper Vault & Class Pool
            papers_res = self.client.get(f"/api/papers?subject_id={subject_id}")
            self.assertEqual(papers_res.status_code, 200)
            papers = papers_res.json()
            self.assertEqual(len(papers), 2)
            share_res = self.client.post(f"/api/papers/{papers[0]['id']}/share")
            self.assertEqual(share_res.status_code, 200)
            self.assertTrue(share_res.json()["is_shared_in_pool"])

            # Ask My Papers
            ask_res = self.client.post(
                "/api/ask-papers",
                json={"query": "virtual memory paging", "subject_id": subject_id},
            )
            self.assertEqual(ask_res.status_code, 200)
            self.assertGreaterEqual(len(ask_res.json()["citations"]), 1)

            # Answer Coach
            coach_res = self.client.post(
                "/api/answer-coach",
                json={
                    "question_text": "Explain virtual memory paging.",
                    "marks": 10,
                    "question_type": "Long answer",
                },
            )
            self.assertEqual(coach_res.status_code, 200)
            self.assertEqual(coach_res.json()["target_marks"], 10)

            # Mock Paper
            mock_res = self.client.post(
                "/api/mock-paper",
                json={"subject_id": subject_id, "university": "KTU", "total_marks": 70},
            )
            self.assertEqual(mock_res.status_code, 200)
            self.assertGreaterEqual(len(mock_res.json()["sections"]), 1)

            # Clean up uploaded papers
            for p in papers:
                self.client.delete(f"/api/papers/{p['id']}")

            # Analytics & trends
            an_res = self.client.get(f"/api/subjects/{subject_id}/analytics")
            self.assertEqual(an_res.status_code, 200)
            self.assertEqual(an_res.json()["total_questions"], 1)

            tr_res = self.client.get(f"/api/subjects/{subject_id}/trends")
            self.assertEqual(tr_res.status_code, 200)
            self.assertEqual(tr_res.json()["years"], [2024])
        finally:
            self.client.delete(f"/api/subjects/{subject_id}")


if __name__ == "__main__":
    unittest.main()
