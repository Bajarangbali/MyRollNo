# MyRollNo - Education Platform

A React Native mobile application for the MyRollNo education platform with comprehensive authentication features including OTP verification and Keycloak integration.

## Features

### Authentication
- **Multi-Method Login**: Support for email/phone with password or OTP
- **New User Registration**: 3-step registration process with OTP verification
  1. Request OTP (Email/Phone)
  2. Verify OTP
  3. Complete Profile
- **User Types**: Student, Teacher, Parent, Organization Admin
- **Keycloak Integration**: Secure OAuth2/OpenID Connect authentication
- **Password & OTP Login**: Dual authentication methods for flexibility

### User Management
- Profile viewing and editing
- Student-specific profiles with guardian information
- Teacher profiles with qualification details
- Parent-student linking with verification

## Tech Stack

- **Framework**: React Native 0.83.1
- **Navigation**: React Navigation (Native Stack)
- **State Management**: React Context API
- **API Client**: Axios with interceptors
- **Storage**: AsyncStorage for local data persistence
- **Authentication**: Keycloak with JWT tokens

## Project Structure

```
src/
├── constants/
│   └── config.js          # API config and constants
├── context/
│   └── AuthContext.js     # Authentication context
├── navigation/
│   └── AppNavigator.js    # Main navigation setup
├── screens/
│   ├── Auth/
│   │   ├── LoginScreen.js      # Login with password/OTP
│   │   └── RegisterScreen.js   # 3-step registration
│   └── Home/
│       └── HomeScreen.js       # Main dashboard
├── services/
│   ├── apiClient.js       # Axios instance with interceptors
│   └── authService.js     # Authentication API calls
└── utils/
```

## Installation

### Prerequisites
- Node.js (v18+)
- npm or yarn
- iOS: Xcode 14+, CocoaPods
- Android: Android Studio, JDK 21

### Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **iOS Setup**:
   ```bash
   cd ios
   bundle install
   bundle exec pod install
   cd ..
   ```

3. **Configure API**:
   Update the base URL in `src/constants/config.js`:
   ```javascript
   export const API_CONFIG = {
     BASE_URL: 'http://your-api-url/api/v1',
     // For Android emulator: http://10.0.2.2:8081/api/v1
     // For iOS simulator: http://localhost:8081/api/v1
     TIMEOUT: 30000,
     DEV_MODE_OTP: '111111',
   };
   ```

## Running the App

### iOS
```bash
npm run ios
```

### Android
```bash
npm run android
```

## API Endpoints

### Authentication
- POST /auth/register/request-otp - Request OTP for registration
- POST /auth/register/verify-otp - Verify OTP code
- POST /auth/register/complete - Complete registration
- POST /auth/login - Login with password
- POST /auth/login/request-otp - Request OTP for login
- POST /auth/login/verify-otp - Verify OTP and login

### User Management
- GET /users/me - Get current user profile
- PUT /users/me - Update profile
- GET /users/me/enrollments - Get enrollments

## Development

Development OTP: **111111**

## License

Proprietary - MyRollNo Education Platform
