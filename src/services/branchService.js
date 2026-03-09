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

  // Contacts
  getContacts: async branchId => {
    const res = await branchApiClient.get(`/api/branches/branch/${branchId}/contacts`);
    return res.data;
  },

  createContact: async (branchId, data) => {
    const res = await branchApiClient.post(`/api/branches/branch/${branchId}/contacts`, data);
    return res.data;
  },

  updateContact: async (branchId, contactId, data) => {
    const res = await branchApiClient.put(`/api/branches/branch/${branchId}/contacts/${contactId}`, data);
    return res.data;
  },

  deleteContact: async (branchId, contactId) => {
    await branchApiClient.delete(`/api/branches/branch/${branchId}/contacts/${contactId}`);
  },

  // Addresses
  getAddresses: async branchId => {
    const res = await branchApiClient.get(`/api/branches/branch/${branchId}/address`);
    return res.data;
  },

  createAddress: async (branchId, data) => {
    const res = await branchApiClient.post(`/api/branches/branch/${branchId}/address`, data);
    return res.data;
  },

  updateAddress: async (branchId, addressId, data) => {
    const res = await branchApiClient.put(`/api/branches/branch/${branchId}/address/${addressId}`, data);
    return res.data;
  },

  deleteAddress: async (branchId, addressId) => {
    await branchApiClient.delete(`/api/branches/branch/${branchId}/address/${addressId}`);
  },

  // Holidays
  getAllHolidays: async branchId => {
    const res = await branchApiClient.get(`/api/branches/branch/${branchId}/holidays`);
    return res.data;
  },

  createHoliday: async (branchId, data) => {
    const res = await branchApiClient.post(`/api/branches/branch/${branchId}/holiday`, data);
    return res.data;
  },

  updateHoliday: async (branchId, holidayId, data) => {
    const res = await branchApiClient.put(`/api/branches/branch/${branchId}/holiday/${holidayId}`, data);
    return res.data;
  },

  deleteHoliday: async (branchId, holidayId) => {
    await branchApiClient.delete(`/api/branches/branch/${branchId}/holiday/${holidayId}`);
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
