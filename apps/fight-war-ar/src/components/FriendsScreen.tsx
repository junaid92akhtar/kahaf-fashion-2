import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Lock, LogIn, Plus, Users } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Screen } from './ui-kit';
import { AVATARS, Avatar } from './Avatar';
import { createRoom, joinRoom } from '../lib/rooms.functions';
import { saveIdentity, type Identity } from '../game/identity';
import { audio } from '../game/audio';

export function netError(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  if (/fetch|network|load failed|timeout/i.test(msg)) return 'Can’t reach the game server. Check your connection and try again — solo modes still work offline.';
  return msg;
}

interface Props {
  identity: Identity;
  onIdentity: (i: Identity) => void;
  initialCode?: string;
  onBack: () => void;
  onRoom: (code: string) => void;
}

export function FriendsScreen({ identity, onIdentity, initialCode, onBack, onRoom }: Props) {
  const [name, setName] = useState(identity.name);
  const [code, setCode] = useState(initialCode ?? '');
  const [size, setSize] = useState(4);
  const [err, setErr] = useState<string | null>(null);
  const nameOk = name.trim().length >= 1 && name.trim().length <= 16;

  const persist = () => {
    const next = { ...identity, name: name.trim() };
    saveIdentity(next);
    onIdentity(next);
    return next;
  };

  const create = useMutation({
    mutationFn: () => {
      const id = persist();
      return createRoom({ data: { playerId: id.playerId, token: id.token, name: id.name, avatar: id.avatar as 'shield', maxPlayers: size } });
    },
    onSuccess: r => { audio.play('ui'); onRoom(r.code); },
    onError: e => setErr(netError(e)),
  });
  const join = useMutation({
    mutationFn: () => {
      const id = persist();
      return joinRoom({ data: { playerId: id.playerId, token: id.token, name: id.name, avatar: id.avatar as 'shield', code: code.trim().toUpperCase() } });
    },
    onSuccess: r => { audio.play('ui'); onRoom(r.code); },
    onError: e => setErr(netError(e)),
  });

  return (
    <Screen title="Play with friends" onBack={onBack}>
      <div className="hud-glass rounded-md p-4">
        <div className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-muted-foreground">Your soldier</div>
        <div className="flex items-center gap-3">
          <Avatar id={identity.avatar} size={48} />
          <div className="min-w-0 flex-1">
            <Input value={name} maxLength={16} placeholder="Callsign" onChange={e => setName(e.target.value)} className="font-mono uppercase" />
            {!nameOk && <p className="mt-1 text-xs text-destructive">Enter a callsign (up to 16 characters).</p>}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {AVATARS.map(a => (
            <button key={a.id} onClick={() => { const n = { ...identity, avatar: a.id }; saveIdentity(n); onIdentity(n); }}
              className={`rounded-md ${identity.avatar === a.id ? 'ring-2 ring-primary' : 'opacity-70 hover:opacity-100'}`} aria-label={a.id}>
              <Avatar id={a.id} size={36} />
            </button>
          ))}
        </div>
      </div>

      {err && <p className="mt-4 rounded-md border border-destructive/60 bg-destructive/10 p-3 text-sm text-destructive">{err}</p>}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="hud-glass rounded-md p-4">
          <div className="mb-1 flex items-center gap-2 font-bold uppercase tracking-widest"><Plus className="h-4 w-4 text-primary" />Create room</div>
          <p className="mb-3 flex items-start gap-1.5 text-xs text-muted-foreground"><Lock className="mt-0.5 h-3 w-3 shrink-0" />Private room — only people with your code or invite link can join.</p>
          <div className="mb-3 flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            {[2, 3, 4].map(n => (
              <button key={n} onClick={() => setSize(n)} className={`h-8 w-10 rounded text-sm font-bold ${size === n ? 'bg-primary text-primary-foreground' : 'bg-white/5 text-muted-foreground'}`}>{n}</button>
            ))}
            <span className="text-xs text-muted-foreground">players</span>
          </div>
          <Button className="w-full" disabled={!nameOk || create.isPending} onClick={() => { setErr(null); create.mutate(); }}>
            {create.isPending ? 'Creating…' : 'Create room'}
          </Button>
        </div>
        <div className="hud-glass rounded-md p-4">
          <div className="mb-1 flex items-center gap-2 font-bold uppercase tracking-widest"><LogIn className="h-4 w-4 text-primary" />Join room</div>
          <p className="mb-3 text-xs text-muted-foreground">Enter the 6-character code your friend shared.</p>
          <Input value={code} maxLength={8} placeholder="ABC123" onChange={e => setCode(e.target.value.toUpperCase())} className="mb-3 text-center font-mono text-lg tracking-[0.4em]" />
          <Button className="w-full" variant="outline" disabled={!nameOk || code.trim().length < 4 || join.isPending} onClick={() => { setErr(null); join.mutate(); }}>
            {join.isPending ? 'Joining…' : 'Join room'}
          </Button>
        </div>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Co-op runs on our game server, which referees every hit and score. Your camera is never needed for the lobby, and video never leaves your device.
      </p>
    </Screen>
  );
}
