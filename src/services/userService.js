import {userApiClient} from './apiClient';

const unwrap = res => {
  const body = res?.data;
  if (body?.success === false) throw new Error(body.message || 'API error');
  return body?.data ?? body;
};

export const userService = {
  // ─── Current user ────────────────────────────────────────────────────────────

  getMyProfile: async () => {
    const res = await userApiClient.get('/users/me');
    return unwrap(res);
  },

  updateProfile: async data => {
    const res = await userApiClient.put('/users/me', data);
    return unwrap(res);
  },

  getMyEnrollments: async () => {
    const res = await userApiClient.get('/users/me/enrollments');
    return unwrap(res);
  },

  // ─── Staff ───────────────────────────────────────────────────────────────────

  searchStaff: async (orgId, branchId) => {
    const params = {organizationId: orgId, enrollmentType: 'STAFF', status: 'APPROVED'};
    if (branchId) params.branchId = branchId;
    const res = await userApiClient.get('/enrollments/by-status', {params});
    const data = unwrap(res);
    return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
  },

  getStaffById: async staffId => {
    const res = await userApiClient.get(`/users/${staffId}`);
    return unwrap(res);
  },

  updateStaff: async (staffId, data) => {
    const res = await userApiClient.put(`/users/${staffId}`, data);
    return unwrap(res);
  },

  // ─── Students ────────────────────────────────────────────────────────────────

  searchStudents: async (params = {}) => {
    // Use enrollment endpoint (same as staff) to get full user data with names
    const enrollParams = {
      enrollmentType: 'STUDENT',
      status: 'APPROVED',
      ...params,
    };
    const res = await userApiClient.get('/enrollments/by-status', {params: enrollParams});
    const data = unwrap(res);
    return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
  },

  getStudentById: async studentId => {
    const res = await userApiClient.get(`/users/${studentId}`);
    return unwrap(res);
  },

  updateUserStatus: async (userId, status) => {
    const res = await userApiClient.patch(`/users/${userId}/status?status=${status}`, null);
    return unwrap(res);
  },

  // ─── Enrollments / Admissions ────────────────────────────────────────────────

  searchEnrollments: async params => {
    const res = await userApiClient.get('/enrollments/by-status', {params});
    const data = unwrap(res);
    return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
  },

  getPendingEnrollments: async (branchId, page = 0) => {
    const res = await userApiClient.get('/enrollments/pending', {
      params: {branchId, page, size: 50},
    });
    const data = unwrap(res);
    return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
  },

  approveEnrollment: async (enrollmentId, data) => {
    const res = await userApiClient.post(`/enrollments/${enrollmentId}/approve`, data);
    return unwrap(res);
  },

  rejectEnrollment: async (enrollmentId, reason) => {
    const res = await userApiClient.post(`/enrollments/${enrollmentId}/reject`, {reason});
    return unwrap(res);
  },

  updateEnrollmentStatus: async (enrollmentId, status) => {
    const res = await userApiClient.put(`/enrollments/${enrollmentId}`, {status});
    return unwrap(res);
  },
};
