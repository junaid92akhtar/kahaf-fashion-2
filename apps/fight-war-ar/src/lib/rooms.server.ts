import { zite } from 'zitejs/db';
import { ZiteError } from 'zitejs/start';
import { applyEvent, createSim, snapshot, stepTo, type SimEvent, type SimState, type Snapshot } from '../game/sim';
import type { Difficulty } from '../game/storage';

export const LOBBY_TTL = 30 * 60_000; // idle lobby expiry
export const MATCH_TTL = 10 * 60_000; // idle match expiry
export const CONNECTED_MS = 6_000;
export const HOST_TIMEOUT_MS = 20_000;
export const CHECKPOINT_LAG = 3_000; // events newer than this may still be arriving

export type Room = NonNullable<Awaited<ReturnType<typeof zite.gameRooms.findOne>>>;
export type RoomPlayer = NonNullable<Awaited<ReturnType<typeof zite.roomPlayers.findOne>>>;

export async function hashToken(token: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join('');
}

export const normCode = (c: string) => c.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function getRoom(code: string) {
  const room = await zite.gameRooms.findOne({ filters: { code: normCode(code) } });
  if (!room) throw new ZiteError('NOT_FOUND', 'Room not found. Check the code and try again.');
  if (isExpired(room, Date.now())) throw new ZiteError('NOT_FOUND', 'This room has expired. Create a new one.');
  return room;
}

export function isExpired(room: Room, now: number) {
  const idle = now - (room.lastActivityMs ?? room.createdMs ?? 0);
  return room.status === 'playing' ? idle > MATCH_TTL : idle > LOBBY_TTL;
}

export const roomPlayers = async (code: string) =>
  (await zite.roomPlayers.findAll({ filters: { roomCode: code }, limit: 50, sort: [{ field: 'joinedMs', direction: 'asc' }] })).records;

/** Verifies the caller owns this seat in the room. */
export async function authPlayer(code: string, playerId: string, token: string) {
  const room = await getRoom(code);
  const players = await roomPlayers(room.code!);
  const me = players.find(p => p.playerId === playerId);
  if (!me || me.tokenHash !== (await hashToken(token))) throw new ZiteError('FORBIDDEN', 'You are not a member of this room.');
  if (me.left && room.status !== 'lobby') throw new ZiteError('FORBIDDEN', 'You left this match.');
  return { room, players, me };
}

export async function touch(room: Room, me: RoomPlayer, now: number) {
  const writes: Promise<unknown>[] = [zite.roomPlayers.update({ id: me.id, record: { lastSeenMs: now } })];
  if (now - (room.lastActivityMs ?? 0) > 15_000) writes.push(zite.gameRooms.update({ id: room.id, record: { lastActivityMs: now } }));
  await Promise.all(writes);
}

/** Host migration: a disconnected or departed host hands over to the longest-connected player. */
export async function ensureHost(room: Room, players: RoomPlayer[], now: number) {
  const host = players.find(p => p.playerId === room.hostPlayerId);
  const hostGone = !host || host.left || now - (host.lastSeenMs ?? 0) > HOST_TIMEOUT_MS;
  if (!hostGone) return room.hostPlayerId!;
  const next = players.find(p => !p.left && now - (p.lastSeenMs ?? 0) < CONNECTED_MS);
  if (next && next.playerId !== room.hostPlayerId) {
    await zite.gameRooms.update({ id: room.id, record: { hostPlayerId: next.playerId } });
    return next.playerId!;
  }
  return room.hostPlayerId!;
}

export function publicRoom(room: Room, players: RoomPlayer[], hostId: string, meId: string, now: number) {
  return {
    code: room.code!,
    status: (room.status ?? 'lobby') as 'lobby' | 'playing' | 'ended',
    hostId,
    isHost: hostId === meId,
    maxPlayers: room.maxPlayers ?? 4,
    difficulty: (room.difficulty ?? 'normal') as Difficulty,
    waveTarget: room.waveTarget ?? 5,
    revive: !!room.reviveEnabled,
    locked: !!room.locked,
    matchStartMs: room.matchStartMs ?? 0,
    serverNow: now,
    expiresInMs: Math.max(0, LOBBY_TTL - (now - (room.lastActivityMs ?? now))),
    results: room.results ? (JSON.parse(room.results) as Snapshot) : null,
    players: players.filter(p => !p.left).map(p => {
      const ago = now - (p.lastSeenMs ?? 0);
      return {
        id: p.playerId!, name: p.name ?? 'Soldier', avatar: p.avatar ?? 'shield', ready: !!p.ready,
        connection: (ago < CONNECTED_MS ? 'online' : ago < 30_000 ? 'reconnecting' : 'offline') as 'online' | 'reconnecting' | 'offline',
        isMe: p.playerId === meId,
      };
    }),
  };
}

/** Removes expired rooms with their players and events (bounded work per call). */
export async function cleanupExpired(now: number) {
  const { records } = await zite.gameRooms.findAll({ filters: { lastActivityMs: { lt: now - LOBBY_TTL } }, limit: 3 });
  for (const room of records) {
    const [pl, ev] = await Promise.all([
      zite.roomPlayers.findAll({ filters: { roomCode: room.code }, limit: 50 }),
      zite.matchEvents.findAll({ filters: { roomCode: room.code }, limit: 200 }),
    ]);
    await Promise.all([...pl.records.map(r => zite.roomPlayers.delete({ id: r.id })), ...ev.records.map(r => zite.matchEvents.delete({ id: r.id }))]);
    if (!ev.hasMore) await zite.gameRooms.delete({ id: room.id });
  }
}

interface Checkpoint { state: SimState; cutoffMs: number }

/**
 * Server-authoritative match state: replay the validated event log on top of the last
 * checkpoint. Events are ordered by server receive time, then sequence number, so every
 * caller derives the same result and an enemy is defeated exactly once.
 */
export async function resolveMatch(room: Room, now: number) {
  const start = room.matchStartMs ?? now;
  let cp: Checkpoint | null = null;
  try { cp = room.checkpoint ? (JSON.parse(room.checkpoint) as Checkpoint) : null; } catch { cp = null; }
  if (!cp) {
    const order = JSON.parse(room.playerOrder ?? '[]') as string[];
    const sim = createSim(room.matchSeed ?? 1, order, (room.difficulty ?? 'normal') as Difficulty, room.waveTarget ?? 5, !!room.reviveEnabled);
    // createSim starts the clock at -START_DELAY relative to the first wave; matchStartMs marks "start pressed".
    cp = { state: sim, cutoffMs: start - 1 };
  }
  const state = cp.state;
  const rel = (ms: number) => ms - start - 8000; // sim t=0 is the first wave
  const { rows } = await zite.sql({
    query: 'SELECT "playerId", "kind", "serverMs", "payload" FROM "MatchEvents" WHERE "roomCode" = $1 AND "serverMs" > $2 ORDER BY "serverMs" ASC, "seq" ASC LIMIT 2000',
    params: [room.code, cp.cutoffMs],
  });
  const events: (SimEvent & { ms: number })[] = rows.map(r => {
    let payload: unknown = null;
    try { payload = JSON.parse(String(r.payload ?? 'null')); } catch { /* invalid payload ignored */ }
    const ms = Number(r.serverMs);
    return { pid: String(r.playerId), kind: String(r.kind), rel: rel(ms), payload, ms };
  });

  const cutoff = now - CHECKPOINT_LAG;
  let saved: string | null = null;
  let i = 0;
  for (; i < events.length && events[i].ms <= cutoff; i++) {
    stepTo(state, events[i].rel);
    applyEvent(state, events[i]);
  }
  stepTo(state, rel(cutoff));
  if (cutoff - cp.cutoffMs > 1500 && state.t > -8000) {
    saved = JSON.stringify({ state, cutoffMs: cutoff } satisfies Checkpoint);
  }
  for (; i < events.length; i++) {
    stepTo(state, events[i].rel);
    applyEvent(state, events[i]);
  }
  stepTo(state, rel(now));
  return { state, snap: snapshot(state), saved };
}
