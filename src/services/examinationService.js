import {examApiClient} from './apiClient';

const unwrap = res => {
  const body = res?.data;
  if (body?.success === false) throw new Error(body.message || 'API error');
  return body?.data ?? body;
};

const unwrapList = res => {
  const data = unwrap(res);
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    for (const key of ['content', 'items', 'list', 'records', 'results', 'registrations', 'papers', 'questions', 'sessions']) {
      if (Array.isArray(data[key])) return data[key];
    }
  }
  return [];
};

export const examinationService = {
  // ─── Examinations ────────────────────────────────────────────────────────────

  getExaminationsByOrganization: async (orgId, branchId) => {
    const res = await examApiClient.get(
      `/examinations/organization/${orgId}/branch/${branchId}`,
    );
    return unwrapList(res);
  },

  getExaminationById: async examId => {
    const res = await examApiClient.get(`/examinations/${examId}`);
    return unwrap(res);
  },

  createExamination: async data => {
    const res = await examApiClient.post('/examinations', data);
    return unwrap(res);
  },

  updateExamination: async (examId, data) => {
    const res = await examApiClient.put(`/examinations/${examId}`, data);
    return unwrap(res);
  },

  deleteExamination: async examId => {
    await examApiClient.delete(`/examinations/${examId}`);
  },

  updateExaminationStatus: async (examId, status) => {
    const res = await examApiClient.patch(
      `/examinations/${examId}/status?status=${status}`,
    );
    return unwrap(res);
  },

  // ─── Exam Sessions ───────────────────────────────────────────────────────────

  startExamSession: async payload => {
    const res = await examApiClient.post('/exam-sessions', payload);
    return unwrap(res);
  },

  getSessionsByStudent: async studentId => {
    const res = await examApiClient.get(`/exam-sessions/student/${studentId}`);
    return unwrapList(res);
  },

  saveAnswer: async (sessionId, payload) => {
    const res = await examApiClient.patch(
      `/exam-sessions/${sessionId}/save-answer`,
      payload,
    );
    return unwrap(res);
  },

  submitExamSession: async (sessionId, submissionType = 'manual') => {
    const res = await examApiClient.patch(
      `/exam-sessions/${sessionId}/submit?submissionType=${submissionType}`,
    );
    return unwrap(res);
  },

  // ─── Question Papers ─────────────────────────────────────────────────────────

  getQuestionPapersByOrganization: async (orgId, branchId) => {
    const res = await examApiClient.get(
      `/question-papers/organization/${orgId}/branch/${branchId}`,
    );
    return unwrapList(res);
  },

  getQuestionPapersByExam: async examId => {
    const res = await examApiClient.get(`/question-papers/exam/${examId}`);
    return unwrapList(res);
  },

  getQuestionPaperById: async paperId => {
    const res = await examApiClient.get(`/question-papers/${paperId}`);
    return unwrap(res);
  },

  getPaperItems: async paperId => {
    const res = await examApiClient.get(`/question-papers/${paperId}/items`);
    return unwrapList(res);
  },

  createQuestionPaper: async data => {
    const res = await examApiClient.post('/question-papers', data);
    return unwrap(res);
  },

  updateQuestionPaper: async (paperId, data) => {
    const res = await examApiClient.put(`/question-papers/${paperId}`, data);
    return unwrap(res);
  },

  finalizeQuestionPaper: async (paperId, userId) => {
    const res = await examApiClient.patch(
      `/question-papers/${paperId}/finalize?userId=${userId}`,
    );
    return unwrap(res);
  },

  deleteQuestionPaper: async paperId => {
    await examApiClient.delete(`/question-papers/${paperId}`);
  },

  // ─── Questions ───────────────────────────────────────────────────────────────

  getQuestionWithOptions: async questionId => {
    const res = await examApiClient.get(`/questions/${questionId}/with-options`);
    return unwrap(res);
  },

  getQuestionsByOrgBranch: async (orgId, branchId) => {
    const res = await examApiClient.get(
      `/questions/organization/${orgId}/branch/${branchId}`,
    );
    return unwrapList(res);
  },

  getQuestionsByReviewStatus: async (status, orgId, branchId) => {
    const res = await examApiClient.get(
      `/questions/review-status/${status}/organization/${orgId}/branch/${branchId}`,
    );
    return unwrapList(res);
  },

  createQuestion: async data => {
    const res = await examApiClient.post('/questions/with-options', data);
    return unwrap(res);
  },

  updateQuestion: async (questionId, data) => {
    const res = await examApiClient.put(`/questions/${questionId}/with-options`, data);
    return unwrap(res);
  },

  deleteQuestion: async questionId => {
    await examApiClient.delete(`/questions/${questionId}`);
  },

  approveQuestion: async (questionId, userId) => {
    const res = await examApiClient.patch(
      `/questions/${questionId}/approve?reviewedBy=${userId}`,
    );
    return unwrap(res);
  },

  rejectQuestion: async (questionId, userId, reason) => {
    const res = await examApiClient.patch(
      `/questions/${questionId}/reject?reviewedBy=${userId}&reason=${encodeURIComponent(reason)}`,
    );
    return unwrap(res);
  },

  // ─── Topics & Subtopics ──────────────────────────────────────────────────────

  getTopicsBySubject: async subjectId => {
    const res = await examApiClient.get(`/questions/topics/subject/${subjectId}`);
    return unwrapList(res);
  },

  getSubtopicsByTopic: async topicId => {
    const res = await examApiClient.get(`/questions/subtopics/topic/${topicId}`);
    return unwrapList(res);
  },

  // ─── Paper Items ─────────────────────────────────────────────────────────────

  addItemToPaper: async (paperId, itemData) => {
    const res = await examApiClient.post(`/question-papers/${paperId}/items`, itemData);
    return unwrap(res);
  },

  removeItemFromPaper: async (paperId, itemId) => {
    await examApiClient.delete(`/question-papers/${paperId}/items/${itemId}`);
  },

  // ─── Registrations ───────────────────────────────────────────────────────────

  getRegistrationsByExam: async examId => {
    const res = await examApiClient.get(`/exam-registrations/exam/${examId}`);
    return unwrapList(res);
  },

  getRegistrationsByStudent: async studentId => {
    const res = await examApiClient.get(`/exam-registrations/student/${studentId}`);
    return unwrapList(res);
  },

  registerForExam: async data => {
    const res = await examApiClient.post('/exam-registrations', data);
    return unwrap(res);
  },

  updatePaymentStatus: async (regId, status, reference = '') => {
    const res = await examApiClient.patch(
      `/exam-registrations/${regId}/update-payment-status?status=${status}&reference=${reference}`,
    );
    return unwrap(res);
  },

  cancelRegistration: async (regId, reason) => {
    const res = await examApiClient.patch(
      `/exam-registrations/${regId}/cancel?reason=${encodeURIComponent(reason)}`,
    );
    return unwrap(res);
  },

  // ─── Results ─────────────────────────────────────────────────────────────────

  getAllStudentResults: async examId => {
    const res = await examApiClient.get(`/results/exam/${examId}`);
    return unwrapList(res);
  },

  getStudentResults: async (studentId, status = 'published') => {
    const res = await examApiClient.get(
      `/results/student/${studentId}?status=${status}`,
    );
    return unwrapList(res);
  },

  getExamStatistics: async examId => {
    const res = await examApiClient.get(`/exam-statistics/${examId}`);
    return unwrap(res);
  },
};
