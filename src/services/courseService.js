import {courseApiClient} from './apiClient';

const unwrap = res => {
  const body = res?.data;
  if (body?.success === false) throw new Error(body.message || 'API error');
  return body?.data ?? body;
};

const unwrapList = res => {
  const data = unwrap(res);
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
};

export const courseService = {
  // Courses
  getAllCourses: async () => {
    const res = await courseApiClient.get('/api/courses');
    return unwrapList(res);
  },

  getCourseById: async courseId => {
    const res = await courseApiClient.get(`/api/courses/${courseId}`);
    return unwrap(res);
  },

  searchCourses: async criteria => {
    const res = await courseApiClient.post('/api/courses/searchCourse', criteria);
    return unwrapList(res);
  },

  createCourse: async formData => {
    const res = await courseApiClient.post('/api/courses', formData, {
      headers: {'Content-Type': 'multipart/form-data'},
    });
    return unwrap(res);
  },

  updateCourse: async (id, data) => {
    const res = await courseApiClient.put(`/api/courses/${id}/json`, data, {
      headers: {'Content-Type': 'application/json'},
    });
    return unwrap(res);
  },

  deleteCourse: async courseId => {
    await courseApiClient.delete(`/api/courses/${courseId}`);
  },

  // Subjects
  getCourseSubjects: async courseId => {
    const res = await courseApiClient.get(`/api/courses/${courseId}/courseSubjects`);
    return unwrapList(res);
  },

  getCourseSubjectById: async (courseId, subjectId) => {
    const res = await courseApiClient.get(
      `/api/courses/${courseId}/courseSubjects/${subjectId}`,
    );
    return unwrap(res);
  },

  createCourseSubject: async (courseId, data) => {
    const res = await courseApiClient.post(`/api/courses/${courseId}/courseSubjects`, data);
    return unwrap(res);
  },

  updateCourseSubject: async (courseId, subjectId, data) => {
    const res = await courseApiClient.put(
      `/api/courses/${courseId}/courseSubjects/${subjectId}`,
      data,
    );
    return unwrap(res);
  },

  deleteCourseSubject: async (courseId, subjectId) => {
    await courseApiClient.delete(`/api/courses/${courseId}/courseSubjects/${subjectId}`);
  },

  // Lectures
  getCourseLectures: async (courseId, subjectId) => {
    const res = await courseApiClient.get(
      `/api/courses/${courseId}/courseSubjects/${subjectId}/courseLectures`,
    );
    return unwrapList(res);
  },

  createLecture: async (courseId, subjectId, data) => {
    const res = await courseApiClient.post(
      `/api/courses/${courseId}/courseSubjects/${subjectId}/courseLectures`,
      data,
    );
    return unwrap(res);
  },

  updateLecture: async (courseId, subjectId, lectureId, data) => {
    const res = await courseApiClient.put(
      `/api/courses/${courseId}/courseSubjects/${subjectId}/courseLectures/${lectureId}`,
      data,
    );
    return unwrap(res);
  },

  deleteLecture: async (courseId, subjectId, lectureId) => {
    await courseApiClient.delete(
      `/api/courses/${courseId}/courseSubjects/${subjectId}/courseLectures/${lectureId}`,
    );
  },

  // Schedules
  getCourseSchedules: async (courseId, subjectId) => {
    const res = await courseApiClient.get(
      `/api/courses/${courseId}/courseSubjects/${subjectId}/courseSchedules`,
    );
    return unwrapList(res);
  },

  createSchedule: async (courseId, subjectId, data) => {
    const res = await courseApiClient.post(
      `/api/courses/${courseId}/courseSubjects/${subjectId}/courseSchedules`,
      data,
    );
    return unwrap(res);
  },

  updateSchedule: async (courseId, subjectId, scheduleId, data) => {
    const res = await courseApiClient.put(
      `/api/courses/${courseId}/courseSubjects/${subjectId}/courseSchedules/${scheduleId}`,
      data,
    );
    return unwrap(res);
  },

  deleteSchedule: async (courseId, subjectId, scheduleId) => {
    await courseApiClient.delete(
      `/api/courses/${courseId}/courseSubjects/${subjectId}/courseSchedules/${scheduleId}`,
    );
  },
};
