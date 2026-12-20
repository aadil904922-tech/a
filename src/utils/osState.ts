import type { FocusTask } from '../types/os';

export function normalizeIngredients(input: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of input) {
    const cleaned = item.trim().toLowerCase();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
  }
  return result;
}

export function parseIngredientInput(raw: string): string[] {
  return normalizeIngredients(raw.split(/[,;\n]+/));
}

const PRIORITY_RANK: Record<FocusTask['priority'], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function sortFocusTasks(tasks: FocusTask[]): FocusTask[] {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (rankDiff !== 0) return rankDiff;
    return a.minutes - b.minutes;
  });
}

export function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export interface DreamWaveLayer {
  frequency: number;
  amplitude: number;
  phase: number;
  hue: number;
  opacity: number;
}

export function computeDreamWaveLayers(seedText: string, vividness: number, sleepHours: number): DreamWaveLayer[] {
  const seed = hashSeed(seedText || 'antara-dream');
  const clampedVivid = Math.min(5, Math.max(1, vividness));
  const clampedHours = Math.min(12, Math.max(3, sleepHours));
  const layers: DreamWaveLayer[] = [];

  const count = 4 + Math.min(3, Math.floor(clampedVivid / 1.5));
  for (let i = 0; i < count; i++) {
    const localSeed = (seed + i * 7919) >>> 0;
    const freq = 0.8 + ((localSeed % 17) / 10) + i * 0.28;
    const amp = 14 + clampedVivid * 6 + ((localSeed >> 4) % 18);
    const phase = ((localSeed >> 8) % 628) / 100;
    // Calm sapphire, indigo, and soft slate-silver palette derived from sleep duration
    const baseHue = 198 + ((clampedHours - 6) * 8) + ((localSeed % 34) - 17);
    const opacity = 0.22 + (i / count) * 0.34;
    layers.push({ frequency: freq, amplitude: amp, phase, hue: baseHue, opacity });
  }
  return layers;
}

export function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveStoredJson<T>(key: string, value: T): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
