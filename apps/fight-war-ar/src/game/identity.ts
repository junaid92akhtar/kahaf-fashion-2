// Anonymous player identity kept on this device. The token proves seat ownership to the server.
export interface Identity { playerId: string; token: string; name: string; avatar: string }

const KEY = 'fwar.identity.v1';
const LAST_ROOM = 'fwar.lastRoom.v1';

const randHex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');

export function loadIdentity(): Identity {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (raw && typeof raw.playerId === 'string' && typeof raw.token === 'string' && raw.token.length >= 20) {
      return { playerId: raw.playerId, token: raw.token, name: typeof raw.name === 'string' ? raw.name.slice(0, 16) : '', avatar: typeof raw.avatar === 'string' ? raw.avatar : 'shield' };
    }
  } catch { /* fall through */ }
  const id: Identity = { playerId: crypto.randomUUID(), token: randHex(24), name: '', avatar: 'shield' };
  saveIdentity(id);
  return id;
}

export function saveIdentity(id: Identity) {
  try { localStorage.setItem(KEY, JSON.stringify(id)); } catch { /* storage blocked */ }
}

export const rememberRoom = (code: string | null) => {
  try { if (code) localStorage.setItem(LAST_ROOM, code); else localStorage.removeItem(LAST_ROOM); } catch { /* ignore */ }
};
export const lastRoom = () => { try { return localStorage.getItem(LAST_ROOM); } catch { return null; } };
