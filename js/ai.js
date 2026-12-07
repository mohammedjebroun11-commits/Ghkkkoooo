// ============ AI coach — rule-based planner, fully explainable, undoable ============
import { EXERCISES, PATHS } from "./data.js";
import { store } from "./store.js";

const LEVEL_ORDER = { beginner: 0, intermediate: 1, advanced: 2 };

export function pickPath(profile) {
  const scored = PATHS.map(p => {
    let score = 0;
    if (p.goal === profile.goal) score += 4;
    if (p.level === profile.level) score += 3;
    else if (LEVEL_ORDER[p.level] < LEVEL_ORDER[profile.level]) score += 1;
    if (p.place === profile.place) score += 2;
    if (profile.equipment && profile.equipment.includes("none") && p.equipment.length === 0) score += 2;
    else if (p.equipment.every(e => !profile.equipment || profile.equipment.includes(e))) score += 1;
    return { p, score };
  }).sort((a, b) => b.score - a.score);
  return scored[0].p;
}

function filterExercises(profile, pool) {
  const eq = profile.equipment || ["none"];
  const hasEq = eq.includes("none") ? ["none"] : eq.concat("none");
  const maxLevel = LEVEL_ORDER[profile.level || "beginner"];
  return pool.filter(ex => {
    if (!hasEq.includes(ex.equipment)) return false;
    if (LEVEL_ORDER[ex.level] > maxLevel) return false;
    return true;
  });
}

export function buildPlan(profile) {
  const path = pickPath(profile);
  const days = profile.daysPerWeek || 3;
  const minutes = profile.sessionMinutes || 30;
  let pool = filterExercises(profile, EXERCISES.filter(ex => path.exerciseIds.includes(ex.id)));
  if (pool.length < 4) pool = filterExercises(profile, EXERCISES);
  const goalPriority = { fatloss: ["cardio", "full-body", "legs", "core"], muscle: ["chest", "back", "legs", "shoulders", "arms", "core", "glutes"], endurance: ["cardio", "legs", "core"], health: ["legs", "core", "full-body", "cardio"] };
  const priority = goalPriority[profile.goal] || goalPriority.health;
  pool.sort((a, b) => {
    const ra = Math.min(...a.muscles.map(m => priority.indexOf(m) < 0 ? 9 : priority.indexOf(m)));
    const rb = Math.min(...b.muscles.map(m => priority.indexOf(m) < 0 ? 9 : priority.indexOf(m)));
    return ra - rb;
  });
  const budget = Math.max(3, Math.round(minutes / 8));
  const chosen = [];
  for (const ex of pool) {
    if (chosen.length >= budget) break;
    chosen.push(ex.id);
  }
  const sportBonus = (profile.sports || []).map(s => ({ football: "jump-lunges", running: "high-knees", boxing: "burpees", yoga: "plank", dancing: "step-jacks", climbing: "plank-shoulder-taps", cycling: "squats", swimming: "glute-bridge", basketball: "jump-squats" }[s])).filter(Boolean);
  for (const id of sportBonus) if (chosen.length < budget && !chosen.includes(id)) {
    const ex = EXERCISES.find(e => e.id === id);
    if (ex && filterExercises(profile, [ex]).length) chosen.push(id);
  }
  return {
    pathId: path.id, daysPerWeek: days, sessionMinutes: minutes, week: 1,
    volume: 100, restAdjust: 0, exerciseIds: chosen,
    createdAt: new Date().toISOString(), history: [],
  };
}

export function weeklyAssessment() {
  const s = store.get();
  if (!s.plan) return null;
  const done = s.sessions.filter(x => {
    const d = new Date(x.date);
    const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
    return d >= weekAgo;
  }).length;
  const target = s.plan.daysPerWeek || 3;
  const adherence = Math.round((done / target) * 100);
  const plan = { ...s.plan, exerciseIds: [...s.plan.exerciseIds] };
  const changes = [];
  if (adherence >= 90) {
    plan.volume = Math.min(130, plan.volume + 10);
    changes.push({ key: "changeVolumeUp", vars: { n: 10, a: adherence }, apply: p => ({ ...p, volume: Math.min(130, p.volume + 10) }) });
  } else if (adherence < 60) {
    plan.volume = Math.max(60, plan.volume - 15);
    changes.push({ key: "changeVolumeDown", vars: { n: 15, a: adherence }, apply: p => ({ ...p, volume: Math.max(60, p.volume - 15) }) });
  }
  if (s.sessions.length >= 4) {
    plan.restAdjust = plan.restAdjust + 10;
    changes.push({ key: "changeRestUp", vars: { n: 10 }, apply: p => ({ ...p, restAdjust: p.restAdjust + 10 }) });
  }
  const highImpact = plan.exerciseIds.map(id => EXERCISES.find(e => e.id === id)).find(e => e && e.impact === "high");
  if (highImpact) {
    const lowAlt = EXERCISES.find(e => e.id === highImpact.altEasier && e.impact === "low");
    if (lowAlt) {
      plan.exerciseIds = plan.exerciseIds.map(id => (id === highImpact.id ? lowAlt.id : id));
      changes.push({ key: "changeSwapLowImpact", vars: {}, apply: p => p });
    }
  }
  return { adherence, done, target, plan, changes };
}

export function assistantReply(text, lang) {
  const s = store.get();
  const planEx = (s.plan?.exerciseIds || []).map(id => EXERCISES.find(e => e.id === id)).filter(Boolean);
  const low = (text || "").toLowerCase();
  const has = (...words) => words.some(w => low.includes(w));
  if (has("تعب", "متعب", " tired", "fatigu", "cansado", "müde", "pain", "ألم", "mal")) {
    return { key: "aiReplyTired", vars: {}, undo: true };
  }
  if (has("وقت", "time", "temps", "tiempo", "zeit", "busy", "مشغول")) {
    return { key: "aiReplyNoTime", vars: {}, undo: true };
  }
  if (has("swap", "استبدل", "change", "بديل", "remplacer", "cambiar", "tauschen")) {
    const a = planEx[0], b = planEx[1];
    if (a && b) return { key: "aiReplySwap", vars: { a: a.name[lang], b: b.name[lang] }, undo: true };
  }
  if (has("harder", "أصعب", "difficile", "más difícil", "schwerer", "stronger", "أقوى")) {
    return { key: "aiReplyHarder", vars: {}, undo: true };
  }
  return { key: "aiGeneric", vars: {}, undo: false };
}
