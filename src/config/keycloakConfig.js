/**
 * Keycloak PKCE Configuration for MyRollNo Mobile App
 *
 * QA:   keycloak.aswathinstitute.com
 * PROD: keycloak.aswathcyber.com
 *
 * Ensure a mobile client is configured in Keycloak:
 *   Client ID: myrollno-mobile  (or myrollno-erp-web if sharing)
 *   Access Type: public
 *   Standard Flow: ON
 *   PKCE: S256
 *   Redirect URI: myrollno://auth
 */

// Toggle between environments: 'qa' | 'production'
export const ACTIVE_ENV = 'qa';

const KEYCLOAK_REALM = 'my-roll-no';

const ENVS = {
  qa: {
    keycloakBase: 'https://keycloak.aswathinstitute.com',
    clientId: 'myrollno-erp-web',
  },
  production: {
    keycloakBase: 'https://keycloak.aswathcyber.com',
    clientId: 'myrollno-erp-web',
  },
};

const env = ENVS[ACTIVE_ENV];
const REALM_BASE = `${env.keycloakBase}/realms/${KEYCLOAK_REALM}`;

const SERVICE_CONFIG = {
  authorizationEndpoint: `${REALM_BASE}/protocol/openid-connect/auth`,
  tokenEndpoint: `${REALM_BASE}/protocol/openid-connect/token`,
  revocationEndpoint: `${REALM_BASE}/protocol/openid-connect/revoke`,
};

export const KEYCLOAK_AUTH_CONFIG = {
  issuer: REALM_BASE,
  clientId: env.clientId,
  redirectUrl: 'myrollno://auth',
  scopes: ['openid', 'profile', 'email'],
  serviceConfiguration: SERVICE_CONFIG,
  additionalParameters: {},
  usePKCE: true,
};

export const KEYCLOAK_LOGOUT_URL = `${REALM_BASE}/protocol/openid-connect/logout`;

export const KEYCLOAK_REFRESH_CONFIG = {
  issuer: REALM_BASE,
  clientId: env.clientId,
  redirectUrl: 'myrollno://auth',
  scopes: ['openid', 'profile', 'email'],
  serviceConfiguration: SERVICE_CONFIG,
};
