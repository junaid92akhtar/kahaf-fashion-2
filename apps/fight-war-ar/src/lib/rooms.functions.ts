import { z } from 'zod';
import { publicFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';
import { DIFFICULTIES, WEAPONS } from '../game/config';
import {
  authPlayer, cleanupExpired, CONNECTED_MS, ensureHost, getRoom, hashToken, newCode, publicRoom, resolveMatch, roomPlayers, touch,
} from './rooms.server';

const AVATARS = ['shield', 'skull', 'crosshair', 'flame', 'zap', 'star', 'swords', 'target'] as const;
const ident = {
  playerId: z.string().uuid(),
  token: z.string().min(20).max(100),
};
const profile = {
  name: z.string().trim().min(1, { error: 'Enter a callsign' }).max(16),
  avatar: z.enum(AVATARS),
};
const codeSchema = z.string().min(4).max(10);

export const createRoom = publicFn({ method: 'POST', description: 'Creates a private co-op room and seats the creator as host' })
  .validator(z.object({ ...ident, ...profile, maxPlayers: z.number().int().min(2).max(4) }))
  .handler(async ({ data }) => {
    const now = Date.now();
    await cleanupExpired(now).catch(e => console.error('cleanup failed', e));
    let code = newCode();
    for (let i = 0; i < 4 && (await zite.gameRooms.findOne({ filters: { code } })); i++) code = newCode();
    await zite.gameRooms.create({
      record: {
        code, hostPlayerId: data.playerId, status: 'lobby', maxPlayers: data.maxPlayers, difficulty: 'normal',
        waveTarget: 5, reviveEnabled: true, locked: false, createdMs: now, lastActivityMs: now,
      },
    });
    await zite.roomPlayers.create({
      record: {
        name: data.name, avatar: data.avatar, roomCode: code, playerId: data.playerId, tokenHash: await hashToken(data.token),
        ready: true, joinedMs: now, lastSeenMs: now, left: false,
      },
    });
    return { code };
  });

export const joinRoom = publicFn({ method: 'POST', description: 'Joins a room by code, or reconnects a player who already holds a seat' })
  .validator(z.object({ ...ident, ...profile, code: codeSchema }))
  .handler(async ({ data }) => {
    const now = Date.now();
    const room = await getRoom(data.code);
    const code = room.code!;
    const players = await roomPlayers(code);
    const hash = await hashToken(data.token);
    const existing = players.find(p => p.playerId === data.playerId);
    if (existing) {
      // Duplicate join / reconnection: same identity reuses its seat, never a second one.
      if (existing.tokenHash !== hash) throw new ZiteError('FORBIDDEN', 'This player identity belongs to someone else.');
      if (existing.left && room.status !== 'lobby') throw new ZiteError('CONFLICT', 'You left this match, so you can’t rejoin it.');
      await zite.roomPlayers.update({ id: existing.id, record: { lastSeenMs: now, left: false, name: data.name, avatar: data.avatar } });
      return { code, reconnected: true };
    }
    if (room.status === 'playing') throw new ZiteError('CONFLICT', 'This match has already started.');
    if (room.status === 'ended') throw new ZiteError('CONFLICT', 'This match has ended.');
    if (room.locked) throw new ZiteError('FORBIDDEN', 'The host has locked this room.');
    const active = players.filter(p => !p.left);
    if (active.length >= (room.maxPlayers ?? 4)) throw new ZiteError('CONFLICT', 'Room is full.');
    const created = await zite.roomPlayers.create({
      record: { name: data.name, avatar: data.avatar, roomCode: code, playerId: data.playerId, tokenHash: hash, ready: false, joinedMs: now, lastSeenMs: now, left: false },
    });
    // Two joins racing for the last seat: the later one backs out.
    const after = (await roomPlayers(code)).filter(p => !p.left);
    if (after.length > (room.maxPlayers ?? 4) && after.findIndex(p => p.id === created.id) >= (room.maxPlayers ?? 4)) {
      await zite.roomPlayers.delete({ id: created.id });
      throw new ZiteError('CONFLICT', 'Room is full.');
    }
    await zite.gameRooms.update({ id: room.id, record: { lastActivityMs: now } });
    return { code, reconnected: false };
  });

export const getLobby = publicFn({ method: 'POST', description: 'Returns room state for a seated player and records that they are connected' })
  .validator(z.object({ ...ident, code: codeSchema }))
  .handler(async ({ data }) => {
    const now = Date.now();
    const { room, players, me } = await authPlayer(data.code, data.playerId, data.token);
    if (me.left) throw new ZiteError('FORBIDDEN', 'You left this room.');
    me.lastSeenMs = now;
    const hostId = await ensureHost(room, players, now);
    await touch(room, me, now);
    return publicRoom(room, players, hostId, data.playerId, now);
  });

export const setReady = publicFn({ method: 'POST', description: 'Sets the caller’s ready status in the lobby' })
  .validator(z.object({ ...ident, code: codeSchema, ready: z.boolean() }))
  .handler(async ({ data }) => {
    const { room, me } = await authPlayer(data.code, data.playerId, data.token);
    if (room.status !== 'lobby') throw new ZiteError('CONFLICT', 'The match has already started.');
    await zite.roomPlayers.update({ id: me.id, record: { ready: data.ready, lastSeenMs: Date.now() } });
  });

export const updateRoomSettings = publicFn({ method: 'POST', description: 'Host-only: changes match settings, lock state, or removes a player' })
  .validator(z.object({
    ...ident, code: codeSchema,
    difficulty: z.enum(DIFFICULTIES as [string, ...string[]]).optional(),
    waveTarget: z.number().int().min(3).max(15).optional(),
    revive: z.boolean().optional(),
    locked: z.boolean().optional(),
    maxPlayers: z.number().int().min(2).max(4).optional(),
    kickPlayerId: z.string().optional(),
  }))
  .handler(async ({ data }) => {
    const now = Date.now();
    const { room, players } = await authPlayer(data.code, data.playerId, data.token);
    const hostId = await ensureHost(room, players, now);
    if (hostId !== data.playerId) throw new ZiteError('FORBIDDEN', 'Only the host can change room settings.');
    if (room.status !== 'lobby') throw new ZiteError('CONFLICT', 'Settings are locked once the match starts.');
    if (data.kickPlayerId && data.kickPlayerId !== data.playerId) {
      const target = players.find(p => p.playerId === data.kickPlayerId);
      if (target) await zite.roomPlayers.delete({ id: target.id });
    }
    const active = players.filter(p => !p.left).length;
    await zite.gameRooms.update({
      id: room.id,
      record: {
        difficulty: data.difficulty ?? room.difficulty,
        waveTarget: data.waveTarget ?? room.waveTarget,
        reviveEnabled: data.revive ?? room.reviveEnabled,
        locked: data.locked ?? room.locked,
        maxPlayers: data.maxPlayers !== undefined ? Math.max(data.maxPlayers, active) : room.maxPlayers,
        lastActivityMs: now,
      },
    });
  });

export const startMatch = publicFn({ method: 'POST', description: 'Host-only: starts the co-op match once every player is ready' })
  .validator(z.object({ ...ident, code: codeSchema }))
  .handler(async ({ data }) => {
    const now = Date.now();
    const { room, players } = await authPlayer(data.code, data.playerId, data.token);
    const hostId = await ensureHost(room, players, now);
    if (hostId !== data.playerId) throw new ZiteError('FORBIDDEN', 'Only the host can start the match.');
    if (room.status !== 'lobby') throw new ZiteError('CONFLICT', 'The match has already started.');
    const active = players.filter(p => !p.left && now - (p.lastSeenMs ?? 0) < CONNECTED_MS * 2 || p.playerId === data.playerId);
    if (active.length < 2) throw new ZiteError('BAD_REQUEST', 'At least 2 connected players are needed.');
    if (active.length > (room.maxPlayers ?? 4)) throw new ZiteError('BAD_REQUEST', 'Too many players for this room.');
    const notReady = active.filter(p => !p.ready && p.playerId !== data.playerId);
    if (notReady.length) throw new ZiteError('BAD_REQUEST', `Waiting for ${notReady.map(p => p.name).join(', ')} to be ready.`);
    await zite.gameRooms.update({
      id: room.id,
      record: {
        status: 'playing', matchStartMs: now, matchSeed: crypto.getRandomValues(new Uint32Array(1))[0] | 0,
        playerOrder: JSON.stringify(active.map(p => p.playerId)), checkpoint: '', results: '', lastActivityMs: now,
      },
    });
  });

export const leaveRoom = publicFn({ method: 'POST', description: 'Removes the caller from the room or match' })
  .validator(z.object({ ...ident, code: codeSchema }))
  .handler(async ({ data }) => {
    const now = Date.now();
    const { room, me } = await authPlayer(data.code, data.playerId, data.token);
    if (room.status === 'playing') {
      await zite.matchEvents.create({ record: { roomCode: room.code, playerId: data.playerId, kind: 'leave', serverMs: now, payload: 'null' } });
    }
    if (room.status === 'lobby') await zite.roomPlayers.delete({ id: me.id });
    else await zite.roomPlayers.update({ id: me.id, record: { left: true } });
  });

const shotSchema = z.object({
  w: z.enum(WEAPONS.map(w => w.id) as [string, ...string[]]),
  n: z.number().int().min(0).max(40),
  h: z.array(z.object({ e: z.number().int(), z: z.enum(['head', 'body']) })).max(40),
});

export const syncMatch = publicFn({ method: 'POST', description: 'Submits a player’s shots and returns the authoritative co-op match state' })
  .validator(z.object({ ...ident, code: codeSchema, shots: shotSchema.nullable() }))
  .handler(async ({ data }) => {
    const now = Date.now();
    const { room, players, me } = await authPlayer(data.code, data.playerId, data.token);
    if (room.status === 'lobby') throw new ZiteError('CONFLICT', 'The match hasn’t started yet.');
    if (now - (me.lastSeenMs ?? 0) < 120) throw new ZiteError('RATE_LIMITED', 'Too many updates.');
    const order = JSON.parse(room.playerOrder ?? '[]') as string[];
    if (!order.includes(data.playerId)) throw new ZiteError('FORBIDDEN', 'You are not part of this match.');
    if (data.shots && data.shots.n > 0 && room.status === 'playing') {
      await zite.matchEvents.create({ record: { roomCode: room.code, playerId: data.playerId, kind: 'shots', serverMs: now, payload: JSON.stringify(data.shots) } });
    }
    const { snap, saved } = await resolveMatch(room, now);
    const writes: Promise<unknown>[] = [touch(room, me, now)];
    if (saved && room.status === 'playing') writes.push(zite.gameRooms.update({ id: room.id, record: { checkpoint: saved } }));
    if (snap.ended && room.status === 'playing') {
      writes.push(zite.gameRooms.update({ id: room.id, record: { status: 'ended', results: JSON.stringify(snap), lastActivityMs: now } }));
    }
    await Promise.all(writes);
    const names = Object.fromEntries(players.map(p => [p.playerId!, {
      name: p.name ?? 'Soldier', avatar: p.avatar ?? 'shield',
      online: !p.left && now - (p.lastSeenMs ?? 0) < CONNECTED_MS,
    }]));
    return { serverNow: now, matchStartMs: room.matchStartMs ?? now, snap, names };
  });

