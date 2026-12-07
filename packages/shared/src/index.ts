import { EXERCISES, exerciseById, MUSCLES_AR } from './data/exercises';
import { COMBAT_LESSONS, COMBAT_SECTIONS, lessonsBySection } from './data/combat';
import { t, isRTL, LANGS } from './i18n';
import { bmr, tdee, bmi, bmiCategory, targets, navyBodyFat, scaleMacros } from './nutrition';
import { generatePlan, weeklyStats, reviewWeek, undoChange, swapExercise } from './planner';

export * from './types';
export { t, isRTL, LANGS };
export { bmr, tdee, bmi, bmiCategory, targets, navyBodyFat, scaleMacros };
export { generatePlan, weeklyStats, reviewWeek, undoChange, swapExercise };

export { EXERCISES, exerciseById, MUSCLES_AR };
export { COMBAT_SECTIONS, COMBAT_LESSONS, lessonsBySection, lessonById } from './data/combat';

/** Rep-counting state machine (original TypeScript implementation, FSM concept only). */
export class RepCounter {
  private state: 'up' | 'down' = 'up';
  private count = 0;
  private lastTs = 0;
  private cooldownMs: number;
  private downThreshold: number;
  private upThreshold: number;

  constructor(downThreshold: number, upThreshold: number, cooldownMs = 350) {
    this.downThreshold = downThreshold;
    this.upThreshold = upThreshold;
    this.cooldownMs = cooldownMs;
  }

  /** angle in degrees (e.g. elbow or knee). Returns current rep count. */
  update(angle: number, now = Date.now()): number {
    if (this.state === 'up' && angle < this.downThreshold) {
      this.state = 'down';
    } else if (this.state === 'down' && angle > this.upThreshold && now - this.lastTs > this.cooldownMs) {
      this.state = 'up';
      this.count++;
      this.lastTs = now;
    }
    return this.count;
  }
  get reps() { return this.count; }
  reset() { this.count = 0; this.state = 'up'; }
}

/** Punch detector (concept re-implemented from scratch: speed + extension + cooldown). */
export class PunchDetector {
  private last: { x: number; y: number; t: number } | null = null;
  private lastFired = 0;
  count = 0;

  update(wrist: { x: number; y: number }, now = Date.now(), minSpeed = 1.5, cooldownMs = 250): boolean {
    if (!this.last) { this.last = { ...wrist, t: now }; return false; }
    const dt = Math.max(now - this.last.t, 1);
    const dist = Math.hypot(wrist.x - this.last.x, wrist.y - this.last.y);
    const speed = dist / (dt / 1000);
    const fired = speed > minSpeed && now - this.lastFired > cooldownMs;
    this.last = { ...wrist, t: now };
    if (fired) { this.lastFired = now; this.count++; }
    return fired;
  }
  reset() { this.count = 0; this.last = null; this.lastFired = 0; }
}

export interface PoseLandmark { x: number; y: number; z?: number; visibility?: number }

export function angleDeg(a: PoseLandmark, b: PoseLandmark, c: PoseLandmark): number {
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const m = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y);
  if (m === 0) return 0;
  return Math.round(Math.acos(Math.max(-1, Math.min(1, dot / m))) * (180 / Math.PI) * 10) / 10;
}

export function dataIntegrityCheck(): boolean {
  if (!EXERCISES.every((e) => e.nameAr && e.nameEn && e.instructionsAr && e.instructionsEn && e.mistakesAr.length > 0)) return false;
  if (!COMBAT_LESSONS.every((l) => l.nameAr && l.nameEn && l.safetyAr && l.safetyEn && l.drillsAr.length > 0 && l.drillsEn.length > 0)) return false;
  for (const s of COMBAT_SECTIONS) if (!lessonsBySection(s.id).length) return false;
  return true;
}
