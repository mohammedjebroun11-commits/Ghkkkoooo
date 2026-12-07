// ============ Local state store (device-only persistence) ============
const KEY = "build-your-time-v1";

const DEFAULTS = {
  lang: null, theme: "light",
  user: null,                 // { name, email, provider }
  consent: null,              // null = not asked, true/false explicit
  profile: {},                // onboarding answers
  onboarded: false,
  plan: null,                 // { pathId, daysPerWeek, sessionMinutes, week, volume, restAdjust, exercisesOverride }
  planHistory: [],            // snapshots for undo
  sessions: [],               // { date, pathId, exerciseIds, sets, minutes, kcal, pain }
  weights: [],                // { date, kg }
  measurements: [],           // { date, waist, hips, chest, arms }
  water: { date: null, count: 0 },
  goals: null,                // { calories, protein, enabled }
  shopping: [],
  reminders: { daily: false, dailyTime: "18:00", warmup: false, weekly: false, quietFrom: "22:00", quietTo: "07:00" },
  sub: { plan: "free", trialStart: null, adDismissed: false },
  assessment: { lastDone: null, pending: false },
  chat: [],
  lastNotified: null,
};

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const parsed = JSON.parse(raw);
    return { ...structuredClone(DEFAULTS), ...parsed };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(stripHealthIfNoConsent(state)));
  } catch { /* storage full/blocked */ }
}

function stripHealthIfNoConsent(s) {
  const out = { ...s };
  if (s.consent !== true) {
    out.profile = { ...s.profile, age: undefined, height: undefined, weight: undefined, injuries: undefined, conditions: undefined, medications: undefined, gender: undefined };
    out.weights = [];
    out.measurements = [];
  }
  return out;
}

export const store = {
  get: () => state,
  set(patch) { state = { ...state, ...patch }; persist(); return state; },
  reset() { state = structuredClone(DEFAULTS); try { localStorage.removeItem(KEY); } catch {} return state; },
  wipeHealth() {
    state.weights = []; state.measurements = []; state.consent = false;
    state.profile = { ...state.profile, age: undefined, height: undefined, weight: undefined, injuries: undefined, conditions: undefined, medications: undefined, gender: undefined };
    persist();
  },
};

export function todayISO(d = new Date()) { return d.toISOString().slice(0, 10); }

export function computeAdherence() {
  const plan = state.plan;
  if (!plan) return { pct: 0, done: 0, target: 0 };
  const weekStart = new Date(); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 7) % 7)); weekStart.setHours(0, 0, 0, 0);
  const done = state.sessions.filter(s => new Date(s.date) >= weekStart).length;
  const target = plan.daysPerWeek || 3;
  return { pct: Math.min(100, Math.round((done / target) * 100)), done, target };
}

export function streakDays() {
  if (!state.sessions.length) return 0;
  const dates = new Set(state.sessions.map(s => s.date.slice(0, 10)));
  let streak = 0;
  const d = new Date();
  while (dates.has(todayISO(d))) { streak++; d.setDate(d.getDate() - 1); }
  return streak;
}

export function achievements() {
  const total = state.sessions.length;
  return [
    { id: "first", icon: "🥇", need: 1 },
    { id: "five", icon: "🔥", need: 5 },
    { id: "ten", icon: "⚡", need: 10 },
    { id: "twentyfive", icon: "🏆", need: 25 },
    { id: "fifty", icon: "👑", need: 50 },
  ].map(a => ({ ...a, unlocked: total >= a.need }));
}
