/**
 * API Service Base URLs
 * QA:   gateway.aswathinstitute.com
 * PROD: gateway.aswathcyber.com
 */

import {ACTIVE_ENV} from '../config/keycloakConfig';

const GATEWAYS = {
  qa: 'https://gateway.aswathinstitute.com',
  production: 'https://gateway.aswathcyber.com',
};

const base = GATEWAYS[ACTIVE_ENV];

export const GATEWAY_URL = base;

export const SERVICE_URLS = {
  organization: `${base}/api/org`,
  branch: `${base}/api/branch`,
  course: `${base}/api/course`,
  exam: `${base}/api/exam`,
  file: `${base}/document`,
  user: `${base}/api/user`,
  report: `${base}/api/report`,
  spec: base,   // spec lives at gateway root: /spec/v1/configs
};

export const API_TIMEOUT = 30000;
