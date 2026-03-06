/**
 * Role utility helpers — mirrors the web app's Keycloak role logic.
 * Roles come from realm_access.roles in the Keycloak JWT.
 */

export const ROLES = {
  ORG_ADMIN: 'ORG_ADMIN',
  BRANCH_MANAGER: 'BRANCH_MANAGER',
  TEACHER: 'TEACHER',
  STUDENT: 'STUDENT',
  STAFF: 'STAFF',
  ACCOUNTANT: 'ACCOUNTANT',
  LIBRARIAN: 'LIBRARIAN',
};

/**
 * Extract realm roles from decoded JWT payload.
 */
export const getRolesFromPayload = payload => {
  if (!payload) return [];
  return payload.realm_access?.roles || [];
};

export const hasRole = (roles, role) => Array.isArray(roles) && roles.includes(role);

export const isOrgAdmin = roles =>
  hasRole(roles, ROLES.ORG_ADMIN) ||
  hasRole(roles, 'org:write') ||
  hasRole(roles, 'branch:write');

export const isBranchManager = roles =>
  hasRole(roles, ROLES.BRANCH_MANAGER) ||
  hasRole(roles, 'branch:read');

export const isTeacher = roles => hasRole(roles, ROLES.TEACHER);

export const isStudent = roles =>
  hasRole(roles, ROLES.STUDENT) ||
  hasRole(roles, 'student-login') ||
  hasRole(roles, 'student:read:self');

/**
 * Returns a simplified role string used for navigation decisions.
 * Priority: ORG_ADMIN > BRANCH_MANAGER > TEACHER > STUDENT
 */
export const getPrimaryRole = roles => {
  if (isOrgAdmin(roles)) return 'ORG_ADMIN';
  if (isBranchManager(roles)) return 'BRANCH_MANAGER';
  if (isTeacher(roles)) return 'TEACHER';
  if (isStudent(roles)) return 'STUDENT';
  return 'STUDENT'; // default fallback
};

/**
 * Extract orgId from the Keycloak token's organization claim.
 * Note: orgId is typically not in the JWT — use userService.getProfile() after login.
 */
export const getOrgIdFromPayload = payload => {
  if (!payload) return null;
  return payload.orgId || payload.org_id || payload.organizationId || null;
};

/**
 * Extract branchId from token for non-admin users.
 */
export const getBranchIdFromPayload = (payload, roles) => {
  if (isOrgAdmin(roles)) return null;
  return payload?.['branch-id'] || null;
};
