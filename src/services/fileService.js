import {fileApiClient} from './apiClient';

export const fileService = {
  fetchDocuments: async filters => {
    const res = await fileApiClient.get('/api/documents', {params: filters});
    return res.data || [];
  },

  getDocument: async (docId, orgId) => {
    const res = await fileApiClient.get(`/api/documents/${docId}`, {params: {orgId}});
    return res.data;
  },

  uploadDocument: async (fileData, metaData) => {
    const formData = new FormData();
    formData.append('file', fileData);
    Object.entries(metaData).forEach(([key, value]) => {
      if (value != null) formData.append(key, String(value));
    });
    const res = await fileApiClient.post('/api/documents', formData, {
      headers: {'Content-Type': 'multipart/form-data'},
    });
    return res.data;
  },

  updateDocument: async (docId, metaData, orgId) => {
    const res = await fileApiClient.put(`/api/documents/${docId}`, metaData, {
      params: {orgId},
    });
    return res.data;
  },

  deleteDocument: async (docId, orgId) => {
    await fileApiClient.delete(`/api/documents/${docId}`, {params: {orgId}});
  },

  searchDocuments: async searchRequest => {
    const res = await fileApiClient.post('/api/documentsWithPagination', searchRequest);
    return res.data;
  },

  getDocumentContent: async (docId, orgId) => {
    const res = await fileApiClient.get(`/api/documents/${docId}/documentContentsPreview`, {
      params: {orgId},
      responseType: 'text',  // ensure we get raw string, not auto-parsed JSON
    });
    return res.data; // base64 string
  },

  uploadDocumentWithContent: async (file, metaData) => {
    // Step 1: create doc metadata
    const metaRes = await fileApiClient.post('/api/documents', metaData, {
      headers: {'Content-Type': 'application/json'},
    });
    const created = metaRes.data;
    const orgId = metaData.orgId;

    // Step 2: upload file content
    const formData = new FormData();
    formData.append('file', file);
    await fileApiClient.post(
      `/api/documents/${created.docId}/documentContents`,
      formData,
      {
        params: {orgId},
        headers: {'Content-Type': 'multipart/form-data'},
      },
    );
    return created;
  },
};
