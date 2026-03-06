import React, {useState, useRef, useCallback} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  Modal,
  Platform,
} from 'react-native';
import {WebView} from 'react-native-webview';
import {useAuth} from '../../context/AuthContext';

const REDIRECT_PREFIX = 'myrollno://auth';

const LoginScreen = () => {
  const {getAuthUrl, loginWithCode} = useAuth();
  const [authUrl, setAuthUrl] = useState(null);
  const [webViewVisible, setWebViewVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const handledRef = useRef(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      const url = await getAuthUrl();
      handledRef.current = false;
      setAuthUrl(url);
      setWebViewVisible(true);
    } catch (error) {
      Alert.alert('Login Failed', error.message || 'Unable to start login.');
    } finally {
      setLoading(false);
    }
  };

  const handleNavigationChange = useCallback(
    async navState => {
      const {url} = navState;
      if (!url || handledRef.current) return;
      if (!url.startsWith(REDIRECT_PREFIX)) return;

      handledRef.current = true;
      setWebViewVisible(false);

      try {
        const parsed = new URL(url);
        const code = parsed.searchParams.get('code');
        const error = parsed.searchParams.get('error');

        if (error) {
          Alert.alert('Login Failed', parsed.searchParams.get('error_description') || error);
          return;
        }
        if (!code) {
          Alert.alert('Login Failed', 'No authorization code received.');
          return;
        }

        await loginWithCode(code);
      } catch (err) {
        Alert.alert('Login Failed', err.message || 'Unable to complete login.');
      }
    },
    [loginWithCode],
  );

  const handleCancel = () => {
    handledRef.current = true;
    setWebViewVisible(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Logo & Branding */}
        <View style={styles.logoSection}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoText}>MR</Text>
          </View>
          <Text style={styles.appName}>MyRollNo</Text>
          <Text style={styles.tagline}>Education Management Platform</Text>
        </View>

        {/* Login Button */}
        <View style={styles.loginSection}>
          <TouchableOpacity
            style={[styles.loginButton, loading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.loginButtonText}>Login with Keycloak</Text>
            )}
          </TouchableOpacity>

          <Text style={styles.helpText}>
            You will be redirected to the secure Keycloak login page
          </Text>
        </View>

        <Text style={styles.versionText}>v1.0.0</Text>
      </View>

      {/* Keycloak WebView Modal */}
      <Modal
        visible={webViewVisible}
        animationType="slide"
        onRequestClose={handleCancel}>
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Login</Text>
            <TouchableOpacity onPress={handleCancel} style={styles.cancelButton}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
          {authUrl ? (
            <WebView
              source={{uri: authUrl}}
              onNavigationStateChange={handleNavigationChange}
              startInLoadingState
              renderLoading={() => (
                <View style={styles.webViewLoader}>
                  <ActivityIndicator size="large" color="#0f4c75" />
                </View>
              )}
              onShouldStartLoadWithRequest={request => {
                if (request.url.startsWith(REDIRECT_PREFIX)) {
                  handleNavigationChange({url: request.url});
                  return false;
                }
                return true;
              }}
              // iOS fallback: WKWebView fires onError for unknown-scheme redirects
              onError={({nativeEvent}) => {
                const url = nativeEvent?.url;
                if (url?.startsWith(REDIRECT_PREFIX)) {
                  handleNavigationChange({url});
                }
              }}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f4f8',
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  logoSection: {
    alignItems: 'center',
    marginTop: 40,
  },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#0f4c75',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  logoText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#ffcc00',
  },
  appName: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#0f4c75',
    marginBottom: 8,
  },
  tagline: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
  },
  loginSection: {
    width: '100%',
    alignItems: 'center',
  },
  loginButton: {
    flexDirection: 'row',
    backgroundColor: '#0f4c75',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#0f4c75',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  loginButtonDisabled: {
    opacity: 0.7,
  },
  loginIcon: {
    fontSize: 20,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  helpText: {
    marginTop: 16,
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 20,
  },
  versionText: {
    fontSize: 12,
    color: '#cbd5e1',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#0f4c75',
  },
  cancelButton: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  cancelText: {
    fontSize: 16,
    color: '#64748b',
  },
  webViewLoader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});

export default LoginScreen;
