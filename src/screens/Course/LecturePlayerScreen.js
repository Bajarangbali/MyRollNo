import React, {useState, useEffect, useRef} from 'react';
import {View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, StatusBar} from 'react-native';
import {WebView} from 'react-native-webview';
import {SERVICE_URLS} from '../../constants/api';
import {courseApiClient} from '../../services/apiClient';

// ─── helpers ──────────────────────────────────────────────────────────────────

const extractYouTubeId = url => {
  const m = url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
};

const extractEmbedSrc = iframe => {
  const m = iframe.match(/src="([^"]+)"/);
  return m ? m[1] : null;
};

const buildServerVideoUrl = videoUrl => {
  const filename = videoUrl.split('/').pop();
  // Try the stream endpoint first; /uploads/ is fallback
  // The correct URL depends on the backend — check web app Network tab for the real path
  return `${SERVICE_URLS.course}/api/courses/download/${filename}`;
};

const getPlayerSource = videoUrl => {
  if (!videoUrl) return null;
  if (videoUrl.includes('youtube.com/watch') || videoUrl.includes('youtu.be/')) {
    const id = extractYouTubeId(videoUrl);
    return id ? {type: 'youtube', url: `https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1`} : null;
  }
  if (videoUrl.includes('youtube.com/embed')) {
    const url = videoUrl.includes('autoplay') ? videoUrl : `${videoUrl}&autoplay=1&playsinline=1`;
    return {type: 'youtube', url};
  }
  if (videoUrl.startsWith('<iframe')) {
    const src = extractEmbedSrc(videoUrl);
    return src ? {type: 'embed', url: src} : null;
  }
  if (videoUrl.startsWith('http') && !/\.(mp4|mov|webm|mkv|avi)$/i.test(videoUrl)) {
    return {type: 'embed', url: videoUrl};
  }
  // MP4/server file — needs auth fetch
  if (/\.(mp4|mov|webm|mkv|avi)$/i.test(videoUrl) || videoUrl.startsWith('/')) {
    return {type: 'mp4', url: buildServerVideoUrl(videoUrl)};
  }
  return null;
};

// HTML page: fetches video with Bearer token → creates blob URL → plays inline
const mp4Html = (videoUrl, token) => `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { background:#000; display:flex; flex-direction:column; justify-content:center; align-items:center; height:100vh; }
  video { width:100%; max-height:100vh; background:#000; }
  #status { color:#fff; font-family:sans-serif; font-size:14px; text-align:center; padding:16px; }
  #progress { width:60%; height:4px; background:#333; border-radius:2px; margin-top:12px; display:none; }
  #bar { height:100%; width:0%; background:#0f4c75; border-radius:2px; transition:width 0.3s; }
</style>
</head>
<body>
  <div id="status">Loading video...</div>
  <div id="progress"><div id="bar"></div></div>
  <video id="vid" controls playsinline style="display:none"></video>
<script>
(async function() {
  const url = ${JSON.stringify(videoUrl)};
  const token = ${JSON.stringify(token || '')};
  const statusEl = document.getElementById('status');
  const progressEl = document.getElementById('progress');
  const barEl = document.getElementById('bar');
  const vid = document.getElementById('vid');

  try {
    const headers = {};
    if (token) headers['Authorization'] = 'Bearer ' + token;

    const res = await fetch(url, { headers, mode: 'cors' });
    if (!res.ok) throw new Error('HTTP ' + res.status + ' — URL: ' + url);

    const contentType = res.headers.get('content-type') || 'video/mp4';
    const contentLength = parseInt(res.headers.get('content-length') || '0');

    progressEl.style.display = 'block';
    const reader = res.body.getReader();
    const chunks = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      if (contentLength > 0) {
        barEl.style.width = Math.round((received / contentLength) * 100) + '%';
      }
    }

    const blob = new Blob(chunks, { type: contentType });
    const blobUrl = URL.createObjectURL(blob);
    vid.src = blobUrl;
    vid.style.display = 'block';
    statusEl.style.display = 'none';
    progressEl.style.display = 'none';
    vid.play().catch(() => {});

  } catch(e) {
    statusEl.textContent = 'Error: ' + e.message;
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'error', message: e.message }));
  }
})();
</script>
</body>
</html>`;

// Use courseApiClient (has auth interceptor) to fetch video as arraybuffer → base64
const fetchVideoAsBase64 = async (fullUrl) => {
  // Strip base URL to get relative path for the axios client
  const path = fullUrl.replace(SERVICE_URLS.course, '');
  const response = await courseApiClient.get(path, {
    responseType: 'arraybuffer',
    timeout: 120000,
  });
  // Convert ArrayBuffer → base64 in chunks to avoid stack overflow
  const bytes = new Uint8Array(response.data);
  const chunkSize = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const contentType = response.headers['content-type'] || 'video/mp4';
  return `data:${contentType};base64,${btoa(binary)}`;
};

// ─── Screen ───────────────────────────────────────────────────────────────────

const LecturePlayerScreen = ({route, navigation}) => {
  const {title, videoUrl} = route.params || {};
  const [videoDataUri, setVideoDataUri] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const webViewRef = useRef(null);

  useEffect(() => {
    navigation.setOptions({title: title || 'Lecture'});
    const source = getPlayerSource(videoUrl);
    if (source?.type === 'mp4') {
      fetchVideoAsBase64(source.url)
        .then(dataUri => setVideoDataUri(dataUri))
        .catch(e => setError(e.message))
        .finally(() => { setLoading(false); setReady(true); });
    } else {
      setReady(true);
      setLoading(false);
    }
  }, []);

  const source = getPlayerSource(videoUrl);

  if (!source) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorIcon}>📹</Text>
        <Text style={styles.errorText}>Cannot play this video in the app.</Text>
        <Text style={styles.errorSub}>{videoUrl}</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorIcon}>⚠️</Text>
        <Text style={styles.errorText}>Failed to load video</Text>
        <Text style={styles.errorSub}>{error}</Text>
        <Text style={[styles.errorSub, {marginTop: 8, fontSize: 10}]}>
          URL tried: {source?.url || buildServerVideoUrl(videoUrl)}
        </Text>
      </View>
    );
  }

  // MP4: show progress while downloading in RN, then render via data URI
  if (source.type === 'mp4') {
    if (!ready) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingText}>Downloading video...</Text>
          <Text style={styles.errorSub}>This may take a moment</Text>
        </View>
      );
    }
    if (videoDataUri) {
      const simpleHtml = `<!DOCTYPE html><html><head>
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <style>*{margin:0;padding:0;}body{background:#000;display:flex;justify-content:center;align-items:center;height:100vh;}video{width:100%;}</style>
        </head><body>
        <video controls autoplay playsinline src="${videoDataUri}"></video>
        </body></html>`;
      return (
        <View style={styles.container}>
          <StatusBar barStyle="light-content" backgroundColor="#000" />
          <WebView
            source={{html: simpleHtml}}
            style={styles.webview}
            allowsFullscreenVideo
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            originWhitelist={['*']}
          />
        </View>
      );
    }
    return null;
  }

  // YouTube / embed: load URI directly
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      )}
      <WebView
        ref={webViewRef}
        source={{uri: source.url}}
        style={styles.webview}
        onLoadEnd={() => setLoading(false)}
        onError={e => { setLoading(false); setError(e.nativeEvent?.description || 'Load error'); }}
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        domStorageEnabled
        originWhitelist={['*']}
        mixedContentMode="always"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#000'},
  webview: {flex: 1, backgroundColor: '#000'},
  loadingOverlay: {position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000', zIndex: 10},
  loadingText: {color: '#fff', marginTop: 12, fontSize: 14},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#000'},
  errorIcon: {fontSize: 48, marginBottom: 16},
  errorText: {color: '#fff', fontSize: 16, fontWeight: '600', textAlign: 'center', marginBottom: 8},
  errorSub: {color: '#94a3b8', fontSize: 12, textAlign: 'center', marginBottom: 24},
  retryBtn: {backgroundColor: '#0f4c75', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8},
  retryText: {color: '#fff', fontWeight: '700'},
});

export default LecturePlayerScreen;
