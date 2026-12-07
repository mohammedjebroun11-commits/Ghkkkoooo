export type Lang = 'ar' | 'en' | 'fr';

export type Sex = 'male' | 'female' | 'unspecified';

export type FitnessLevel = 'beginner' | 'intermediate' | 'advanced';

export type Goal = 'muscle_gain' | 'fat_loss' | 'recomp' | 'endurance' | 'combat_skill';

export type Equipment =
  | 'none'
  | 'dumbbells'
  | 'bands'
  | 'pullup_bar'
  | 'full_gym'
  | 'heavy_bag';

export type Place = 'home' | 'gym' | 'outdoor';

export interface Profile {
  name: string;
  age: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  level: FitnessLevel;
  goal: Goal;
  sports: string[];
  daysPerWeek: number;
  sessionMinutes: number;
  place: Place;
  equipment: Equipment[];
  injuries?: string;
  medicalNotes?: string;
  medications?: string;
}

export interface Exercise {
  id: string;
  nameAr: string;
  nameEn: string;
  category: 'strength' | 'cardio' | 'mobility' | 'combat' | 'core';
  muscles: string[];
  level: FitnessLevel;
  equipment: Equipment[];
  /** seconds if timed, reps otherwise */
  prescription: { type: 'reps' | 'time'; value: number; sets: number; restSec: number };
  instructionsAr: string;
  instructionsEn: string;
  mistakesAr: string[];
  mistakesEn: string[];
  warning?: string;
  easierId?: string;
  harderId?: string;
}

export interface CombatLesson {
  id: string;
  sectionId: string;
  order: number;
  level: FitnessLevel;
  nameAr: string;
  nameEn: string;
  summaryAr: string;
  summaryEn: string;
  drillsAr: string[];
  drillsEn: string[];
  durationMin: number;
  safetyAr: string;
  safetyEn: string;
}

export interface CombatSection {
  id: string;
  nameAr: string;
  nameEn: string;
  emoji: string;
  focusAr: string;
  focusEn: string;
}

export interface PlannedDay {
  day: number; // 1..7
  kind: 'gym' | 'combat' | 'rest';
  sectionId?: string;
  titleAr: string;
  titleEn: string;
  exerciseIds: string[];
  lessonIds: string[];
  minutes: number;
}

export interface Plan {
  id: string;
  createdAt: number;
  profile: Pick<Profile, 'level' | 'goal' | 'daysPerWeek' | 'sessionMinutes' | 'place' | 'equipment' | 'sports'>;
  days: PlannedDay[];
}

export interface PlanChange {
  id: string;
  summaryAr: string;
  summaryEn: string;
  reasonAr: string;
  reasonEn: string;
  before: Plan;
  after: Plan;
}

export interface SetLog {
  exerciseId: string;
  set: number;
  reps?: number;
  seconds?: number;
  weightKg?: number;
}

export interface SessionLog {
  id: string;
  date: string; // YYYY-MM-DD
  planId?: string;
  day?: number;
  kind: 'gym' | 'combat';
  title: string;
  minutes: number;
  sets: SetLog[];
  rpe?: number;
  painReported?: boolean;
}

export interface MealEntry {
  id: string;
  date: string;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  source?: 'manual' | 'off' | 'wger' | 'ai_photo';
}

export interface WeightEntry {
  date: string;
  kg: number;
  waistCm?: number;
}

export interface Targets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
}

export interface FoodRecord {
  code: string;
  name: string;
  per100g: { kcal: number; protein: number; carbs: number; fat: number };
}
