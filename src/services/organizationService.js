import {organizationApiClient} from './apiClient';

export const organizationService = {
  getProfile: async orgId => {
    const res = await organizationApiClient.get(`/api/organizations/${orgId}`);
    return res.data;
  },

  updateProfile: async (orgId, data) => {
    const res = await organizationApiClient.put(`/api/organizations/${orgId}`, data);
    return res.data;
  },

  // Addresses
  getAddresses: async orgId => {
    const res = await organizationApiClient.get(`/api/organizations/${orgId}/addresses`);
    return res.data;
  },

  createAddress: async (orgId, data) => {
    const res = await organizationApiClient.post(`/api/organizations/${orgId}/addresses`, data);
    return res.data;
  },

  updateAddress: async (orgId, addressId, data) => {
    const res = await organizationApiClient.put(
      `/api/organizations/${orgId}/addresses/${addressId}`,
      data,
    );
    return res.data;
  },

  deleteAddress: async (orgId, addressId) => {
    await organizationApiClient.delete(`/api/organizations/${orgId}/addresses/${addressId}`);
  },

  // Contacts
  getContacts: async orgId => {
    const res = await organizationApiClient.get(`/api/organizations/${orgId}/contacts`);
    return res.data;
  },

  createContact: async (orgId, data) => {
    const res = await organizationApiClient.post(`/api/organizations/${orgId}/contacts`, data);
    return res.data;
  },

  updateContact: async (orgId, contactId, data) => {
    const res = await organizationApiClient.put(
      `/api/organizations/${orgId}/contacts/${contactId}`,
      data,
    );
    return res.data;
  },

  deleteContact: async (orgId, contactId) => {
    await organizationApiClient.delete(`/api/organizations/${orgId}/contacts/${contactId}`);
  },
};
