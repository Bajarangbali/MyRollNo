/**
 * JWT Token Utility Functions
 * Helper functions for working with JWT tokens
 */

/**
 * Decode JWT token payload
 * @param {string} token - JWT token
 * @returns {Object|null} Decoded token payload or null if invalid
 */
export const decodeJWT = token => {
  try {
    if (!token) return null;

    // JWT tokens have 3 parts: header.payload.signature
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    // Decode the payload (second part)
    const payload = parts[1];
    const decoded = JSON.parse(atob(payload));

    return decoded;
  } catch (error) {
    console.error('Error decoding JWT token:', error);
    return null;
  }
};

/**
 * Check if JWT token is expired
 * @param {string} token - JWT token
 * @returns {boolean} True if token is expired, false otherwise
 */
export const isTokenExpired = token => {
  try {
    if (!token) return true;

    const payload = decodeJWT(token);
    if (!payload || !payload.exp) return true;

    // exp is in seconds, Date.now() is in milliseconds
    const currentTime = Date.now() / 1000;
    return payload.exp < currentTime;
  } catch (error) {
    console.error('Error checking token expiry:', error);
    return true;
  }
};

/**
 * Get user ID from Keycloak JWT token
 * @param {string} token - JWT token
 * @returns {string|null} User ID (sub claim) or null if not found
 */
export const getUserIdFromToken = token => {
  try {
    const payload = decodeJWT(token);
    return payload?.sub || null;
  } catch (error) {
    console.error('Error extracting user ID from token:', error);
    return null;
  }
};

/**
 * Get user email from JWT token
 * @param {string} token - JWT token
 * @returns {string|null} User email or null if not found
 */
export const getEmailFromToken = token => {
  try {
    const payload = decodeJWT(token);
    return payload?.email || null;
  } catch (error) {
    console.error('Error extracting email from token:', error);
    return null;
  }
};

/**
 * Get user roles from Keycloak JWT token
 * @param {string} token - JWT token
 * @returns {Array<string>} Array of user roles
 */
export const getRolesFromToken = token => {
  try {
    const payload = decodeJWT(token);

    // Keycloak stores roles in different locations depending on configuration
    // Check realm_access first, then resource_access
    const realmRoles = payload?.realm_access?.roles || [];
    const resourceRoles = [];

    if (payload?.resource_access) {
      Object.values(payload.resource_access).forEach(resource => {
        if (resource.roles) {
          resourceRoles.push(...resource.roles);
        }
      });
    }

    return [...new Set([...realmRoles, ...resourceRoles])]; // Remove duplicates
  } catch (error) {
    console.error('Error extracting roles from token:', error);
    return [];
  }
};

/**
 * Get token expiration time
 * @param {string} token - JWT token
 * @returns {number|null} Expiration timestamp (in milliseconds) or null if not found
 */
export const getTokenExpiration = token => {
  try {
    const payload = decodeJWT(token);
    if (!payload?.exp) return null;

    // Convert from seconds to milliseconds
    return payload.exp * 1000;
  } catch (error) {
    console.error('Error getting token expiration:', error);
    return null;
  }
};

/**
 * Get time until token expires
 * @param {string} token - JWT token
 * @returns {number} Time in milliseconds until expiration (0 if already expired)
 */
export const getTimeUntilExpiration = token => {
  try {
    const expiration = getTokenExpiration(token);
    if (!expiration) return 0;

    const timeRemaining = expiration - Date.now();
    return Math.max(0, timeRemaining);
  } catch (error) {
    console.error('Error calculating time until expiration:', error);
    return 0;
  }
};

/**
 * Check if token needs refresh (expires in less than 5 minutes)
 * @param {string} token - JWT token
 * @returns {boolean} True if token should be refreshed
 */
export const shouldRefreshToken = token => {
  try {
    const timeRemaining = getTimeUntilExpiration(token);
    const FIVE_MINUTES = 5 * 60 * 1000; // 5 minutes in milliseconds

    return timeRemaining < FIVE_MINUTES;
  } catch (error) {
    console.error('Error checking if token should refresh:', error);
    return true; // Refresh to be safe
  }
};
