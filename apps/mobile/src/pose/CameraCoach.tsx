import React, { useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { PunchDetector, RepCounter } from '@fitcombat/shared';
import { useUi } from '@/ui-context';
import { Card } from '@/components/ui';

/**
 * EXPERIMENTAL (beta): on-device rep counting coach.
 *
 * Current scope: numeric rep counting from a pose-landmark stream. The landmark
 * provider is injected by the host screen; this component owns the state machines
 * only (see @fitcombat/shared RepCounter / PunchDetector).
 *
 * Roadmap (documented in docs/ARCHITECTURE.md):
 * - Web: @mediapipe/tasks-vision (Apache-2.0) PoseLandmarker feeding update().
 * - Android: MediaPipe Tasks via a native module or TF Lite pose model.
 *
 * No medical or professional claims: this is a training aid, not a measurement
 * instrument, and its boxing-technique feedback is heuristic only.
 */

export interface PoseFrame {
  landmarks?: { x: number; y: number }[][];
  timestamp: number;
}

export type PoseMode = 'squat' | 'pushup' | 'curl' | 'punch';

const KNEE = [26, 24, 28];     // hip-knee-ankle (right side)
const ELBOW = [14, 12, 16];    // shoulder-elbow-wrist
const WRIST_RIGHT = 16;

export function angleFromLandmarks(lm: { x: number; y: number }[], idx: [number, number, number]): number {
  const [a, b, c] = idx.map((i) => lm[i]).filter(Boolean);
  if (!a || !b || !c) return 0;
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const m = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y);
  if (m === 0) return 0;
  return Math.round(Math.acos(Math.max(-1, Math.min(1, dot / m))) * (180 / Math.PI) * 10) / 10;
}

export function useRepCoach(mode: PoseMode) {
  const counter = useRef(
    mode === 'punch'
      ? null
      : new RepCounter(
          mode === 'pushup' ? 90 : mode === 'curl' ? 50 : 100,
          mode === 'pushup' ? 155 : mode === 'curl' ? 140 : 170
        )
  );
  const punch = useRef(mode === 'punch' ? new PunchDetector() : null);
  const [count, setCount] = useState(0);
  const [hint, setHint] = useState<string | null>(null);

  const update = (frame: PoseFrame) => {
    const lm = frame.landmarks?.[0];
    if (!lm) return;
    if (mode === 'punch' && punch.current) {
      const w = lm[WRIST_RIGHT];
      if (w && punch.current.update(w, frame.timestamp)) {
        setCount(punch.current.count);
        setHint('ضربة! حافظ على الحماية باليد الأخرى');
      }
      return;
    }
    const c = counter.current;
    if (!c) return;
    const idx = mode === 'squat' ? KNEE : ELBOW;
    const angle = angleFromLandmarks(lm, idx as unknown as [number, number, number]);
    if (angle > 0) {
      const n = c.update(angle, frame.timestamp);
      setCount(n);
      if (mode === 'squat' && angle > 160) setHint('انزل أكثر حتى موازاة الفخذ');
      else if (mode === 'pushup' && angle < 70) setHint('جيد! حافظ على الوسط مشدوداً');
    }
  };

  return { count, hint, update, reset: () => { counter.current?.reset(); punch.current?.reset(); setCount(0); } };
}

export function CameraCoach({ mode }: { mode: PoseMode }) {
  const { th } = useUi();
  const { count, hint } = useRepCoach(mode);
  const [supported, setSupported] = useState(Platform.OS !== 'web');

  if (!supported) {
    return (
      <Card th={th} style={{ borderColor: th.border }}>
        <Text style={{ color: th.textDim, lineHeight: 20 }}>
          تحليل الحركة بالكاميرا (تجريبي) يعمل حالياً على أندرويد. على الويب يعمل عبر MediaPipe Tasks في خطة التكامل (docs/ARCHITECTURE.md).
        </Text>
      </Card>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.hud}>
        <Text style={styles.count}>{count}</Text>
        {!!hint && <Text style={styles.hint}>{hint}</Text>}
        <Text style={styles.beta}>تجريبي — أداة تدريبية وليست قياساً احترافياً أو طبياً</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 18, overflow: 'hidden', backgroundColor: '#000', height: 320, justifyContent: 'flex-end' },
  hud: { padding: 16, backgroundColor: 'rgba(0,0,0,0.55)' },
  count: { color: '#fff', fontSize: 44, fontWeight: '900' },
  hint: { color: '#4ade80', fontSize: 15, marginTop: 4 },
  beta: { color: '#94a3b8', fontSize: 11, marginTop: 6 },
});
