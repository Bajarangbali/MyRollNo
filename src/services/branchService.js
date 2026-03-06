import {branchApiClient} from './apiClient';

export const branchService = {
  // Branch Hub — list all branches for an org
  searchBranches: async orgId => {
    const res = await branchApiClient.post(
      '/api/branches/searchBranch',
      {organizationId: orgId},
    );
    return res.data;
  },

  getBranchProfile: async branchId => {
    const res = await branchApiClient.get(`/api/branches/${branchId}`);
    return res.data;
  },

  updateBranch: async (branchId, data) => {
    const res = await branchApiClient.put(`/api/branches/${branchId}`, data);
    return res.data;
  },

  createBranch: async data => {
    const res = await branchApiClient.post('/api/branches', data);
    return res.data;
  },

  // Staff (via branch service)
  getBranchStaff: async branchId => {
    const res = await branchApiClient.get(`/api/branch/${branchId}/staff`);
    return res.data;
  },

  getStaffById: async (branchId, staffId) => {
    const res = await branchApiClient.get(`/api/branch/${branchId}/staff/${staffId}`);
    return res.data;
  },

  updateBranchStaff: async (branchId, staffId, data) => {
    const res = await branchApiClient.put(`/api/branch/${branchId}/staff/${staffId}`, data);
    return res.data;
  },
};
