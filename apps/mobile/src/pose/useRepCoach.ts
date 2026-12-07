import { useRef, useState } from 'react';
import { PunchDetector, RepCounter } from '@fitcombat/shared';

export type PoseMode = 'squat' | 'pushup' | 'curl' | 'punch';

const KNEE: [number, number, number] = [26, 24, 28];   // hip-knee-ankle
const ELBOW: [number, number, number] = [14, 12, 16];  // shoulder-elbow-wrist
const WRIST_RIGHT = 16;

export interface PoseFrame {
  landmarks?: { x: number; y: number }[][];
  timestamp: number;
}

export function angleFromLandmarks(lm: { x: number; y: number }[], idx: [number, number, number]): number {
  const a = lm[idx[0]], b = lm[idx[1]], c = lm[idx[2]];
  if (!a || !b || !c) return 0;
  return angleDegLocal(a, b, c);
}

function angleDegLocal(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }): number {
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
    const angle = angleFromLandmarks(lm, mode === 'squat' ? KNEE : ELBOW);
    if (angle > 0) {
      const n = c.update(angle, frame.timestamp);
      setCount(n);
      if (mode === 'squat' && angle > 160) setHint('انزل أكثر حتى موازاة الفخذ');
      else if (mode === 'pushup' && angle < 70) setHint('جيد! حافظ على الوسط مشدوداً');
    }
  };

  return {
    count, hint, update,
    reset: () => { counter.current?.reset(); punch.current?.reset(); setCount(0); },
  };
}
