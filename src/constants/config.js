/**
 * API Configuration
 * Update these values for production
 */

import {Platform} from 'react-native';

// Determine the correct base URL based on platform
const getBaseURL = () => {
  // For production, set this to your production API URL
  // Note: The gateway routes /api/user/** to the user service with the /user/api/v1 prefix
  // So we should NOT include /user/api/v1 in the base URL - the gateway handles this
  const PRODUCTION_URL = 'https://gateway.aswathcyber.com';

  // For development
  // if (__DEV__) {
  //   if (Platform.OS === 'android') {
  //     // Android emulator uses 10.0.2.2 to access host machine's localhost
  //     return 'http://10.0.2.2:8081/api/v1';
  //   } else if (Platform.OS === 'ios') {
  //     // iOS simulator can use localhost
  //     return 'http://localhost:8081/api/v1';
  //   }
  //   // For physical devices, use your computer's IP address
  //   // Find your IP: ifconfig (Mac/Linux) or ipconfig (Windows)
  //   // Example: return 'http://192.168.1.100:8081/api/v1';
  // }

  return PRODUCTION_URL;
};

export const API_CONFIG = {
  BASE_URL: getBaseURL(),
  TIMEOUT: 30000,
  DEV_MODE_OTP: '1111', // Static OTP for development
};

export const USER_TYPES = {
  STUDENT: 'STUDENT',
  TEACHER: 'TEACHER',
  PARENT: 'PARENT',
  ORG_ADMIN: 'ORG_ADMIN',
  SUPER_ADMIN: 'SUPER_ADMIN',
};

export const IDENTIFIER_TYPES = {
  EMAIL: 'EMAIL',
  PHONE: 'PHONE',
};

export const USER_STATUS = {
  REGISTERED: 'REGISTERED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  INACTIVE: 'INACTIVE',
};

export const GENDER_OPTIONS = {
  MALE: 'MALE',
  FEMALE: 'FEMALE',
  OTHER: 'OTHER',
};
