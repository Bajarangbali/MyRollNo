# API Endpoints Documentation

## Base URL
```
Production: https://gateway.aswathcyber.com
```

## Gateway Routing

All user service requests are routed through the gateway with the pattern:
```
/api/user/** → /user/api/v1/**
```

## Authentication Endpoints

### 1. Request Registration OTP
**Endpoint**: `POST /api/user/auth/register/request-otp`

**Headers**:
```json
{
  "Content-Type": "application/json",
  "Authorization": "Bearer <keycloak_token>"
}
```

**Request Body**:
```json
{
  "identifier": "user@example.com" or "9876543210",
  "identifierType": "EMAIL" or "PHONE",
  "userType": "STUDENT" | "TEACHER" | "PARENT" | "ORG_ADMIN" | "SUPER_ADMIN"
}
```

**Response**:
```json
{
  "success": true,
  "message": "OTP sent successfully",
  "data": {
    "otp_id": "uuid-string",
    "expires_at": "2024-01-15T10:30:00Z"
  }
}
```

---

### 2. Verify Registration OTP
**Endpoint**: `POST /api/user/auth/register/verify-otp`

**Headers**:
```json
{
  "Content-Type": "application/json",
  "Authorization": "Bearer <keycloak_token>"
}
```

**Request Body**:
```json
{
  "otpId": "uuid-from-request-otp",
  "otpCode": "123456"
}
```

**Response**:
```json
{
  "success": true,
  "message": "OTP verified successfully",
  "data": {
    "temp_token": "temporary-registration-token"
  }
}
```

---

### 3. Complete Registration
**Endpoint**: `POST /api/user/auth/register/complete`

**Headers**:
```json
{
  "Content-Type": "application/json",
  "Authorization": "Bearer <keycloak_token>",
  "X-Registration-Token": "<temp_token_from_verify_otp>"
}
```

**Request Body**:
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "user@example.com",
  "phone": "9876543210",
  "userType": "STUDENT",
  "dateOfBirth": "2000-01-15",
  "gender": "MALE" | "FEMALE" | "OTHER",
  "address": {
    "street": "123 Main St",
    "city": "Mumbai",
    "state": "Maharashtra",
    "pincode": "400001",
    "country": "India"
  }
}
```

**Response**:
```json
{
  "success": true,
  "message": "Registration completed successfully",
  "data": {
    "access_token": "jwt-access-token",
    "refresh_token": "jwt-refresh-token",
    "user_id": "uuid",
    "email": "user@example.com",
    "user_type": "STUDENT"
  }
}
```

---

### 4. Login with Password
**Endpoint**: `POST /api/user/auth/login`

**Headers**:
```json
{
  "Content-Type": "application/json",
  "Authorization": "Bearer <keycloak_token>"
}
```

**Request Body**:
```json
{
  "identifier": "user@example.com" or "9876543210",
  "password": "user-password"
}
```

**Response**:
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "access_token": "jwt-access-token",
    "refresh_token": "jwt-refresh-token",
    "user_id": "uuid",
    "email": "user@example.com",
    "user_type": "STUDENT"
  }
}
```

---

### 5. Request Login OTP
**Endpoint**: `POST /api/user/auth/login/request-otp`

**Headers**:
```json
{
  "Content-Type": "application/json",
  "Authorization": "Bearer <keycloak_token>"
}
```

**Request Body**:
```json
{
  "identifier": "user@example.com" or "9876543210",
  "identifierType": "EMAIL" or "PHONE"
}
```

**Response**:
```json
{
  "success": true,
  "message": "OTP sent successfully",
  "data": {
    "otp_id": "uuid-string",
    "expires_at": "2024-01-15T10:30:00Z"
  }
}
```

---

### 6. Verify Login OTP
**Endpoint**: `POST /api/user/auth/login/verify-otp`

**Headers**:
```json
{
  "Content-Type": "application/json",
  "Authorization": "Bearer <keycloak_token>"
}
```

**Request Body**:
```json
{
  "otpId": "uuid-from-request-otp",
  "otpCode": "123456"
}
```

**Response**:
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "access_token": "jwt-access-token",
    "refresh_token": "jwt-refresh-token",
    "user_id": "uuid",
    "email": "user@example.com",
    "user_type": "STUDENT"
  }
}
```

---

### 7. Refresh Token
**Endpoint**: `POST /api/user/auth/refresh`

**Headers**:
```json
{
  "Content-Type": "application/json",
  "Authorization": "Bearer <keycloak_token>"
}
```

**Request Body**:
```json
{
  "refresh_token": "jwt-refresh-token"
}
```

**Response**:
```json
{
  "success": true,
  "message": "Token refreshed successfully",
  "data": {
    "access_token": "new-jwt-access-token"
  }
}
```

---

## User Profile Endpoints

### 8. Get Current User
**Endpoint**: `GET /api/user/users/me`

**Headers**:
```json
{
  "Content-Type": "application/json",
  "Authorization": "Bearer <access_token>"
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "user_id": "uuid",
    "email": "user@example.com",
    "phone": "9876543210",
    "firstName": "John",
    "lastName": "Doe",
    "userType": "STUDENT",
    "dateOfBirth": "2000-01-15",
    "gender": "MALE",
    "address": {
      "street": "123 Main St",
      "city": "Mumbai",
      "state": "Maharashtra",
      "pincode": "400001",
      "country": "India"
    },
    "created_at": "2024-01-01T10:00:00Z",
    "updated_at": "2024-01-15T10:00:00Z"
  }
}
```

---

### 9. Update User Profile
**Endpoint**: `PUT /api/user/users/me`

**Headers**:
```json
{
  "Content-Type": "application/json",
  "Authorization": "Bearer <access_token>"
}
```

**Request Body**:
```json
{
  "firstName": "John",
  "lastName": "Doe Updated",
  "dateOfBirth": "2000-01-15",
  "gender": "MALE",
  "address": {
    "street": "456 New St",
    "city": "Mumbai",
    "state": "Maharashtra",
    "pincode": "400002",
    "country": "India"
  }
}
```

**Response**:
```json
{
  "success": true,
  "message": "Profile updated successfully",
  "data": {
    "user_id": "uuid",
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe Updated",
    // ... other fields
  }
}
```

---

## Error Responses

All endpoints may return the following error responses:

### 400 Bad Request
```json
{
  "success": false,
  "message": "Invalid request data",
  "error": {
    "field": "email",
    "message": "Invalid email format"
  }
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "message": "Unauthorized access",
  "error": "Invalid or expired token"
}
```

### 404 Not Found
```json
{
  "success": false,
  "message": "Resource not found",
  "error": "User not found"
}
```

### 409 Conflict
```json
{
  "success": false,
  "message": "Resource already exists",
  "error": "Email already registered"
}
```

### 500 Internal Server Error
```json
{
  "success": false,
  "message": "Internal server error",
  "error": "Something went wrong"
}
```

---

## Authentication Flow Diagrams

### Registration Flow
```
Mobile App                    Gateway                    User Service              Keycloak
    |                            |                            |                         |
    |-- Request Keycloak Token -->|                            |                         |
    |                            |--------------------------->|                         |
    |                            |                            |-- Get Client Token ---->|
    |                            |                            |<---- Access Token ------|
    |<--- Keycloak Token --------|<---------------------------|                         |
    |                            |                            |                         |
    |-- Request OTP ------------>|                            |                         |
    |    /api/user/auth/...      |-- /user/api/v1/auth/... -->|                         |
    |                            |                            |-- Send OTP ------------->|
    |<--- OTP ID ----------------|<---------------------------|                         |
    |                            |                            |                         |
    |-- Verify OTP ------------->|                            |                         |
    |                            |--------------------------->|                         |
    |                            |                            |-- Verify OTP ----------->|
    |<--- Temp Token ------------|<---------------------------|<---- Verified ----------|
    |                            |                            |                         |
    |-- Complete Registration -->|                            |                         |
    |    (with temp token)       |--------------------------->|                         |
    |                            |                            |-- Create User --------->|
    |                            |                            |-- Get Tokens ---------->|
    |<--- Access & Refresh ------|<---------------------------|<---- Tokens ------------|
    |                            |                            |                         |
```

### Login Flow (OTP)
```
Mobile App                    Gateway                    User Service              Keycloak
    |                            |                            |                         |
    |-- Request Login OTP ------>|                            |                         |
    |                            |--------------------------->|                         |
    |                            |                            |-- Send OTP ------------->|
    |<--- OTP ID ----------------|<---------------------------|                         |
    |                            |                            |                         |
    |-- Verify Login OTP ------->|                            |                         |
    |                            |--------------------------->|                         |
    |                            |                            |-- Verify & Auth ------->|
    |<--- Access & Refresh ------|<---------------------------|<---- Tokens ------------|
    |                            |                            |                         |
```

---

## Constants & Enums

### User Types
```javascript
export const USER_TYPES = {
  STUDENT: 'STUDENT',
  TEACHER: 'TEACHER',
  PARENT: 'PARENT',
  ORG_ADMIN: 'ORG_ADMIN',
  SUPER_ADMIN: 'SUPER_ADMIN',
};
```

### Identifier Types
```javascript
export const IDENTIFIER_TYPES = {
  EMAIL: 'EMAIL',
  PHONE: 'PHONE',
};
```

### Gender Options
```javascript
export const GENDER_OPTIONS = {
  MALE: 'MALE',
  FEMALE: 'FEMALE',
  OTHER: 'OTHER',
};
```

### User Status
```javascript
export const USER_STATUS = {
  REGISTERED: 'REGISTERED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  INACTIVE: 'INACTIVE',
};
```
