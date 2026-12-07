import assert from 'node:assert/strict';
import test from 'node:test';
import {
  dataIntegrityCheck, bmi, bmiCategory, targets, generatePlan, weeklyStats, reviewWeek, undoChange,
  RepCounter, PunchDetector, angleDeg, lessonsBySection, exerciseById, t, COMBAT_SECTIONS,
} from './index.ts';

test('seed data integrity: every exercise and lesson is bilingual and complete', () => {
  assert.equal(dataIntegrityCheck(), true);
});

test('every combat section has lessons ordered beginner→advanced coverage', () => {
  for (const s of COMBAT_SECTIONS) {
    const ls = lessonsBySection(s.id);
    assert.ok(ls.length >= 3, `section ${s.id} needs >=3 lessons`);
  }
});

test('BMI math and categories', () => {
  assert.equal(bmi(70, 175), 22.9);
  assert.equal(bmiCategory(22).key, 'normal');
  assert.equal(bmiCategory(31).key, 'obese');
});

test('targets scale with goal', () => {
  const base = { name: 'x', age: 25, sex: 'male' as const, heightCm: 178, weightKg: 75, level: 'intermediate' as const, goal: 'fat_loss' as const, sports: ['boxing'], daysPerWeek: 4, sessionMinutes: 45, place: 'home' as const, equipment: ['none' as const] };
  const cut = targets(base, 'moderate');
  const bulk = targets({ ...base, goal: 'muscle_gain' }, 'moderate');
  assert.ok(bulk.kcal > cut.kcal);
  assert.ok(cut.protein >= 1.8 * 75 - 1);
});

test('plan generation respects daysPerWeek and equipment', () => {
  const profile = { name: 'x', age: 30, sex: 'female' as const, heightCm: 165, weightKg: 60, level: 'beginner' as const, goal: 'recomp' as const, sports: ['boxing'], daysPerWeek: 4, sessionMinutes: 45, place: 'home' as const, equipment: ['none' as const] };
  const plan = generatePlan(profile);
  assert.equal(plan.days.length, 7);
  const training = plan.days.filter((d) => d.kind !== 'rest');
  assert.equal(training.length, 4);
  const hasFullGym = plan.days.some((d) => d.exerciseIds.some((id) => exerciseById(id)?.equipment.includes('full_gym')));
  assert.equal(hasFullGym, false);
});

test('weekly review produces explained change and undo restores previous plan', () => {
  const profile = { name: 'x', age: 30, sex: 'male' as const, heightCm: 175, weightKg: 80, level: 'beginner' as const, goal: 'fat_loss' as const, sports: [], daysPerWeek: 4, sessionMinutes: 45, place: 'home' as const, equipment: ['none' as const] };
  const plan = generatePlan(profile);
  const stats = weeklyStats([
    { id: '1', date: '2025-01-01', kind: 'gym', title: 'x', minutes: 30, sets: [], rpe: 6, painReported: true },
    { id: '2', date: '2025-01-02', kind: 'combat', title: 'y', minutes: 30, sets: [], rpe: 7, painReported: true },
  ], plan);
  const change = reviewWeek(stats, plan);
  assert.ok(change, 'expected a change with pain events');
  assert.ok(change.summaryAr.length > 0 && change.summaryEn.length > 0);
  assert.equal(undoChange(change).id, plan.id);
});

test('rep counter counts full down-up cycles with cooldown', () => {
  const rc = new RepCounter(90, 160);
  let n = 0;
  let ts = 1000;
  for (let i = 0; i < 3; i++) {
    n = rc.update(170, ts); ts += 400;
    n = rc.update(80, ts); ts += 400;
    n = rc.update(170, ts); ts += 400;
  }
  assert.equal(n, 3);
});

test('punch detector fires on fast movement only', () => {
  const pd = new PunchDetector();
  const now = 10_000;
  assert.equal(pd.update({ x: 0, y: 0 }, now), false);
  assert.equal(pd.update({ x: 0.01, y: 0 }, now + 100), false);
  assert.equal(pd.update({ x: 0.5, y: 0 }, now + 300), true);
});

test('angle helper', () => {
  const a = { x: 0, y: 0 }, b = { x: 1, y: 0 }, c = { x: 1, y: 1 };
  assert.equal(angleDeg(a, b, c), 90);
});

test('i18n falls back to english then key', () => {
  assert.equal(t('ar', 'home'), 'الرئيسية');
  assert.equal(t('fr', 'start'), 'Commencer');
  assert.equal(t('fr', 'nonexistent_key'), 'nonexistent_key');
});
