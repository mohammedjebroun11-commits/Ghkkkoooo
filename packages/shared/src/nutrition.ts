import type { Goal, Profile, Sex, Targets } from './types';

/** Mifflin–St Jeor (public formula). Returns kcal/day. */
export function bmr(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  if (sex === 'male') return Math.round(base + 5);
  if (sex === 'female') return Math.round(base - 161);
  return Math.round(base - 78); // unspecified: midpoint
}

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high';

export function tdee(bmrKcal: number, activity: ActivityLevel): number {
  const factor = { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725 }[activity];
  return Math.round(bmrKcal * factor);
}

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

export interface BmiCategory {
  key: 'under' | 'normal' | 'over' | 'obese';
  labelAr: string;
  labelEn: string;
}

/** WHO adult categories. Informational only, not a diagnosis. */
export function bmiCategory(v: number): BmiCategory {
  if (v < 18.5) return { key: 'under', labelAr: 'نقص وزن (أقل من 18.5)', labelEn: 'Underweight (<18.5)' };
  if (v < 25) return { key: 'normal', labelAr: 'وزن طبيعي (18.5–24.9)', labelEn: 'Normal (18.5–24.9)' };
  if (v < 30) return { key: 'over', labelAr: 'زيادة وزن (25–29.9)', labelEn: 'Overweight (25–29.9)' };
  return { key: 'obese', labelAr: 'سمنة (30 فأكثر)', labelEn: 'Obese (30+)' };
}

/** Macro targets from goal. Protein g/kg is per common sports-nutrition ranges. */
export function targets(profile: Profile, activity: ActivityLevel): Targets {
  const b = bmr(profile.sex, profile.weightKg, profile.heightCm, profile.age);
  let kcal = tdee(b, activity);
  const proteinPerKg = { muscle_gain: 1.8, fat_loss: 2.0, recomp: 1.9, endurance: 1.4, combat_skill: 1.6 }[profile.goal];
  const protein = Math.round(proteinPerKg * profile.weightKg);
  const fat = Math.round(0.25 * profile.weightKg * 9 / 9) * 1; // 0.9 g/kg floor-ish; keep simple
  const fatG = Math.round(0.9 * profile.weightKg);
  if (profile.goal === 'fat_loss') kcal = Math.round(kcal * 0.8);
  if (profile.goal === 'muscle_gain') kcal = Math.round(kcal * 1.12);
  const remaining = Math.max(kcal - protein * 4 - fatG * 9, 30 * profile.weightKg);
  const carbs = Math.round(remaining / 4);
  const waterMl = Math.round(profile.weightKg * 35 + profile.sessionMinutes * profile.daysPerWeek * 3);
  return { kcal, protein, carbs, fat: fatG, waterMl };
}

export function scaleMacros(per100g: { kcal: number; protein: number; carbs: number; fat: number }, grams: number) {
  const f = grams / 100;
  return {
    kcal: Math.round(per100g.kcal * f),
    protein: Math.round(per100g.protein * f * 10) / 10,
    carbs: Math.round(per100g.carbs * f * 10) / 10,
    fat: Math.round(per100g.fat * f * 10) / 10,
  };
}

/** Body-fat (Navy) estimate — informational only, error ±3-4%. */
export function navyBodyFat(
  sex: Sex, heightCm: number, waistCm: number, neckCm: number, hipCm?: number
): number | null {
  if (sex === 'unspecified') return null;
  if (sex === 'male') {
    if (!neckCm) return null;
    const v = 495 / (1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm)) - 450;
    return Math.round(Math.max(v, 2) * 10) / 10;
  }
  if (!hipCm || !neckCm) return null;
  const v = 495 / (1.29579 - 0.35004 * Math.log10(waistCm + hipCm - neckCm) + 0.221 * Math.log10(heightCm)) - 450;
  return Math.round(Math.max(v, 5) * 10) / 10;
}
