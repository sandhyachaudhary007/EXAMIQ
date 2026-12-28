export const API_URL =
  import.meta.env.VITE_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

export interface Subject {
  id: number;
  name: string;
  description: string;
  university: string;
  course: string;
  branch: string;
  semester: string;
}

export type TopicProgressStatus =
  | "Not Started"
  | "Learning"
  | "Revised"
  | "Confident";

export interface Topic {
  id: number;
  title: string;
  completed: boolean;
  progress_status: TopicProgressStatus;
  unit_id: number;
}

export interface Unit {
  id: number;
  title: string;
  subject_id: number;
  topics: Topic[];
}

export interface SubjectSyllabus {
  id: number;
  name: string;
  description: string;
  university: string;
  course: string;
  branch: string;
  semester: string;
  units: Unit[];
}

// Get all subjects
export async function fetchSubjects(): Promise<Subject[]> {
  const response = await fetch(`${API_URL}/api/subjects`);

  if (!response.ok) {
    throw new Error("Failed to load subjects");
  }

  return response.json();
}

// Create subject
export async function createSubject(
  name: string,
  description: string,
  meta?: {
    university?: string;
    course?: string;
    branch?: string;
    semester?: string;
  }
): Promise<Subject> {
  const response = await fetch(`${API_URL}/api/subjects`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name,
      description,
      university: meta?.university ?? "",
      course: meta?.course ?? "",
      branch: meta?.branch ?? "",
      semester: meta?.semester ?? "",
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to create subject");
  }

  return response.json();
}

// Delete subject
export async function deleteSubject(
  subjectId: number
): Promise<void> {
  const response = await fetch(
    `${API_URL}/api/subjects/${subjectId}`,
    {
      method: "DELETE",
    }
  );

  if (!response.ok) {
    throw new Error("Failed to delete subject");
  }
}

// Get complete syllabus of a subject
export async function fetchSyllabus(
  subjectId: number
): Promise<SubjectSyllabus> {
  const response = await fetch(
    `${API_URL}/api/subjects/${subjectId}/syllabus`
  );

  if (!response.ok) {
    throw new Error("Failed to load syllabus");
  }

  return response.json();
}

// Create a new unit
export async function createUnit(
  subjectId: number,
  title: string
): Promise<Unit> {
  const response = await fetch(
    `${API_URL}/api/subjects/${subjectId}/units`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title }),
    }
  );

  if (!response.ok) {
    throw new Error("Failed to create unit");
  }

  return response.json();
}

// Delete a unit
export async function deleteUnit(
  unitId: number
): Promise<void> {
  const response = await fetch(
    `${API_URL}/api/units/${unitId}`,
    {
      method: "DELETE",
    }
  );

  if (!response.ok) {
    throw new Error("Failed to delete unit");
  }
}

// Create a topic inside a unit
export async function createTopic(
  unitId: number,
  title: string
): Promise<Topic> {
  const response = await fetch(
    `${API_URL}/api/units/${unitId}/topics`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title }),
    }
  );

  if (!response.ok) {
    throw new Error("Failed to create topic");
  }

  return response.json();
}

// Update topic completion or progress status
export async function updateTopic(
  topicId: number,
  completed: boolean,
  progress_status?: TopicProgressStatus
): Promise<Topic> {
  const response = await fetch(
    `${API_URL}/api/topics/${topicId}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        progress_status !== undefined
          ? { completed, progress_status }
          : { completed }
      ),
    }
  );

  if (!response.ok) {
    throw new Error("Failed to update topic");
  }

  return response.json();
}

// Delete topic
export async function deleteTopic(
  topicId: number
): Promise<void> {
  const response = await fetch(
    `${API_URL}/api/topics/${topicId}`,
    {
      method: "DELETE",
    }
  );

  if (!response.ok) {
    throw new Error("Failed to delete topic");
  }
}

// =========================
// PYQ BANK
// =========================

export interface Question {
  id: number;
  question_text: string;
  exam_year: number;
  marks: number;
  question_type: string;
  topic_id: number;
  solved: boolean;
}

export interface QuestionCreate {
  question_text: string;
  exam_year: number;
  marks: number;
  question_type: string;
}

// Add a question to a topic
export async function createQuestion(
  topicId: number,
  question: QuestionCreate
): Promise<Question> {
  const response = await fetch(
    `${API_URL}/api/topics/${topicId}/questions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(question),
    }
  );

  if (!response.ok) {
    throw new Error("Failed to create question");
  }

  return response.json();
}

// Get all questions of a topic
export async function fetchTopicQuestions(
  topicId: number
): Promise<Question[]> {
  const response = await fetch(
    `${API_URL}/api/topics/${topicId}/questions`
  );

  if (!response.ok) {
    throw new Error("Failed to load topic questions");
  }

  return response.json();
}

// Get questions of a subject with optional filters
export async function fetchSubjectQuestions(
  subjectId: number,
  year?: number,
  marks?: number
): Promise<Question[]> {
  const params = new URLSearchParams();

  if (year !== undefined) {
    params.append("year", String(year));
  }

  if (marks !== undefined) {
    params.append("marks", String(marks));
  }

  const query = params.toString();

  const url =
    `${API_URL}/api/subjects/${subjectId}/questions` +
    (query ? `?${query}` : "");

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Failed to load subject questions");
  }

  return response.json();
}

// Delete a question
export async function deleteQuestion(
  questionId: number
): Promise<void> {
  const response = await fetch(
    `${API_URL}/api/questions/${questionId}`,
    {
      method: "DELETE",
    }
  );

  if (!response.ok) {
    throw new Error("Failed to delete question");
  }
}

export interface TopicAnalytics {
  topic_id: number;
  topic_name: string;
  unit_name: string;
  question_count: number;
  total_marks: number;
  highest_marks: number;
  importance_score: number;
  priority: string;
}

export interface SubjectAnalytics {
  subject_id: number;
  total_questions: number;
  total_marks: number;
  total_topics: number;
  high_priority_count: number;
  medium_priority_count: number;
  low_priority_count: number;
  topics: TopicAnalytics[];
}

export async function fetchSubjectAnalytics(
  subjectId: number
): Promise<SubjectAnalytics> {
  const response = await fetch(
    `${API_URL}/api/subjects/${subjectId}/analytics`
  );

  if (!response.ok) {
    throw new Error("Failed to load analytics");
  }

  return response.json();
}

export interface YearlyTrend {
  year: number;
  question_count: number;
  total_marks: number;
}

export interface TopicTrend {
  topic_name: string;
  total_questions: number;
  year_counts: Record<string, number>;
}

export interface SubjectTrends {
  subject_id: number;
  years: number[];
  yearly_trends: YearlyTrend[];
  topic_trends: TopicTrend[];
}

export async function fetchSubjectTrends(
  subjectId: number
): Promise<SubjectTrends> {
  const response = await fetch(
    `${API_URL}/api/subjects/${subjectId}/trends`
  );

  if (!response.ok) {
    throw new Error("Failed to load exam trends");
  }

  return response.json();
}

export async function updateQuestion(
  questionId: number,
  payload:
    | boolean
    | {
        solved?: boolean;
        question_text?: string;
        exam_year?: number;
        marks?: number;
        question_type?: string;
      }
): Promise<Question> {
  const body = typeof payload === "boolean" ? { solved: payload } : payload;
  const response = await fetch(
    `${API_URL}/api/questions/${questionId}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );

  if (!response.ok) {
    throw new Error("Failed to update question");
  }

  return response.json();
}

// =========================
// PDF EXAM ANALYZER & PAPER VAULT
// =========================

export type PriorityBucket = "Must Do" | "Practise More" | "Revise Later";

export interface PdfKeyTopic {
  keyword: string;
  mentions: number;
  relevance: number;
}

export interface AnalyzedPdfQuestion {
  id: number;
  question_text: string;
  marks: number;
  question_type: string;
  exam_year: number;
  source_file: string;
  priority: "High" | "Medium" | "Low";
  study_bucket: PriorityBucket;
  priority_score: number;
  repeat_count: number;
  similar_years: number[];
  group_id: number;
  similar_variations: string[];
  is_duplicate: boolean;
  duplicate_source: string | null;
  matched_topic_id: number | null;
  matched_topic_name: string | null;
  reason: string;
}

export interface RevisionPlanPhase {
  phase: string;
  bucket: PriorityBucket;
  count: number;
  advice: string;
  top_questions: string[];
}

export interface PdfAnalysisResult {
  filenames: string[];
  file_count: number;
  page_count: number;
  word_count: number;
  detected_year: number;
  document_mode: string;
  total_questions: number;
  must_study_count: number;
  study_next_count: number;
  lower_priority_count: number;
  repeated_patterns_count: number;
  duplicate_count: number;
  key_topics: PdfKeyTopic[];
  revision_plan: RevisionPlanPhase[];
  questions: AnalyzedPdfQuestion[];
}

export async function analyzePdfs(
  files: File[],
  options?: {
    subjectId?: number;
    university?: string;
    course?: string;
    branch?: string;
    semester?: string;
    examYear?: number;
  }
): Promise<PdfAnalysisResult> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }
  if (options?.subjectId !== undefined) {
    formData.append("subject_id", String(options.subjectId));
  }
  if (options?.university) formData.append("university", options.university);
  if (options?.course) formData.append("course", options.course);
  if (options?.branch) formData.append("branch", options.branch);
  if (options?.semester) formData.append("semester", options.semester);
  if (options?.examYear) formData.append("exam_year", String(options.examYear));

  const response = await fetch(`${API_URL}/api/analyze-pdfs`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    let detail = "Failed to analyze PDFs.";
    try {
      const err = await response.json();
      if (err?.detail) detail = err.detail;
    } catch {
      // keep default error message
    }
    throw new Error(detail);
  }

  return response.json();
}

export interface UploadedPaper {
  id: number;
  filename: string;
  university: string;
  course: string;
  branch: string;
  semester: string;
  subject_name: string;
  subject_id: number | null;
  exam_year: number;
  page_count: number;
  question_count: number;
  is_shared_in_pool: boolean;
  shared_by: string;
  created_at: string;
}

export async function fetchPapers(filters?: {
  university?: string;
  course?: string;
  branch?: string;
  semester?: string;
  subjectId?: number;
  year?: number;
}): Promise<UploadedPaper[]> {
  const params = new URLSearchParams();
  if (filters?.university) params.append("university", filters.university);
  if (filters?.course) params.append("course", filters.course);
  if (filters?.branch) params.append("branch", filters.branch);
  if (filters?.semester) params.append("semester", filters.semester);
  if (filters?.subjectId !== undefined) params.append("subject_id", String(filters.subjectId));
  if (filters?.year !== undefined) params.append("year", String(filters.year));
  const q = params.toString();
  const res = await fetch(`${API_URL}/api/papers${q ? `?${q}` : ""}`);
  if (!res.ok) throw new Error("Failed to load Saved Papers");
  return res.json();
}

export async function deletePaper(paperId: number): Promise<void> {
  const res = await fetch(`${API_URL}/api/papers/${paperId}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete paper");
}

export interface AskPapersCitation {
  score: number;
  source: string;
  snippet: string;
  kind: string;
}

export interface AskPapersResponse {
  answer: string;
  citations: AskPapersCitation[];
}

export async function askMyPapers(
  query: string,
  subjectId?: number
): Promise<AskPapersResponse> {
  const res = await fetch(`${API_URL}/api/ask-papers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, subject_id: subjectId }),
  });
  if (!res.ok) throw new Error("Failed to query your papers");
  return res.json();
}

export interface AnswerCoachResponse {
  target_marks: number;
  question_type: string;
  word_limit: string;
  time_budget: string;
  outline: string[];
  tip: string;
}

export async function fetchAnswerCoach(
  questionText: string,
  marks: number,
  questionType: string
): Promise<AnswerCoachResponse> {
  const res = await fetch(`${API_URL}/api/answer-coach`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question_text: questionText,
      marks,
      question_type: questionType,
    }),
  });
  if (!res.ok) throw new Error("Failed to generate answer outline");
  return res.json();
}

export interface MockPaperQuestion {
  id: number;
  question_text: string;
  marks: number;
  question_type: string;
  exam_year: number;
  topic_name: string;
}

export interface MockPaperResponse {
  subject_name: string;
  university: string;
  course_info: string;
  target_marks: number;
  actual_marks: number;
  duration_minutes: number;
  sections: { title: string; questions: MockPaperQuestion[] }[];
}

export async function generateMockPaper(
  subjectId: number,
  university: string,
  totalMarks = 70
): Promise<MockPaperResponse> {
  const res = await fetch(`${API_URL}/api/mock-paper`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      subject_id: subjectId,
      university,
      total_marks: totalMarks,
    }),
  });
  if (!res.ok) throw new Error("Failed to generate mock paper");
  return res.json();
}

export interface GradedMockItem {
  id: number;
  awarded_marks: number;
  max_marks: number;
  feedback: string;
  status: "Strong" | "Good Start" | "Needs Work";
}

export interface GradeMockPaperResponse {
  total_awarded: number;
  total_max: number;
  percentage: number;
  weak_topics: string[];
  items: GradedMockItem[];
}

export async function gradeMockPaper(
  items: {
    id: number;
    question_text: string;
    marks: number;
    topic_name: string;
    student_answer: string;
  }[]
): Promise<GradeMockPaperResponse> {
  const res = await fetch(`${API_URL}/api/grade-mock-paper`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });
  if (!res.ok) throw new Error("Failed to grade mock paper");
  return res.json();
}