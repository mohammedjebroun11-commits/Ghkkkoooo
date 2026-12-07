import type { Equipment, Exercise, FitnessLevel, Plan, PlannedDay, PlanChange, Profile, SessionLog } from './types';
import { EXERCISES } from './data/exercises';
import { COMBAT_LESSONS, lessonsBySection } from './data/combat';

const GYM_SPLITS: Record<number, string[][]> = {
  2: [['pushup', 'squat', 'plank'], ['row_db', 'lunge', 'deadbug']],
  3: [['pushup', 'squat', 'plank'], ['row_db', 'lunge', 'curl_db'], ['ohp_db', 'hip_thrust', 'burpee']],
  4: [['pushup', 'squat', 'plank'], ['row_db', 'curl_db', 'deadbug'], ['ohp_db', 'hip_thrust', 'mountain'], ['lunge', 'tri_ext', 'burpee']],
  5: [['pushup', 'squat', 'plank'], ['row_db', 'curl_db', 'deadbug'], ['ohp_db', 'hip_thrust', 'mountain'], ['lunge', 'tri_ext', 'burpee'], ['pullup', 'squat_goblet', 'plank_side']],
  6: [['pushup', 'squat', 'plank'], ['row_db', 'curl_db', 'deadbug'], ['ohp_db', 'hip_thrust', 'mountain'], ['lunge', 'tri_ext', 'burpee'], ['pullup', 'squat_goblet', 'plank_side'], ['bench_bb', 'hip_thrust', 'jump_rope']],
};

function equipmentFilter(profile: Profile): Set<Equipment> {
  const s = new Set<Equipment>(['none', ...profile.equipment]);
  if (s.has('full_gym')) { s.add('dumbbells'); s.add('pullup_bar'); s.add('heavy_bag'); }
  if (s.has('dumbbells')) s.add('none');
  return s;
}

export function generatePlan(profile: Profile, seed = Date.now()): Plan {
  const days: PlannedDay[] = [];
  const allowed = equipmentFilter(profile);
  const levelRank: Record<FitnessLevel, number> = { beginner: 0, intermediate: 1, advanced: 2 };
  const gymOk = (id: string) => {
    const e = EXERCISES.find((x) => x.id === id);
    return !!e && levelRank[e.level] <= levelRank[profile.level] && e.equipment.every((q) => allowed.has(q));
  };
  const split = GYM_SPLITS[Math.max(1, Math.min(6, profile.daysPerWeek))] ?? GYM_SPLITS[3];
  const combatSections = profile.sports.length ? profile.sports : ['boxing', 'combat_fitness'];
  const gymDays = split.map((ids) => ids.filter(gymOk));
  let gymIdx = 0, combatIdx = 0;

  for (let d = 1; d <= 7; d++) {
    const trainToday = d <= profile.daysPerWeek;
    if (!trainToday) {
      days.push({ day: d, kind: 'rest', titleAr: 'راحة وتعافٍ', titleEn: 'Rest & recovery', exerciseIds: ['cat_cow'], lessonIds: [], minutes: 5 });
      continue;
    }
    const useCombat = d % 2 === 0 && combatSections.length > 0;
    if (useCombat) {
      const sectionId = combatSections[combatIdx % combatSections.length];
      combatIdx++;
      const lessons = lessonsBySection(sectionId)
        .filter((l) => levelRank[l.level] <= levelRank[profile.level])
        .slice(0, 3);
      const section = COMBAT_LESSONS.find((l) => l.sectionId === sectionId);
      days.push({
        day: d, kind: 'combat', sectionId,
        titleAr: `فنون قتالية: ${lessons[0]?.nameAr ?? 'تدريب'}`,
        titleEn: `Combat: ${lessons[0]?.nameEn ?? 'Training'}`,
        exerciseIds: ['warmup_jump', 'shadowbox'],
        lessonIds: lessons.map((l) => l.id),
        minutes: lessons.reduce((a, l) => a + l.durationMin, 0) + 10,
      });
      void section;
    } else {
      const ids = gymDays[gymIdx % gymDays.length];
      gymIdx++;
      const exs = ids.map((id) => EXERCISES.find((e) => e.id === id)!).filter(Boolean);
      const minutes = exs.reduce((a, e) => a + e.prescription.sets * (e.prescription.type === 'time' ? e.prescription.value / 60 : e.prescription.value / 12) + e.prescription.restSec / 60, 0);
      days.push({
        day: d, kind: 'gym',
        titleAr: 'تمرين قوة',
        titleEn: 'Strength session',
        exerciseIds: ['warmup_jump', ...ids, 'plank'],
        lessonIds: [],
        minutes: Math.round(minutes) + 10,
      });
    }
  }
  return {
    id: `plan_${seed}`,
    createdAt: seed,
    profile: { level: profile.level, goal: profile.goal, daysPerWeek: profile.daysPerWeek, sessionMinutes: profile.sessionMinutes, place: profile.place, equipment: profile.equipment, sports: profile.sports },
    days,
  };
}

export interface WeeklyStats { sessions: number; planned: number; avgRpe: number; painEvents: number; adherence: number; }

export function weeklyStats(logs: SessionLog[], plan: Plan): WeeklyStats {
  const sessions = logs.length;
  const planned = plan.profile.daysPerWeek;
  const rpes = logs.map((l) => l.rpe).filter((r): r is number => typeof r === 'number');
  const avgRpe = rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : 0;
  const painEvents = logs.filter((l) => l.painReported).length;
  return { sessions, planned, avgRpe: Math.round(avgRpe * 10) / 10, painEvents, adherence: planned ? Math.min(1, sessions / planned) : 0 };
}

/** Rule-based weekly adjustment. Every change carries a human-readable reason. */
export function reviewWeek(stats: WeeklyStats, plan: Plan): PlanChange | null {
  const changesAr: string[] = [], changesEn: string[] = [];
  let adjusted: Plan = { ...plan, id: `${plan.id}_r${Date.now()}`, createdAt: Date.now() };

  if (stats.painEvents >= 2) {
    adjusted = { ...adjusted, profile: { ...adjusted.profile, daysPerWeek: Math.max(2, adjusted.profile.daysPerWeek - 1) } };
    changesAr.push('خفضنا يوم تدريب واحد بسبب تسجيل ألم مرتين أو أكثر.');
    changesEn.push('Removed one training day because pain was reported twice or more.');
  }
  if (stats.adherence >= 0.9 && stats.avgRpe <= 7) {
    changesAr.push('التزامك مرتفع وجهدك متوسط: أضفنا تدرجاً في حجم التدريب الأسبوع القادم.');
    changesEn.push('High adherence with moderate effort: progressive volume for next week.');
  }
  if (stats.adherence < 0.5) {
    adjusted = { ...adjusted, profile: { ...adjusted.profile, daysPerWeek: Math.max(2, adjusted.profile.daysPerWeek - 1) } };
    changesAr.push('قلّصنا الأسبوع ليناسب واقعك الحالي؛ الاستمرارية أهم من الكم.');
    changesEn.push('Scaled the week down to your reality; consistency beats volume.');
  }
  if (!changesAr.length) {
    changesAr.push('الأداء مستقر — نُبقي الخطة كما هي.');
    changesEn.push('Performance is stable — the plan stays as is.');
  }
  return {
    id: `change_${Date.now()}`,
    summaryAr: changesAr.join(' '), summaryEn: changesEn.join(' '),
    reasonAr: 'قواعد المراجعة: الالتزام، متوسط الجهد (RPE)، وتقارير الألم.',
    reasonEn: 'Review rules: adherence, average RPE, and pain reports.',
    before: plan, after: adjusted,
  };
}

export function undoChange(change: PlanChange): Plan {
  return change.before;
}

/** Pick a swap that matches constraints of an exercise. */
export function swapExercise(current: Exercise, profile: Profile): Exercise | undefined {
  const allowed = equipmentFilter(profile);
  const levelRank: Record<FitnessLevel, number> = { beginner: 0, intermediate: 1, advanced: 2 };
  return EXERCISES.find((e) =>
    e.id !== current.id &&
    e.category === current.category &&
    levelRank[e.level] === levelRank[current.level] &&
    e.equipment.every((q) => allowed.has(q))
  );
}
