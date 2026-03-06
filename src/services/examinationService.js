import {examApiClient} from './apiClient';

const unwrap = res => {
  const body = res?.data;
  if (body?.success === false) throw new Error(body.message || 'API error');
  return body?.data ?? body;
};

const unwrapList = res => {
  const data = unwrap(res);
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
};

export const examinationService = {
  // Examinations
  getExaminationsByOrganization: async (orgId, branchId) => {
    const res = await examApiClient.get(
      `/examinations/organization/${orgId}/branch/${branchId}`,
    );
    return unwrapList(res);
  },

  getAllExaminations: async params => {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') query.append(k, String(v));
      });
    }
    const url = query.toString() ? `/examinations?${query}` : '/examinations';
    const res = await examApiClient.get(url);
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
    const res = await examApiClient.patch(`/examinations/${examId}/status?status=${status}`);
    return unwrap(res);
  },

  // Student exam session
  getStudentExamSession: async examId => {
    const res = await examApiClient.get(`/examinations/${examId}/student-session`);
    return unwrap(res);
  },

  startExam: async examId => {
    const res = await examApiClient.post(`/examinations/${examId}/start`);
    return unwrap(res);
  },

  submitAnswer: async (examId, data) => {
    const res = await examApiClient.post(`/examinations/${examId}/answers`, data);
    return unwrap(res);
  },

  submitExam: async (examId, data) => {
    const res = await examApiClient.post(`/examinations/${examId}/submit`, data);
    return unwrap(res);
  },

  // Question papers
  getAllQuestionPapers: async params => {
    const res = await examApiClient.get('/question-papers', {params});
    return unwrapList(res);
  },

  getQuestionPapersByOrganization: async (orgId, branchId) => {
    const res = await examApiClient.get(
      `/question-papers/organization/${orgId}/branch/${branchId}`,
    );
    return unwrapList(res);
  },

  getQuestionPaperById: async paperId => {
    const res = await examApiClient.get(`/question-papers/${paperId}`);
    return unwrap(res);
  },

  createQuestionPaper: async data => {
    const res = await examApiClient.post('/question-papers', data);
    return unwrap(res);
  },

  updateQuestionPaper: async (paperId, data) => {
    const res = await examApiClient.put(`/question-papers/${paperId}`, data);
    return unwrap(res);
  },

  deleteQuestionPaper: async paperId => {
    await examApiClient.delete(`/question-papers/${paperId}`);
  },

  // Questions (question bank)
  getQuestions: async params => {
    const res = await examApiClient.get('/questions', {params});
    return unwrapList(res);
  },

  getQuestionsByPaper: async paperId => {
    const res = await examApiClient.get(`/question-papers/${paperId}/questions`);
    return unwrapList(res);
  },

  createQuestion: async data => {
    const res = await examApiClient.post('/questions', data);
    return unwrap(res);
  },

  updateQuestion: async (questionId, data) => {
    const res = await examApiClient.put(`/questions/${questionId}`, data);
    return unwrap(res);
  },

  deleteQuestion: async questionId => {
    await examApiClient.delete(`/questions/${questionId}`);
  },

  // Registrations
  getRegistrations: async params => {
    const res = await examApiClient.get('/registrations', {params});
    return unwrapList(res);
  },

  getRegistrationsByExam: async examId => {
    const res = await examApiClient.get(`/registrations/examination/${examId}`);
    return unwrapList(res);
  },

  registerForExam: async data => {
    const res = await examApiClient.post('/registrations', data);
    return unwrap(res);
  },

  updateRegistrationStatus: async (registrationId, status) => {
    const res = await examApiClient.patch(`/registrations/${registrationId}/status`, {status});
    return unwrap(res);
  },

  // Results
  getResults: async params => {
    const res = await examApiClient.get('/results', {params});
    return unwrapList(res);
  },

  getResultsByExam: async examId => {
    const res = await examApiClient.get(`/results/examination/${examId}`);
    return unwrapList(res);
  },

  getResultByExamAndStudent: async (examId, studentId) => {
    const res = await examApiClient.get(`/results/exam/${examId}/student/${studentId}`);
    return unwrap(res);
  },

  // Subscriptions
  getSubscriptions: async params => {
    const res = await examApiClient.get('/subscriptions', {params});
    return unwrapList(res);
  },

  createSubscription: async data => {
    const res = await examApiClient.post('/subscriptions', data);
    return unwrap(res);
  },

  updateSubscription: async (subId, data) => {
    const res = await examApiClient.put(`/subscriptions/${subId}`, data);
    return unwrap(res);
  },
};
