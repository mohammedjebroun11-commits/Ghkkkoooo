import Constants from 'expo-constants';
import type { MealEntry, SessionLog, WeightEntry } from '@fitcombat/shared';

/** Central server client. The server URL comes from app config or env; the
 * auth token lives in memory + persisted store (never hardcoded). */

export function apiUrl(): string {
  const extra = Constants.expoConfig?.extra as { apiUrl?: string } | undefined;
  return extra?.apiUrl || process.env.EXPO_PUBLIC_API_URL || '';
}

export function hasServer(): boolean {
  return apiUrl().length > 0;
}

let authToken = '';
export function setAuthToken(t: string) { authToken = t; }
export function hasAuth(): boolean { return authToken.length > 0; }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const base = apiUrl();
  if (!base) throw new Error('NO_SERVER');
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`HTTP_${res.status}: ${body.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

export interface AuthResponse { token: string; userId: number }

export const apiRegister = (email: string, password: string) =>
  call<AuthResponse>('/api/auth/register', { method: 'POST', body: JSON.stringify({ email, password }) });

export const apiLogin = (email: string, password: string) =>
  call<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });

export interface SyncRecordDTO {
  type: 'session' | 'meal' | 'weight';
  id: string;
  payload: SessionLog | MealEntry | WeightEntry;
  updatedAt: number;
}

export const syncPush = (records: SyncRecordDTO[]) =>
  call<{ applied: number }>('/api/sync', { method: 'POST', body: JSON.stringify({ records }) });

export const syncPull = (since: number) =>
  call<{ records: SyncRecordDTO[]; serverTime: number }>(`/api/sync?since=${since}`);

export interface MealEstimateDTO {
  name: string; kcal: number; protein: number; carbs: number; fat: number;
  confidence: string; notice: string; source: string;
}

export const analyzeMealPhoto = (imageBase64: string, mimeType: string, note?: string) =>
  call<MealEstimateDTO>('/api/coach/analyze-meal', {
    method: 'POST',
    body: JSON.stringify({ imageBase64, mimeType, note }),
  });
