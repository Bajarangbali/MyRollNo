import React, {useState, useEffect, useRef, useCallback} from 'react';
import {View, StyleSheet, Alert, ActivityIndicator} from 'react-native';
import {WebView} from 'react-native-webview';
import {useAuth} from '../../context/AuthContext';

const REDIRECT_PREFIX = 'myrollno://auth';

const LoginScreen = () => {
  const {getAuthUrl, loginWithCode} = useAuth();
  const [authUrl, setAuthUrl] = useState(null);
  const handledRef = useRef(false);

  // Build auth URL immediately on mount — no button needed
  useEffect(() => {
    getAuthUrl()
      .then(url => {
        handledRef.current = false;
        setAuthUrl(url);
      })
      .catch(err => Alert.alert('Login Error', err.message || 'Unable to load login page.'));
  }, []);

  const handleRedirect = useCallback(
    async url => {
      if (!url || handledRef.current) return;
      if (!url.startsWith(REDIRECT_PREFIX)) return;

      handledRef.current = true;

      try {
        const parsed = new URL(url);
        const code = parsed.searchParams.get('code');
        const error = parsed.searchParams.get('error');

        if (error) {
          Alert.alert('Login Failed', parsed.searchParams.get('error_description') || error);
          // Reset so user can retry
          const newUrl = await getAuthUrl();
          handledRef.current = false;
          setAuthUrl(newUrl);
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
    [loginWithCode, getAuthUrl],
  );

  if (!authUrl) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#0f4c75" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <WebView
        source={{uri: authUrl}}
        incognito={true}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={request => {
          if (request.url.startsWith(REDIRECT_PREFIX)) {
            handleRedirect(request.url);
            return false;
          }
          return true;
        }}
        startInLoadingState
        renderLoading={() => (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color="#0f4c75" />
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#fff'},
  loader: {flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff'},
});

export default LoginScreen;
