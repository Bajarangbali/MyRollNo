/**
 * Authentication Service — Keycloak PKCE via WebView
 * Uses fetch() for token exchange instead of react-native-app-auth.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {KEYCLOAK_AUTH_CONFIG} from '../config/keycloakConfig';
import {SERVICE_URLS} from '../constants/api';
import {decodeJWT} from '../utils/tokenUtils';
import {getRolesFromPayload} from '../utils/roleUtils';
import {generateCodeVerifier, generateCodeChallenge} from '../utils/pkce';

const AUTH_KEYS = ['access_token', 'refresh_token', 'user_data'];
const {serviceConfiguration, clientId, redirectUrl, scopes} = KEYCLOAK_AUTH_CONFIG;

class AuthService {
  /**
   * Build the Keycloak authorization URL with PKCE params.
   * Call this before showing the WebView.
   */
  async buildAuthUrl() {
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = await generateCodeChallenge(codeVerifier);
    const state = generateCodeVerifier();

    await AsyncStorage.multiSet([
      ['pkce_code_verifier', codeVerifier],
      ['pkce_state', state],
    ]);

    const params = [
      ['response_type', 'code'],
      ['client_id', clientId],
      ['redirect_uri', redirectUrl],
      ['scope', scopes.join(' ')],
      ['state', state],
      ['code_challenge', codeChallenge],
      ['code_challenge_method', 'S256'],
    ]
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');

    return `${serviceConfiguration.authorizationEndpoint}?${params}`;
  }

  /**
   * Exchange authorization code for tokens.
   */
  async exchangeCodeForTokens(code) {
    const codeVerifier = await AsyncStorage.getItem('pkce_code_verifier');

    const body = [
      ['grant_type', 'authorization_code'],
      ['client_id', clientId],
      ['redirect_uri', redirectUrl],
      ['code', code],
      ['code_verifier', codeVerifier],
    ]
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');

    const response = await fetch(serviceConfiguration.tokenEndpoint, {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Token exchange failed (${response.status}): ${text}`);
    }

    const tokens = await response.json();
    return await this._processTokens(tokens);
  }

  /**
   * Refresh the current access token using the stored refresh token.
   */
  async refreshAccessToken() {
    const storedRefreshToken = await AsyncStorage.getItem('refresh_token');
    if (!storedRefreshToken) throw new Error('No refresh token stored');

    const body = [
      ['grant_type', 'refresh_token'],
      ['client_id', clientId],
      ['refresh_token', storedRefreshToken],
    ]
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');

    const response = await fetch(serviceConfiguration.tokenEndpoint, {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body,
    });

    if (!response.ok) throw new Error('Token refresh failed');
    const tokens = await response.json();
    return await this._processTokens(tokens);
  }

  /**
   * Revoke the Keycloak session server-side, then clear local storage.
   */
  async logout() {
    try {
      const refreshToken = await AsyncStorage.getItem('refresh_token');
      if (refreshToken) {
        const body = [
          ['client_id', clientId],
          ['refresh_token', refreshToken],
        ]
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
          .join('&');
        // Best-effort — don't block logout if the network call fails
        await fetch(serviceConfiguration.revocationEndpoint, {
          method: 'POST',
          headers: {'Content-Type': 'application/x-www-form-urlencoded'},
          body,
        }).catch(() => {});
      }
    } catch {}
    try {
      await AsyncStorage.multiRemove([
        ...AUTH_KEYS,
        'pkce_code_verifier',
        'pkce_state',
      ]);
    } catch {}
  }

  /**
   * Read stored auth data from AsyncStorage.
   */
  async getStoredAuth() {
    try {
      const values = await AsyncStorage.multiGet(AUTH_KEYS);
      const data = {};
      values.forEach(([key, value]) => {
        data[key] = key === 'user_data' && value ? JSON.parse(value) : value;
      });
      if (!data.access_token) return null;
      return data;
    } catch {
      return null;
    }
  }

  /**
   * Persist auth data to AsyncStorage.
   */
  async storeAuth({accessToken, refreshToken, payload, roles, userId, email, orgId, branchId}) {
    const userData = {payload, roles, userId, email, orgId, branchId};
    await AsyncStorage.multiSet([
      ['access_token', accessToken],
      ['refresh_token', refreshToken || ''],
      ['user_data', JSON.stringify(userData)],
    ]);
  }

  // ─── Private ─────────────────────────────────────────────────────────────────

  async _processTokens(tokens) {
    const {access_token, refresh_token, id_token} = tokens;
    const payload = decodeJWT(access_token) || decodeJWT(id_token) || {};
    const roles = getRolesFromPayload(payload);
    const userId = payload.sub || null;
    const email = payload.email || null;

    // orgId and branchId are not in the Keycloak JWT — fetch from enrollments API
    let orgId = null;
    let branchId = null;
    try {
      const {orgId: oid, branchId: bid} = await this._fetchEnrollmentContext(access_token);
      orgId = oid;
      branchId = bid;
    } catch {
      // non-fatal — screens will show empty state
    }

    return {accessToken: access_token, refreshToken: refresh_token, payload, roles, userId, email, orgId, branchId};
  }

  /**
   * Call GET /api/user/users/me/enrollments and extract orgId + branchId
   * from the first APPROVED enrollment.
   */
  async _fetchEnrollmentContext(accessToken) {
    const url = `${SERVICE_URLS.user}/users/me/enrollments`;
    const res = await fetch(url, {
      headers: {Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json'},
    });
    if (!res.ok) return {orgId: null, branchId: null};

    const json = await res.json();
    const enrollments = json?.data?.enrollments ?? [];

    // Prefer the APPROVED enrollment; fall back to first entry
    const approved = enrollments.find(e => e.status === 'APPROVED') ?? enrollments[0];
    if (!approved) return {orgId: null, branchId: null};

    const orgId = approved.organization_id ?? null;
    // branch_id = 0 means ORG_ADMIN (manages all branches) → treat as null
    const branchId = approved.branch_id && approved.branch_id > 0 ? approved.branch_id : null;

    return {orgId, branchId};
  }
}

export default new AuthService();
