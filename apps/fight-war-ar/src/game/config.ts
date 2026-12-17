import type { Difficulty } from './storage';

export const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard', 'expert'];

export interface WeaponDef {
  id: string;
  name: string;
  kind: string;
  damage: number;
  headMult: number;
  fireInterval: number; // seconds between shots
  magSize: number;
  reserve: number; // starting reserve ammo in limited modes
  reloadTime: number;
  recoil: number;
  spread: number; // radians hip-fire spread
  zoomFov: number;
  autoCapable: boolean;
  unlockScore: number;
  color: number;
}

export const WEAPONS: WeaponDef[] = [
  { id: 'm4', name: 'M4 Carbine', kind: 'Assault rifle', damage: 34, headMult: 2.5, fireInterval: 0.11, magSize: 30, reserve: 150, reloadTime: 1.9, recoil: 1, spread: 0.012, zoomFov: 45, autoCapable: true, unlockScore: 0, color: 0x2a2d2f },
  { id: 'smg', name: 'Vector SMG', kind: 'Submachine gun', damage: 22, headMult: 2, fireInterval: 0.07, magSize: 35, reserve: 210, reloadTime: 1.6, recoil: 0.7, spread: 0.02, zoomFov: 52, autoCapable: true, unlockScore: 1500, color: 0x3b3a33 },
  { id: 'dmr', name: 'MK14 DMR', kind: 'Marksman rifle', damage: 75, headMult: 3, fireInterval: 0.35, magSize: 10, reserve: 60, reloadTime: 2.4, recoil: 1.8, spread: 0.006, zoomFov: 28, autoCapable: false, unlockScore: 4000, color: 0x4a3f2f },
];

export const weaponById = (id: string) => WEAPONS.find(w => w.id === id) ?? WEAPONS[0];

export type ModeId = 'survival' | 'training' | 'mission' | 'timeattack' | 'versus' | 'coop';

export interface MissionDef {
  id: string;
  name: string;
  brief: string;
  kind: 'eliminate' | 'headshots' | 'survive';
  target: number;
  ammo: number; // total rounds incl. magazine
}

export const MISSIONS: MissionDef[] = [
  { id: 'm1', name: 'Clear the Perimeter', brief: 'Eliminate 12 hostiles before your ammo runs out.', kind: 'eliminate', target: 12, ammo: 150 },
  { id: 'm2', name: 'Precision Strike', brief: 'Land 6 confirmed headshot eliminations.', kind: 'headshots', target: 6, ammo: 120 },
  { id: 'm3', name: 'Hold the Line', brief: 'Survive the assault for 90 seconds.', kind: 'survive', target: 90, ammo: 240 },
];

export const MODES: { id: ModeId; name: string; desc: string }[] = [
  { id: 'survival', name: 'Survival', desc: 'Endless waves. Rising difficulty. Limited ammo.' },
  { id: 'training', name: 'Training', desc: 'Stationary targets, unlimited ammo, accuracy stats.' },
  { id: 'mission', name: 'Missions', desc: 'Objective-based operations with limited ammo.' },
  { id: 'timeattack', name: 'Time Attack', desc: '60 seconds. Score as much as you can.' },
  { id: 'versus', name: 'Solo vs AI', desc: 'Three rounds against an elite AI fireteam.' },
  { id: 'coop', name: 'Co-op Survival', desc: 'Online team survival with 2–4 players.' },
];

export interface DifficultyDef { hp: number; dmg: number; speed: number; accuracy: number; cooldown: number; resources: number; heal: number }
export const DIFFICULTY: Record<Difficulty, DifficultyDef> = {
  easy: { hp: 0.8, dmg: 0.6, speed: 0.8, accuracy: 0.6, cooldown: 1.4, resources: 1.2, heal: 30 },
  normal: { hp: 1, dmg: 1, speed: 1, accuracy: 1, cooldown: 1, resources: 1, heal: 20 },
  hard: { hp: 1.3, dmg: 1.4, speed: 1.2, accuracy: 1.3, cooldown: 0.75, resources: 1, heal: 15 },
  expert: { hp: 1.6, dmg: 1.8, speed: 1.4, accuracy: 1.55, cooldown: 0.6, resources: 0.5, heal: 8 },
};
