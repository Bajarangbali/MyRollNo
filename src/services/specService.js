import {specApiClient} from './apiClient';

export const specService = {
  async fetchConfigOptions({configType = '', assoConfigCode = '', ShortDesc = '', tenantId = ''}) {
    try {
      const res = await specApiClient.get('/spec/v1/configs', {
        params: {
          ...(configType && {configType}),
          ...(assoConfigCode && {assoConfigCode}),
          ...(ShortDesc && {ShortDesc}),
          ...(tenantId && {tenantId}),
        },
      });
      return res.data?.data || [];
    } catch {
      return [];
    }
  },
};
