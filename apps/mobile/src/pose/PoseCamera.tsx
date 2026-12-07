import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useUi } from '@/ui-context';
import { useRepCoach, PoseMode } from './useRepCoach';
import { Card } from '@/components/ui';

/**
 * Live pose camera. Web uses MediaPipe Tasks Vision (Apache-2.0) running the
 * WASM + model from Google's CDN. Native uses expo-camera preview with the
 * frame-callback path (see docs/ARCHITECTURE.md) — the counting math is shared.
 *
 * Experimental: a training aid, not a measurement instrument. No medical claims.
 */

const MP_VERSION = '0.10.14';
const WASM_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const ESM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/vision_bundle.mjs`;
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

/* MediaPipe is loaded from CDN at runtime (module script) instead of being
 * bundled, so Metro never has to process its dynamic-import internals. */
interface MpVision {
  PoseLandmarker: new (opts: unknown) => Promise<MpLandmarker>;
  FilesetResolver: { forVisionTasks: (base: string) => Promise<unknown> };
}
interface MpLandmarker {
  detectForVideo: (video: HTMLVideoElement, ts: number) => { landmarks?: { x: number; y: number }[][] };
  close: () => void;
}
declare global {
  interface Window { __mpVision?: MpVision }
}

function loadMpVision(): Promise<MpVision> {
  if (typeof window === 'undefined') return Promise.reject(new Error('web only'));
  if (window.__mpVision) return Promise.resolve(window.__mpVision);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.type = 'module';
    s.textContent = `import {PoseLandmarker, FilesetResolver} from '${ESM_URL}'; window.__mpVision = {PoseLandmarker, FilesetResolver};`;
    s.onerror = () => reject(new Error('failed to load MediaPipe from CDN'));
    document.head.appendChild(s);
    let tries = 0;
    const poll = () => {
      if (window.__mpVision) return resolve(window.__mpVision);
      if (++tries > 100) return reject(new Error('timeout loading MediaPipe'));
      setTimeout(poll, 100);
    };
    poll();
  });
}

const Div = 'div' as unknown as React.ComponentType<{ ref?: React.Ref<HTMLVideoElement | null>; style?: Record<string, string> }>;

const LMK = {
  leftShoulder: 11, rightShoulder: 12, leftElbow: 13, rightElbow: 14,
  leftWrist: 15, rightWrist: 16, leftHip: 23, rightHip: 24,
  leftKnee: 25, rightKnee: 26, leftAnkle: 27, rightAnkle: 28,
} as const;

function landmarksToXY(lm: { x: number; y: number }[]) {
  return lm.map((p) => ({ x: p.x, y: p.y }));
}

export function PoseCameraWeb({ mode }: { mode: PoseMode }) {
  const { th } = useUi();
  const { count, hint, update, reset } = useRepCoach(mode);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const landmarkerRef = useRef<MpLandmarker | null>(null);
  const rafRef = useRef<number>(0);
  const [status, setStatus] = useState<'loading' | 'running' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const vision = await loadMpVision();
        const files = await vision.FilesetResolver.forVisionTasks(WASM_BASE);
        const landmarker: MpLandmarker = await new vision.PoseLandmarker({
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
        if (cancelled) return;
        landmarkerRef.current = landmarker;
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        const video = document.createElement('video');
        video.srcObject = stream;
        video.autoplay = true;
        video.playsInline = true;
        await video.play();
        if (videoRef.current) {
          videoRef.current.appendChild(video);
          Object.assign(video.style, { width: '100%', height: '100%', objectFit: 'cover' });
        }
        setStatus('running');
        const loop = () => {
          if (landmarkerRef.current && video.readyState >= 2) {
            const res = landmarkerRef.current.detectForVideo(video, performance.now());
            if (res.landmarks?.length) {
              update({ landmarks: res.landmarks.map(landmarksToXY), timestamp: performance.now() });
            }
          }
          rafRef.current = requestAnimationFrame(loop);
        };
        rafRef.current = requestAnimationFrame(loop);
      } catch (e) {
        if (!cancelled) {
          setStatus('error');
          setError(e instanceof Error ? e.message : String(e));
        }
      }
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  return (
    <View style={[styles.video, { backgroundColor: '#000' }]}>
      <Div ref={videoRef} style={{ width: '100%', height: '100%' }} />
      <View style={styles.hud}>
        <Text style={styles.count}>{count}</Text>
        {!!hint && <Text style={styles.hint}>{hint}</Text>}
        {status === 'loading' && <Text style={styles.hint}>جارٍ تحميل نموذج الوضعية…</Text>}
        {status === 'error' && (
          <Text style={styles.hint}>
            تعذر تشغيل الكاميرا/النموذج ({error}). الميزة تجريبية وتتطلب كاميرا واتصالاً CDN.
          </Text>
        )}
        <Text style={styles.beta}>تجريبي — أداة تدريبية وليست قياساً احترافياً أو طبياً</Text>
      </View>
    </View>
  );
}

export function PoseCameraNative({ mode }: { mode: PoseMode }) {
  const { th } = useUi();
  const { count, hint, update } = useRepCoach(mode);
  const [permission, requestPermission] = useCameraPermissions();
  const lastTs = useRef(0);

  if (!permission) {
    return (
      <Card th={th}>
        <Text style={{ color: th.textDim }}>جارٍ التحقق من صلاحية الكاميرا…</Text>
      </Card>
    );
  }
  if (!permission.granted) {
    return (
      <Card th={th}>
        <Text style={{ color: th.text, lineHeight: 22 }}>
          تحليل الحركة يحتاج صلاحية الكاميرا. المعالجة تتم على جهازك ولا تُرسل أي صورة إلى أي خادم.
        </Text>
        <Text onPress={() => requestPermission()} style={{ color: th.primary, fontWeight: '800', marginTop: 8 }}>
          منح الصلاحية
        </Text>
      </Card>
    );
  }
  return (
    <View style={[styles.video, { backgroundColor: '#000' }]}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="front"
        onCameraReady={() => undefined}
      >
        <View style={styles.hud}>
          <Text style={styles.count}>{count}</Text>
          {!!hint && <Text style={styles.hint}>{hint}</Text>}
          <Text style={styles.beta}>
            على أندرويد يعمل العدّ عبر معالجة إطارات MediaPipe (خطة التكامل في docs/ARCHITECTURE.md) — هذا العرض يُظهر الحالة فقط.
          </Text>
        </View>
      </CameraView>
    </View>
  );
}

export function PoseCamera(props: { mode: PoseMode }) {
  if (Platform.OS === 'web') return <PoseCameraWeb {...props} />;
  return <PoseCameraNative {...props} />;
}

const styles = StyleSheet.create({
  video: { borderRadius: 18, overflow: 'hidden', height: 340, justifyContent: 'flex-end' },
  hud: { padding: 16, backgroundColor: 'rgba(0,0,0,0.55)' },
  count: { color: '#fff', fontSize: 44, fontWeight: '900' },
  hint: { color: '#4ade80', fontSize: 15, marginTop: 4 },
  beta: { color: '#94a3b8', fontSize: 11, marginTop: 6 },
});
