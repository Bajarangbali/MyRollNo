import {reportApiClient} from './apiClient';

/**
 * Execute dashboard summary report
 * POST /execute/2
 * Returns: { data: [{ total_students, total_branch_heads, total_teachers, total_staff }] }
 */
const executeDashboardReport = async (organizationId, branchId) => {
  const response = await reportApiClient.post(
    '/execute/2',
    {
      p_organization_id: organizationId,
      p_branch_id: branchId || null,
    },
    {headers: {'X-User-Id': 'user'}},
  );
  return response.data;
};

export const reportService = {executeDashboardReport};
