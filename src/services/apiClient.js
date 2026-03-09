/**
 * API Client Factory
 * Creates per-service axios instances that automatically attach
 * the stored Keycloak access token and handle 401 refresh.
 */

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {SERVICE_URLS, API_TIMEOUT} from '../constants/api';

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(p => (error ? p.reject(error) : p.resolve(token)));
  failedQueue = [];
};

/**
 * Create an axios instance for the given service type.
 * @param {'organization'|'branch'|'course'|'exam'|'file'|'user'} type
 */
const createServiceClient = type => {
  const client = axios.create({
    baseURL: SERVICE_URLS[type],
    timeout: API_TIMEOUT,
    headers: {'Content-Type': 'application/json'},
  });

  // Request: attach bearer token
  client.interceptors.request.use(
    async config => {
      const token = await AsyncStorage.getItem('access_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    error => Promise.reject(error),
  );

  // Response: handle 401 with token refresh
  client.interceptors.response.use(
    response => response,
    async error => {
      const originalRequest = error.config;
      if (error.response?.status === 401 && !originalRequest._retry) {
        if (isRefreshing) {
          return new Promise((resolve, reject) => {
            failedQueue.push({resolve, reject});
          })
            .then(token => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              return axios(originalRequest);
            })
            .catch(err => Promise.reject(err));
        }

        originalRequest._retry = true;
        isRefreshing = true;

        try {
          const authService = (await import('./authService')).default;
          const result = await authService.refreshAccessToken();

          await AsyncStorage.setItem('access_token', result.accessToken);
          if (result.refreshToken) {
            await AsyncStorage.setItem('refresh_token', result.refreshToken);
          }

          processQueue(null, result.accessToken);
          originalRequest.headers.Authorization = `Bearer ${result.accessToken}`;
          return axios(originalRequest);
        } catch (refreshError) {
          processQueue(refreshError, null);
          await AsyncStorage.multiRemove(['access_token', 'refresh_token', 'user_data']);
          return Promise.reject(refreshError);
        } finally {
          isRefreshing = false;
        }
      }

      return Promise.reject(
        error.response?.data?.message
          ? new Error(error.response.data.message)
          : error,
      );
    },
  );

  return client;
};

export const organizationApiClient = createServiceClient('organization');
export const branchApiClient = createServiceClient('branch');
export const courseApiClient = createServiceClient('course');
export const examApiClient = createServiceClient('exam');
export const fileApiClient = createServiceClient('file');
export const userApiClient = createServiceClient('user');
export const reportApiClient = createServiceClient('report');
export const specApiClient = createServiceClient('spec');
