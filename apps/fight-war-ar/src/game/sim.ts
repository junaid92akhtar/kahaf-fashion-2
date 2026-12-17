// Deterministic co-op battle simulation. The server runs it as the single source of truth;
// clients only render its snapshots. Same seed + same ordered events => same result.
import { DIFFICULTY, weaponById } from './config';
import type { Difficulty } from './storage';

export const TICK = 100; // ms
export const START_DELAY = 8000; // ms between "start" and first wave (camera setup time)

export type SimEnemyState = 'IDLE' | 'PATROL' | 'ALERT' | 'ATTACK' | 'DAMAGED' | 'DEFEATED';

export interface SimEnemy {
  id: number; yaw: number; dist: number; hp: number; maxHp: number;
  st: SimEnemyState; prev: SimEnemyState; stT: number; atkT: number; dir: number;
  tgt: string; spd: number; dmg: number; acc: number; range: number; interval: number;
  fired: number; age: number; by: string;
}

export interface SimPlayer {
  id: string; hp: number; down: boolean; left: boolean;
  score: number; shots: number; hits: number; kills: number; head: number;
  lastShot: number; allowance: number; streak: number;
}

export interface SimState {
  t: number; wave: number; toSpawn: number; spawnT: number; inter: number;
  rng: number; nextId: number; enemies: SimEnemy[]; players: Record<string, SimPlayer>;
  order: string[]; team: number; diff: Difficulty; waveTarget: number; revive: boolean;
  ended: null | { success: boolean; reason: string; at: number };
}

export interface ShotPayload { w: string; n: number; h: { e: number; z: 'head' | 'body' }[] }
export interface SimEvent { pid: string; kind: string; rel: number; payload: unknown }

function rand(s: SimState) {
  // mulberry32
  let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createSim(seed: number, ids: string[], diff: Difficulty, waveTarget: number, revive: boolean): SimState {
  const players: Record<string, SimPlayer> = {};
  for (const id of ids) {
    players[id] = { id, hp: 100, down: false, left: false, score: 0, shots: 0, hits: 0, kills: 0, head: 0, lastShot: -1e9, allowance: 10, streak: 0 };
  }
  return {
    t: -START_DELAY, wave: 0, toSpawn: 0, spawnT: 0, inter: 0, rng: seed | 0, nextId: 1, enemies: [], players,
    order: ids, team: 0, diff: DIFFICULTY[diff] ? diff : 'normal', waveTarget, revive, ended: null,
  };
}

const alivePlayers = (s: SimState) => s.order.filter(id => !s.players[id].down && !s.players[id].left);
const n = (s: SimState) => Math.max(1, s.order.filter(id => !s.players[id].left).length);

function startWave(s: SimState) {
  s.wave++;
  const count = n(s);
  s.toSpawn = Math.round((4 + s.wave * 2) * (1 + 0.5 * (count - 1)));
  s.spawnT = 1000;
  const heal = DIFFICULTY[s.diff].heal;
  for (const id of s.order) {
    const p = s.players[id];
    if (p.left) continue;
    if (p.down && s.revive && s.wave > 1) { p.down = false; p.hp = 50; }
    else if (!p.down && s.wave > 1) p.hp = Math.min(100, p.hp + heal);
  }
}

function spawn(s: SimState) {
  const d = DIFFICULTY[s.diff];
  const count = n(s);
  const scale = 1 + Math.max(0, s.wave - 1) * 0.12;
  const alive = alivePlayers(s);
  const yawBase = (rand(s) - 0.5) * 2.2;
  s.enemies.push({
    id: s.nextId++, yaw: yawBase, dist: 22 + rand(s) * 10,
    hp: Math.round(100 * d.hp * scale * (1 + 0.25 * (count - 1))), maxHp: 0,
    st: 'IDLE', prev: 'IDLE', stT: 0, atkT: 0, dir: rand(s) < 0.5 ? -1 : 1,
    tgt: alive[Math.floor(rand(s) * alive.length)] ?? '',
    spd: 2.2 * d.speed * Math.min(1.6, 0.85 + scale * 0.15),
    dmg: Math.round(7 * d.dmg * Math.min(2, scale)),
    acc: Math.min(0.85, 0.4 * d.accuracy * Math.min(1.6, scale)),
    range: 6 + rand(s) * 4,
    interval: 2400 / Math.min(1.8, scale) * d.cooldown,
    fired: 0, age: 0, by: '',
  });
  const e = s.enemies[s.enemies.length - 1];
  e.maxHp = e.hp;
  e.atkT = e.interval * (0.6 + rand(s) * 0.6);
}

function go(e: SimEnemy, st: SimEnemyState) {
  if (e.st === 'DEFEATED') return;
  if (st === 'DAMAGED' && e.st !== 'DAMAGED') e.prev = e.st;
  e.st = st;
  e.stT = 0;
}

function tick(s: SimState) {
  s.t += TICK;
  if (s.ended || s.t <= 0) return;
  const dt = TICK / 1000;
  if (s.wave === 0) startWave(s);
  for (const e of s.enemies) {
    e.stT += TICK;
    e.age += TICK;
    switch (e.st) {
      case 'IDLE': if (e.stT > 800) go(e, 'PATROL'); break;
      case 'PATROL':
        e.yaw += e.dir * dt * e.spd * 0.25 / e.dist;
        e.dist -= dt * e.spd * 0.3;
        if (Math.abs(e.yaw) > 1.2) e.dir = -Math.sign(e.yaw);
        if (e.stT > 1600 + (e.id % 3) * 400) go(e, 'ALERT');
        break;
      case 'ALERT':
        e.dist -= dt * e.spd;
        if (e.dist <= e.range) { e.dist = e.range; go(e, 'ATTACK'); }
        break;
      case 'ATTACK': {
        e.atkT -= TICK;
        if (e.atkT <= 0) {
          e.atkT = e.interval * (0.85 + rand(s) * 0.3);
          const alive = alivePlayers(s);
          if (!alive.includes(e.tgt)) e.tgt = alive[Math.floor(rand(s) * alive.length)] ?? '';
          const p = s.players[e.tgt];
          e.fired++;
          if (p) {
            const close = Math.min(1.2, Math.max(0.5, 1.2 - e.dist / 20));
            if (rand(s) < e.acc * close) {
              p.hp = Math.max(0, p.hp - e.dmg);
              if (p.hp === 0) p.down = true;
            }
          }
        }
        break;
      }
      case 'DAMAGED':
        if (e.stT > 350) go(e, e.prev === 'ATTACK' || e.prev === 'ALERT' ? e.prev : 'ALERT');
        break;
      case 'DEFEATED': break;
    }
    e.dist = Math.max(e.range, e.dist);
  }
  s.enemies = s.enemies.filter(e => !(e.st === 'DEFEATED' && e.stT > 1600));

  const living = s.enemies.filter(e => e.st !== 'DEFEATED').length;
  const maxActive = Math.min(Math.round((2 + s.wave) * (1 + 0.35 * (n(s) - 1))), 10);
  if (s.inter > 0) {
    s.inter -= TICK;
    if (s.inter <= 0) startWave(s);
  } else if (s.toSpawn > 0) {
    s.spawnT -= TICK;
    if (s.spawnT <= 0 && living < maxActive) {
      spawn(s);
      s.toSpawn--;
      s.spawnT = Math.max(500, 2400 - s.wave * 150) / Math.sqrt(n(s));
    }
  } else if (s.enemies.length === 0) {
    if (s.wave >= s.waveTarget) s.ended = { success: true, reason: 'MISSION COMPLETE', at: s.t };
    else s.inter = 3000;
  }
  if (alivePlayers(s).length === 0) s.ended = { success: false, reason: 'SQUAD ELIMINATED', at: s.t };
}

export function stepTo(s: SimState, target: number) {
  // Cap catch-up work so a long-idle room can't stall a request.
  if (target - s.t > 600_000) s.t = target - 600_000;
  while (s.t + TICK <= target) tick(s);
}

/** Validates and applies one player event. Untrusted input: everything is checked here. */
export function applyEvent(s: SimState, ev: SimEvent) {
  const p = s.players[ev.pid];
  if (!p || s.ended) return;
  if (ev.kind === 'leave') { p.left = true; p.down = true; return; }
  if (ev.kind !== 'shots' || p.down || p.left || s.t <= 0) return;
  const pl = ev.payload as Partial<ShotPayload> | null;
  if (!pl || typeof pl.n !== 'number' || !Array.isArray(pl.h)) return;
  const w = weaponById(String(pl.w));
  // Rate limit: shots can't exceed what the weapon's fire rate allows since the last batch.
  p.allowance = Math.min(w.magSize, p.allowance + Math.max(0, s.t - p.lastShot) / (w.fireInterval * 1000) * 1.15);
  p.lastShot = s.t;
  const shots = Math.max(0, Math.min(Math.floor(pl.n), Math.floor(p.allowance), 40));
  p.allowance -= shots;
  p.shots += shots;
  const seen = new Set<number>();
  let hitCount = 0;
  for (const h of pl.h.slice(0, shots)) {
    if (!h || typeof h.e !== 'number') continue;
    const e = s.enemies.find(x => x.id === h.e);
    // Enemy must exist, be alive and have been visible for a moment.
    if (!e || e.st === 'DEFEATED' || e.age < 300) continue;
    const head = h.z === 'head';
    hitCount++;
    p.hits++;
    p.streak++;
    const mult = 1 + Math.min(p.streak, 20) * 0.05;
    const pts = Math.round(10 * mult);
    p.score += pts; s.team += pts;
    e.hp -= w.damage * (head ? w.headMult : 1);
    if (e.hp <= 0) {
      e.hp = 0;
      e.st = 'DEFEATED'; // exactly once: later hits see DEFEATED and are ignored
      e.stT = 0;
      e.by = p.id;
      p.kills++;
      if (head) p.head++;
      const kp = Math.round((100 + (head ? 50 : 0) + s.wave * 10) * mult);
      p.score += kp; s.team += kp;
    } else if (!seen.has(e.id)) {
      go(e, 'DAMAGED');
    }
    seen.add(e.id);
  }
  if (shots > 0 && hitCount === 0) p.streak = 0;
}

export interface Snapshot {
  t: number; wave: number; inter: number; toSpawn: number; team: number;
  ended: SimState['ended']; waveTarget: number;
  enemies: { id: number; yaw: number; dist: number; hp: number; maxHp: number; st: SimEnemyState; fired: number; by: string }[];
  players: { id: string; hp: number; down: boolean; left: boolean; score: number; shots: number; hits: number; kills: number; head: number }[];
}

export function snapshot(s: SimState): Snapshot {
  return {
    t: s.t, wave: s.wave, inter: s.inter, toSpawn: s.toSpawn, team: s.team, ended: s.ended, waveTarget: s.waveTarget,
    enemies: s.enemies.map(e => ({ id: e.id, yaw: +e.yaw.toFixed(3), dist: +e.dist.toFixed(2), hp: Math.round(e.hp), maxHp: e.maxHp, st: e.st, fired: e.fired, by: e.by })),
    players: s.order.map(id => {
      const p = s.players[id];
      return { id, hp: p.hp, down: p.down, left: p.left, score: p.score, shots: p.shots, hits: p.hits, kills: p.kills, head: p.head };
    }),
  };
}
