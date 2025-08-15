import React from 'react';
import { View, Pressable, Text, StyleSheet, Platform } from 'react-native';
import WebView, { WebViewMessageEvent } from 'react-native-webview';
import { loadAssetText } from '../utils/loadAssetText';
import { loadAssetBase64 } from '../utils/loadAssetBase64';

// Metro-bundled assets
const HTML_MODULE  = require('../../assets/html/ass_player.html');
const ASS_MODULE   = require('../../assets/subs/subtitles.ass');
const VIDEO_MODULE = require('../../assets/video/sample.mp4');
const FONT_1       = require('../../assets/fonts/NotoSansDevanagari-Regular.ttf');

// Serve these with:  npx http-server ./node_modules/jassub/dist -p 5500 --cors
const JASSUB_BASE_HTTP = 'http://127.0.0.1:5500/';

export default function AssVideoPlayer() {
  const webRef = React.useRef<WebView>(null);
  const iframeRef = React.useRef<HTMLIFrameElement>(null);

  const [rawHtml, setRawHtml] = React.useState<string>();
  const [htmlWithBase, setHtmlWithBase] = React.useState<string>();
  const [assText, setAssText] = React.useState<string>();
  const [videoUrl, setVideoUrl] = React.useState<string>();
  const [fontsBase64, setFontsBase64] = React.useState<string[]>([]);

  const payload = React.useMemo(() => ({
    jassubUmdUrl:   JASSUB_BASE_HTTP + 'jassub.umd.js',
    workerHttpUrl:  JASSUB_BASE_HTTP + 'jassub-worker.js',
    wasmHttpUrl:    JASSUB_BASE_HTTP + 'jassub-worker.wasm',
  }), []);

  const resolveAssetUrl = async (mod: any) => {
    const { Asset } = await import('expo-asset');
    const a = Asset.fromModule(mod);
    if (!a.downloaded) await a.downloadAsync();
    let uri = a.uri;
    if (Platform.OS === 'web' && uri && !/^https?:\/\//i.test(uri)) {
      uri = new URL(uri, window.location.origin + '/').href;
    }
    return uri;
  };

  React.useEffect(() => {
    (async () => {
      const [htmlStr, assStr] = await Promise.all([
        loadAssetText(HTML_MODULE),
        loadAssetText(ASS_MODULE),
      ]);
      setRawHtml(htmlStr);
      setAssText(assStr);

      const vUrl = await resolveAssetUrl(VIDEO_MODULE);
      setVideoUrl(vUrl!);

      const f1 = await loadAssetBase64(FONT_1);
      setFontsBase64([f1]);
    })();
  }, []);

  // add <base> for srcDoc (web only)
  React.useEffect(() => {
    if (!rawHtml) return;
    if (Platform.OS !== 'web') { setHtmlWithBase(rawHtml); return; }
    const baseHref = `${window.location.origin}/`;
    const withBase = rawHtml.includes('<base ')
      ? rawHtml
      : rawHtml.replace('<head>', `<head><base href="${baseHref}">`);
    setHtmlWithBase(withBase);
  }, [rawHtml]);

  // web bridge
  React.useEffect(() => {
    if (Platform.OS !== 'web') return;
    const handler = (e: MessageEvent) => {
      try {
        const msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (msg?.type === 'BOOTSTRAP_READY') tryBoot('from-msg');
        if (msg?.type === 'ERROR' || msg?.type === 'DEBUG' || msg?.type === 'VIDEO_ERROR') {
          console.log('[PLAYER]', msg);
        }
      } catch {}
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assText, videoUrl, fontsBase64, payload]);

  const tryBoot = (why: string) => {
    if (!assText || !videoUrl) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(JSON.stringify({
      type: 'BOOT',
      payload: {
        videoUrl,
        assText,
        fontsBase64,
        ...payload, // jassubUmdUrl, workerHttpUrl, wasmHttpUrl
      },
    }), '*');
  };

  // native bridge
  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg?.type === 'BOOTSTRAP_READY') {
        if (!webRef.current || !assText || !videoUrl) return;
        webRef.current.postMessage(JSON.stringify({
          type: 'BOOT',
          payload: {
            videoUrl,
            assText,
            fontsBase64,
            ...payload,
          },
        }));
      }
      if (msg?.type === 'ERROR' || msg?.type === 'DEBUG' || msg?.type === 'VIDEO_ERROR') {
        console.log('[PLAYER]', msg);
      }
    } catch {}
  };

  if (!rawHtml || (Platform.OS === 'web' && !htmlWithBase)) {
    return <View style={{ flex: 1, backgroundColor: '#000' }} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {Platform.OS === 'web' ? (
        <iframe
          ref={iframeRef}
          srcDoc={htmlWithBase!}
          style={{ border: 'none', width: '100%', height: '100%' }}
          allow="autoplay; fullscreen"
          onLoad={() => setTimeout(() => tryBoot('onLoad'), 50)}
        />
      ) : (
        <WebView
          ref={webRef}
          originWhitelist={['*']}
          source={{ html: rawHtml! }}
          onMessage={onMessage}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled
          domStorageEnabled
          style={{ flex: 1 }}
        />
      )}

      <View style={styles.controls}>
        <Btn label="◀︎ 5s" onPress={() => send('seekTo', -5)} />
        <Btn label="Play" onPress={() => send('play')} />
        <Btn label="Pause" onPress={() => send('pause')} />
        <Btn label="Subs" onPress={() => send('toggleSubs')} />
        <Btn label="▶︎ 5s" onPress={() => send('seekTo', 5)} />
      </View>
    </View>
  );

  function send(action: 'play'|'pause'|'seekTo'|'toggleSubs', value?: number) {
    const payloadMsg = JSON.stringify({ type:'CONTROL', payload:{ action, value }});
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage(payloadMsg, '*');
    } else {
      webRef.current?.postMessage(payloadMsg);
    }
  }
}

function Btn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.btn}>
      <Text style={styles.btnText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  controls: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  btn: {
    backgroundColor: '#111',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#444',
  },
  btnText: { color: '#fff', fontSize: 14 },
});
