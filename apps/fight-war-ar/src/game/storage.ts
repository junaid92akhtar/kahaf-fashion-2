// Local player data with validation and safe defaults.
export type Quality = 'low' | 'medium' | 'high';
export type Difficulty = 'easy' | 'normal' | 'hard' | 'expert';

export interface Settings {
  volume: number; // 0..1
  muted: boolean;
  sensitivity: number; // 0.2..3
  aimSensitivity: number; // multiplier while aiming 0.2..1
  quality: Quality;
  difficulty: Difficulty;
  gyro: boolean;
  haptics: boolean;
  adsZoom: boolean;
  facing: 'environment' | 'user';
}

export interface Stats {
  bestScore: number;
  highestWave: number;
  enemiesDefeated: number;
  shotsFired: number;
  shotsHit: number;
  headshots: number;
  gamesPlayed: number;
  bestByMode: Record<string, number>;
  missionsCompleted: string[];
  selectedWeapon: string;
}

export const DEFAULT_SETTINGS: Settings = {
  volume: 0.7, muted: false, sensitivity: 1, aimSensitivity: 0.55, quality: 'medium',
  difficulty: 'normal', gyro: false, haptics: true, adsZoom: true, facing: 'environment',
};

export const DEFAULT_STATS: Stats = {
  bestScore: 0, highestWave: 0, enemiesDefeated: 0, shotsFired: 0, shotsHit: 0, headshots: 0,
  gamesPlayed: 0, bestByMode: {}, missionsCompleted: [], selectedWeapon: 'm4',
};

const KEY_SETTINGS = 'fwar.settings.v1';
const KEY_STATS = 'fwar.stats.v1';

const num = (v: unknown, d: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d;
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const oneOf = <T extends string>(v: unknown, opts: readonly T[], d: T): T =>
  opts.includes(v as T) ? (v as T) : d;

function read(key: string): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('Could not save local data', e);
  }
}

export function loadSettings(): Settings {
  const s = read(KEY_SETTINGS);
  const d = DEFAULT_SETTINGS;
  return {
    volume: num(s.volume, d.volume, 0, 1),
    muted: bool(s.muted, d.muted),
    sensitivity: num(s.sensitivity, d.sensitivity, 0.2, 3),
    aimSensitivity: num(s.aimSensitivity, d.aimSensitivity, 0.2, 1),
    quality: oneOf(s.quality, ['low', 'medium', 'high'] as const, d.quality),
    difficulty: oneOf(s.difficulty, ['easy', 'normal', 'hard', 'expert'] as const, d.difficulty),
    gyro: bool(s.gyro, d.gyro),
    haptics: bool(s.haptics, d.haptics),
    adsZoom: bool(s.adsZoom, d.adsZoom),
    facing: oneOf(s.facing, ['environment', 'user'] as const, d.facing),
  };
}
export const saveSettings = (s: Settings) => write(KEY_SETTINGS, s);

export function loadStats(): Stats {
  const s = read(KEY_STATS);
  const d = DEFAULT_STATS;
  const bbm: Record<string, number> = {};
  if (s.bestByMode && typeof s.bestByMode === 'object') {
    for (const [k, v] of Object.entries(s.bestByMode as Record<string, unknown>)) bbm[k] = num(v, 0, 0, 1e9);
  }
  return {
    bestScore: num(s.bestScore, 0, 0, 1e9),
    highestWave: num(s.highestWave, 0, 0, 1e5),
    enemiesDefeated: num(s.enemiesDefeated, 0, 0, 1e9),
    shotsFired: num(s.shotsFired, 0, 0, 1e9),
    shotsHit: num(s.shotsHit, 0, 0, 1e9),
    headshots: num(s.headshots, 0, 0, 1e9),
    gamesPlayed: num(s.gamesPlayed, 0, 0, 1e9),
    bestByMode: bbm,
    missionsCompleted: Array.isArray(s.missionsCompleted)
      ? (s.missionsCompleted as unknown[]).filter((x): x is string => typeof x === 'string')
      : [],
    selectedWeapon: typeof s.selectedWeapon === 'string' ? s.selectedWeapon : d.selectedWeapon,
  };
}
export const saveStats = (s: Stats) => write(KEY_STATS, s);
export const resetStats = () => write(KEY_STATS, DEFAULT_STATS);
