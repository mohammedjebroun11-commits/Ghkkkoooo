import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  Goal, Lang, MealEntry, Plan, PlanChange, Profile, SessionLog, WeightEntry,
} from '@fitcombat/shared';

export interface Settings {
  lang: Lang;
  dark: boolean;
  reminderEnabled: boolean;
  reminderHour: number;
  quietFrom: number;
  quietTo: number;
  premium: boolean;
  trialEndsAt: number | null;
}

interface State {
  onboarded: boolean;
  authToken: string;
  userEmail: string;
  lastSyncAt: number | null;
  profile: Profile | null;
  healthConsent: boolean;
  plan: Plan | null;
  lastChange: PlanChange | null;
  sessions: SessionLog[];
  meals: MealEntry[];
  weights: WeightEntry[];
  settings: Settings;
  setOnboarded: (v: boolean) => void;
  setAuth: (token: string, email: string) => void;
  clearAuth: () => void;
  applySync: (data: { sessions: SessionLog[]; meals: MealEntry[]; weights: WeightEntry[]; lastSyncAt: number }) => void;
  saveProfile: (p: Profile, consent: boolean) => void;
  setPlan: (p: Plan, change?: PlanChange) => void;
  undoLastChange: () => void;
  logSession: (s: SessionLog) => void;
  addMeal: (m: MealEntry) => void;
  removeMeal: (id: string) => void;
  addWeight: (w: WeightEntry) => void;
  updateSettings: (s: Partial<Settings>) => void;
  wipeHealthData: () => void;
}

const defaultSettings: Settings = {
  lang: 'ar',
  dark: true,
  reminderEnabled: false,
  reminderHour: 18,
  quietFrom: 23,
  quietTo: 7,
  premium: false,
  trialEndsAt: null,
};

const emptyProfile: Profile = {
  name: '', age: 25, sex: 'unspecified', heightCm: 170, weightKg: 70,
  level: 'beginner', goal: 'recomp', sports: [], daysPerWeek: 3,
  sessionMinutes: 45, place: 'home', equipment: ['none'],
};

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      onboarded: false,
      authToken: '',
      userEmail: '',
      lastSyncAt: null,
      profile: null,
      healthConsent: false,
      plan: null,
      lastChange: null,
      sessions: [],
      meals: [],
      weights: [],
      settings: defaultSettings,
      setOnboarded: (v) => set({ onboarded: v }),
      setAuth: (token, email) => set({ authToken: token, userEmail: email }),
      clearAuth: () => set({ authToken: '', userEmail: '', lastSyncAt: null }),
      applySync: (data) => set({
        sessions: data.sessions, meals: data.meals, weights: data.weights, lastSyncAt: data.lastSyncAt,
      }),
      saveProfile: (p, consent) => set({ profile: p, healthConsent: consent }),
      setPlan: (p, change) => set({ plan: p, lastChange: change ?? null }),
      undoLastChange: () => {
        const c = get().lastChange;
        if (c) set({ plan: c.before, lastChange: null });
      },
      logSession: (s) => set({ sessions: [s, ...get().sessions].slice(0, 500) }),
      addMeal: (m) => set({ meals: [m, ...get().meals].slice(0, 1000) }),
      removeMeal: (id) => set({ meals: get().meals.filter((m) => m.id !== id) }),
      addWeight: (w) => set({ weights: [w, ...get().weights.filter((x) => x.date !== w.date)].slice(0, 500) }),
      updateSettings: (s) => set({ settings: { ...get().settings, ...s } }),
      wipeHealthData: () => set({ sessions: [], meals: [], weights: [], profile: null, healthConsent: false, onboarded: false, plan: null, lastChange: null }),
    }),
    {
      name: 'fitcombat-store',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

export const todayStr = () => new Date().toISOString().slice(0, 10);

export function goalLabelAr(goal: Goal): string {
  return {
    muscle_gain: 'بناء العضلات', fat_loss: 'خفض الدهون', recomp: 'إعادة تكوين الجسم',
    endurance: 'التحمل', combat_skill: 'مهارات قتالية',
  }[goal];
}
