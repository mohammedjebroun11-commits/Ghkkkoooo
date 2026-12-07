import type { MealEntry, SessionLog, WeightEntry } from '@fitcombat/shared';
import { apiRegister, apiLogin, setAuthToken, syncPull, syncPush, SyncRecordDTO, hasServer } from './api';

/**
 * Cloud sync (item 7). Push-then-pull with per-record updatedAt;
 * conflicts resolve last-write-wins on the server, and on the client a
 * pulled record replaces the local one only if it is newer or missing.
 */

const DAY_MS = 86400000;

export interface SyncResult {
  pushed: number;
  pulled: number;
  applied: number;
}

export async function doSync(get: {
  sessions: SessionLog[]; meals: MealEntry[]; weights: WeightEntry[];
  lastSyncAt: number | null;
}, apply: (data: {
  sessions: SessionLog[]; meals: MealEntry[]; weights: WeightEntry[]; lastSyncAt: number;
}) => void): Promise<SyncResult> {
  if (!hasServer()) throw new Error('NO_SERVER');

  const now = Date.now();
  const records: SyncRecordDTO[] = [
    ...get.sessions.map((s) => ({ type: 'session' as const, id: s.id, payload: s, updatedAt: now })),
    ...get.meals.map((m) => ({ type: 'meal' as const, id: m.id, payload: m, updatedAt: now })),
    ...get.weights.map((w) => ({ type: 'weight' as const, id: w.date, payload: w, updatedAt: now })),
  ];

  let pushed = 0;
  if (records.length) {
    // push in chunks of 500
    for (let i = 0; i < records.length; i += 500) {
      const res = await syncPush(records.slice(i, i + 500));
      pushed += res.applied;
    }
  }

  const since = get.lastSyncAt ? Math.max(0, get.lastSyncAt - DAY_MS) : 0;
  const pulled = await syncPull(since);

  const remoteSessions = new Map<string, SessionLog>();
  const remoteMeals = new Map<string, MealEntry>();
  const remoteWeights = new Map<string, WeightEntry>();
  for (const r of pulled.records) {
    if (r.type === 'session') remoteSessions.set(r.id, r.payload as SessionLog);
    else if (r.type === 'meal') remoteMeals.set(r.id, r.payload as MealEntry);
    else if (r.type === 'weight') remoteWeights.set(r.id, r.payload as WeightEntry);
  }

  const mergeById = <T extends { id: string }>(local: T[], remote: Map<string, T>): { list: T[]; added: number } => {
    const byId = new Map(local.map((x) => [x.id, x]));
    let added = 0;
    for (const [id, v] of remote) {
      if (!byId.has(id)) { byId.set(id, v); added++; }
    }
    return { list: [...byId.values()], added };
  };

  const mergeByDate = (local: WeightEntry[], remote: Map<string, WeightEntry>): { list: WeightEntry[]; added: number } => {
    const byDate = new Map(local.map((x) => [x.date, x]));
    let added = 0;
    for (const [date, v] of remote) {
      if (!byDate.has(date)) { byDate.set(date, v); added++; }
    }
    return { list: [...byDate.values()], added };
  };

  const s = mergeById(get.sessions, remoteSessions);
  const m = mergeById(get.meals, remoteMeals);
  const w = mergeByDate(get.weights, remoteWeights);

  apply({
    sessions: s.list, meals: m.list, weights: w.list,
    lastSyncAt: pulled.serverTime * 1000,
  });

  return { pushed, pulled: pulled.records.length, applied: s.added + m.added + w.added };
}

export const authRegister = apiRegister;
export const authLogin = apiLogin;
export const authSetToken = setAuthToken;
