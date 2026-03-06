# Keycloak Authentication Setup Guide for MyRollNo

## Overview

This guide explains the Keycloak authentication setup for the MyRollNo React Native application, which uses a microservices architecture with a Spring Cloud Gateway.

## Architecture

```
Mobile App (React Native)
    ↓
Gateway (gateway.aswathcyber.com)
    ↓
User Service (localhost:8102)
    ↓
Keycloak (keycloak.aswathinstitute.com:8443)
```

## Gateway Routing Configuration

The gateway is configured to route requests as follows:

```java
.route("user-service", r -> r.path("/api/user/**")
    .filters(f -> f.stripPrefix(2).prefixPath("/user/api/v1"))
    .uri("http://localhost:8102"))
```

### How it works:

1. **Client Request**: `https://gateway.aswathcyber.com/api/user/auth/register/request-otp`
2. **After stripPrefix(2)**: `/auth/register/request-otp` (removes `/api/user`)
3. **After prefixPath**: `/user/api/v1/auth/register/request-otp`
4. **Final Request**: `http://localhost:8102/user/api/v1/auth/register/request-otp`

## Files Modified/Created

### 1. Created: `src/config/keycloakConfig.js`

Keycloak configuration with two client types:
- **myrollno-mobile-app**: For mobile frontend authentication
- **myrollno-backend-services**: For backend service authentication

**Action Required**: Update the following in this file:
- `clientId`: Your Keycloak mobile app client ID
- `clientSecret`: Your Keycloak mobile app client secret
- `rClientId`: Your Keycloak backend service client ID
- `rClientSecret`: Your Keycloak backend service client secret
- `KEYCLOAK_REALM`: Update to match your actual realm name (currently 'myrollno')

### 2. Updated: `src/services/apiClient.js`

Enhanced with Keycloak authentication:

**Features**:
- Automatic Keycloak token fetching for anonymous users (client_credentials grant)
- User token management for authenticated users
- Automatic token refresh on 401 errors
- Support for both anonymous and authenticated requests

**Key Functions**:
- `getKeycloakToken()`: Fetches anonymous access token
- `refreshUserToken()`: Refreshes user access token using refresh_token grant
- Request interceptor: Adds appropriate Bearer token to all requests
- Response interceptor: Handles 401 errors with automatic token refresh

### 3. Updated: `src/services/authService.js`

All API endpoints updated to use the correct gateway routing pattern `/api/user/...`

**Updated Endpoints**:
- Registration: `/api/user/auth/register/request-otp`
- OTP Verification: `/api/user/auth/register/verify-otp`
- Login: `/api/user/auth/login`
- User Profile: `/api/user/users/me`
- And more...

### 4. Created: `src/utils/tokenUtils.js`

JWT token utility functions:
- `decodeJWT()`: Decode JWT token payload
- `isTokenExpired()`: Check if token is expired
- `getUserIdFromToken()`: Extract user ID from token
- `getEmailFromToken()`: Extract email from token
- `getRolesFromToken()`: Extract user roles from token
- `shouldRefreshToken()`: Check if token needs refresh (< 5 minutes)

### 5. Updated: `src/constants/config.js`

Base URL updated to use gateway without service prefix:
```javascript
const PRODUCTION_URL = 'https://gateway.aswathcyber.com';
```

## Keycloak Setup Instructions

### Step 1: Create Realm

1. Login to Keycloak admin console: `https://keycloak.aswathinstitute.com:8443`
2. Create a new realm named `myrollno` (or update the name in `keycloakConfig.js`)

### Step 2: Create Clients

#### Client 1: myrollno-mobile-app (Frontend)

1. Go to Clients → Create
2. Client ID: `myrollno-mobile-app`
3. Configure:
   - Client Protocol: `openid-connect`
   - Access Type: `confidential`
   - Standard Flow Enabled: `ON`
   - Direct Access Grants Enabled: `ON`
   - Service Accounts Enabled: `ON`
4. Save and copy the **Client Secret** from the Credentials tab
5. Update `clientId` and `clientSecret` in `keycloakConfig.js`

#### Client 2: myrollno-backend-services (Backend)

1. Go to Clients → Create
2. Client ID: `myrollno-backend-services`
3. Configure:
   - Client Protocol: `openid-connect`
   - Access Type: `confidential`
   - Service Accounts Enabled: `ON`
   - Direct Access Grants Enabled: `ON`
4. Save and copy the **Client Secret** from the Credentials tab
5. Update `rClientId` and `rClientSecret` in `keycloakConfig.js`

### Step 3: Configure Roles

1. Go to Roles → Add Role
2. Create roles for your application:
   - `STUDENT`
   - `TEACHER`
   - `PARENT`
   - `ORG_ADMIN`
   - `SUPER_ADMIN`

### Step 4: Configure Users (Optional for Testing)

1. Go to Users → Add User
2. Create test users and assign roles

## Authentication Flow

### 1. Anonymous User Flow (Client Credentials)

```
1. App starts
2. apiClient interceptor detects no user token
3. Calls getKeycloakToken() with client_credentials grant
4. Keycloak returns access_token
5. Token stored in AsyncStorage as 'keycloak_token'
6. All API requests include this token
```

### 2. User Registration Flow

```
1. User enters phone/email
2. POST /api/user/auth/register/request-otp
3. User enters OTP
4. POST /api/user/auth/register/verify-otp
5. Backend returns temp_token
6. POST /api/user/auth/register/complete with user data
7. Backend returns access_token & refresh_token
8. Tokens stored in AsyncStorage
9. Future requests use user's access_token
```

### 3. User Login Flow (OTP)

```
1. User enters phone/email
2. POST /api/user/auth/login/request-otp
3. User enters OTP
4. POST /api/user/auth/login/verify-otp
5. Backend returns access_token & refresh_token
6. Tokens stored in AsyncStorage
```

### 4. Token Refresh Flow

```
1. API request receives 401 Unauthorized
2. Response interceptor checks for refresh_token
3. If exists, calls refreshUserToken()
4. Keycloak returns new access_token & refresh_token
5. Retries original request with new token
6. If no refresh_token, falls back to client_credentials
```

## Token Storage

Tokens are stored in AsyncStorage:

- `access_token`: User's access token (for authenticated users)
- `refresh_token`: User's refresh token (for token refresh)
- `user_data`: User profile data
- `keycloak_token`: Anonymous access token (client_credentials)

## Backend Integration

Your Spring Boot backend should:

1. Validate JWT tokens using Keycloak public key
2. Extract user information from token claims
3. Enforce role-based access control
4. Issue tokens through Keycloak OAuth2 endpoints

Example Spring Security configuration:

```java
@Configuration
@EnableWebSecurity
public class SecurityConfig extends WebSecurityConfigurerAdapter {

    @Override
    protected void configure(HttpSecurity http) throws Exception {
        http
            .oauth2ResourceServer()
            .jwt()
            .jwtAuthenticationConverter(jwtAuthenticationConverter());
    }

    private JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        // Configure converter to extract roles from Keycloak token
        return converter;
    }
}
```

## Testing

### Test Anonymous Access

1. Start the app
2. Check AsyncStorage for 'keycloak_token'
3. Make an API call (should include Bearer token)

### Test User Registration

1. Call `authService.requestRegistrationOTP()`
2. Call `authService.verifyOTP()`
3. Call `authService.completeRegistration()`
4. Check AsyncStorage for 'access_token' and 'refresh_token'

### Test Token Refresh

1. Manually expire the access_token
2. Make an API call
3. Should automatically refresh and retry

## Troubleshooting

### Issue: "No access token received from Keycloak"

**Solution**:
- Verify Keycloak is running and accessible
- Check client credentials in `keycloakConfig.js`
- Ensure client has Service Accounts Enabled

### Issue: "401 Unauthorized" on all requests

**Solution**:
- Check if gateway is routing correctly
- Verify backend is validating Keycloak tokens
- Check token expiration

### Issue: "Token refresh failed"

**Solution**:
- Verify refresh_token is stored
- Check rClientId and rClientSecret
- Ensure backend client has refresh_token grant enabled

## Next Steps

1. ✅ Update `keycloakConfig.js` with actual client credentials
2. ✅ Set up Keycloak realm and clients
3. ✅ Configure Spring Boot backend for Keycloak authentication
4. ✅ Test the complete authentication flow
5. ✅ Implement role-based access control in the app
6. ✅ Add logout functionality
7. ✅ Handle token expiration gracefully in UI

## Support

For Keycloak documentation: https://www.keycloak.org/documentation

For Spring Security OAuth2: https://spring.io/guides/tutorials/spring-boot-oauth2/
