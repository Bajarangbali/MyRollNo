import React, {useState} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import authService from '../../services/authService';
import {useAuth} from '../../context/AuthContext';
import {IDENTIFIER_TYPES, USER_TYPES, GENDER_OPTIONS} from '../../constants/config';

const RegisterScreen = ({navigation}) => {
  const {login} = useAuth();
  const [step, setStep] = useState(1); // 1: Request OTP, 2: Verify OTP, 3: Complete Registration

  // Step 1: Request OTP
  const [identifier, setIdentifier] = useState('');
  const [identifierType, setIdentifierType] = useState(IDENTIFIER_TYPES.EMAIL);
  const [userType, setUserType] = useState(USER_TYPES.STUDENT);
  const [otpId, setOtpId] = useState('');

  // Step 2: Verify OTP
  const [otpCode, setOtpCode] = useState('');
  const [tempToken, setTempToken] = useState('');

  // Step 3: Complete Registration
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState(GENDER_OPTIONS.MALE);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  const [loading, setLoading] = useState(false);

  // Determine identifier type based on input
  const detectIdentifierType = () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(identifier) ? IDENTIFIER_TYPES.EMAIL : IDENTIFIER_TYPES.PHONE;
  };

  // Step 1: Request OTP
  const handleRequestOTP = async () => {
    if (!identifier) {
      Alert.alert('Error', 'Please enter email or phone number');
      return;
    }

    setLoading(true);
    try {
      const detectedType = detectIdentifierType();
      setIdentifierType(detectedType);

      const response = await authService.requestRegistrationOTP(
        identifier,
        detectedType,
        userType,
      );

      if (response.success && response.data?.otp_id) {
        setOtpId(response.data.otp_id);
        setStep(2);
        Alert.alert('Success', 'OTP sent successfully! (Dev mode: use 111111)');
      }
    } catch (error) {
      if (error.status === 409) {
        Alert.alert('User Already Exists', 'Please login instead');
      } else {
        Alert.alert('Error', error.message || 'Failed to send OTP');
      }
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOTP = async () => {
    if (!otpCode || otpCode.length !== 6) {
      Alert.alert('Error', 'Please enter valid 6-digit OTP');
      return;
    }

    setLoading(true);
    try {
      const response = await authService.verifyOTP(otpId, otpCode);

      if (response.success && response.data?.temp_token) {
        setTempToken(response.data.temp_token);
        setStep(3);
        Alert.alert('Success', 'OTP verified! Please complete your profile');
      }
    } catch (error) {
      Alert.alert('Verification Failed', error.message || 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Complete Registration
  const handleCompleteRegistration = async () => {
    // Validation
    if (!firstName || !lastName || !dateOfBirth || !password) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    if (password.length < 8) {
      Alert.alert('Error', 'Password must be at least 8 characters');
      return;
    }

    setLoading(true);
    try {
      const registrationData = {
        firstName,
        lastName,
        dateOfBirth,
        gender,
        password,
        phoneNumber: phoneNumber || identifier,
        userType,
      };

      // Add student-specific profile data if user type is STUDENT
      if (userType === USER_TYPES.STUDENT) {
        registrationData.studentProfile = {
          bloodGroup: 'O+',
          emergencyContactName: '',
          emergencyContactPhone: '',
          addressLine1: '',
          addressLine2: '',
          city: '',
          state: '',
          pincode: '',
          country: 'India',
        };
      }

      const response = await authService.completeRegistration(
        tempToken,
        registrationData,
      );

      if (response.success && response.data) {
        await login(response.data);
        Alert.alert('Success', 'Registration completed successfully!');
      }
    } catch (error) {
      Alert.alert('Registration Failed', error.message || 'Failed to complete registration');
    } finally {
      setLoading(false);
    }
  };

  // Render Step 1: Request OTP
  const renderStep1 = () => (
    <View style={styles.form}>
      <Text style={styles.label}>User Type</Text>
      <View style={styles.userTypeContainer}>
        {Object.values(USER_TYPES).slice(0, 3).map(type => (
          <TouchableOpacity
            key={type}
            style={[
              styles.userTypeButton,
              userType === type && styles.userTypeButtonActive,
            ]}
            onPress={() => setUserType(type)}>
            <Text
              style={[
                styles.userTypeText,
                userType === type && styles.userTypeTextActive,
              ]}>
              {type}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TextInput
        style={styles.input}
        placeholder="Email or Phone Number"
        value={identifier}
        onChangeText={setIdentifier}
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <TouchableOpacity
        style={styles.button}
        onPress={handleRequestOTP}
        disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Send OTP</Text>
        )}
      </TouchableOpacity>
    </View>
  );

  // Render Step 2: Verify OTP
  const renderStep2 = () => (
    <View style={styles.form}>
      <Text style={styles.infoText}>
        OTP sent to {identifier}
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Enter 6-digit OTP"
        value={otpCode}
        onChangeText={setOtpCode}
        keyboardType="number-pad"
        maxLength={6}
      />

      <TouchableOpacity
        style={styles.button}
        onPress={handleVerifyOTP}
        disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Verify OTP</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.linkButton}
        onPress={() => setStep(1)}>
        <Text style={styles.linkText}>Change Email/Phone</Text>
      </TouchableOpacity>
    </View>
  );

  // Render Step 3: Complete Registration
  const renderStep3 = () => (
    <View style={styles.form}>
      <TextInput
        style={styles.input}
        placeholder="First Name *"
        value={firstName}
        onChangeText={setFirstName}
      />

      <TextInput
        style={styles.input}
        placeholder="Last Name *"
        value={lastName}
        onChangeText={setLastName}
      />

      <TextInput
        style={styles.input}
        placeholder="Date of Birth (YYYY-MM-DD) *"
        value={dateOfBirth}
        onChangeText={setDateOfBirth}
      />

      <Text style={styles.label}>Gender</Text>
      <View style={styles.genderContainer}>
        {Object.values(GENDER_OPTIONS).map(genderOption => (
          <TouchableOpacity
            key={genderOption}
            style={[
              styles.genderButton,
              gender === genderOption && styles.genderButtonActive,
            ]}
            onPress={() => setGender(genderOption)}>
            <Text
              style={[
                styles.genderText,
                gender === genderOption && styles.genderTextActive,
              ]}>
              {genderOption}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {identifierType === IDENTIFIER_TYPES.EMAIL && (
        <TextInput
          style={styles.input}
          placeholder="Phone Number (Optional)"
          value={phoneNumber}
          onChangeText={setPhoneNumber}
          keyboardType="phone-pad"
        />
      )}

      <TextInput
        style={styles.input}
        placeholder="Password *"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <TextInput
        style={styles.input}
        placeholder="Confirm Password *"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        secureTextEntry
      />

      <TouchableOpacity
        style={styles.button}
        onPress={handleCompleteRegistration}
        disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Complete Registration</Text>
        )}
      </TouchableOpacity>
    </View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>
            Step {step} of 3
          </Text>
        </View>

        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}

        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.linkButton}
            onPress={() => navigation.navigate('Login')}>
            <Text style={styles.linkText}>
              Already have an account? Login
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2563eb',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
  },
  form: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 15,
    marginBottom: 15,
    fontSize: 16,
  },
  userTypeContainer: {
    flexDirection: 'row',
    marginBottom: 20,
    gap: 10,
  },
  userTypeButton: {
    flex: 1,
    paddingVertical: 12,
    backgroundColor: '#e2e8f0',
    borderRadius: 8,
    alignItems: 'center',
  },
  userTypeButtonActive: {
    backgroundColor: '#2563eb',
  },
  userTypeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  userTypeTextActive: {
    color: '#fff',
  },
  genderContainer: {
    flexDirection: 'row',
    marginBottom: 20,
    gap: 10,
  },
  genderButton: {
    flex: 1,
    paddingVertical: 12,
    backgroundColor: '#e2e8f0',
    borderRadius: 8,
    alignItems: 'center',
  },
  genderButtonActive: {
    backgroundColor: '#2563eb',
  },
  genderText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
  },
  genderTextActive: {
    color: '#fff',
  },
  button: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    marginTop: 20,
  },
  linkButton: {
    paddingVertical: 10,
  },
  linkText: {
    color: '#2563eb',
    fontSize: 14,
    fontWeight: '500',
  },
  infoText: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 20,
    textAlign: 'center',
  },
});

export default RegisterScreen;
