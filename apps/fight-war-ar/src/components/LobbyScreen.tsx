import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Crown, Lock, Share2, Unlock, UserX, Wifi, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Switch } from '@project/components/ui/switch';
import { Screen } from './ui-kit';
import { Avatar } from './Avatar';
import { netError } from './FriendsScreen';
import { getLobby, leaveRoom, setReady, startMatch, updateRoomSettings } from '../lib/rooms.functions';
import { DIFFICULTIES } from '../game/config';
import type { Identity } from '../game/identity';
import type { Difficulty } from '../game/storage';
import { audio } from '../game/audio';

interface Props { code: string; identity: Identity; onLeave: () => void; onMatch: (difficulty: Difficulty) => void }

export function LobbyScreen({ code, identity, onLeave, onMatch }: Props) {
  const qc = useQueryClient();
  const auth = { playerId: identity.playerId, token: identity.token, code };
  const [fails, setFails] = useState(0);
  const lobby = useQuery({
    queryKey: ['lobby', code],
    queryFn: () => getLobby({ data: auth }),
    refetchInterval: 1000,
    retry: false,
  });
  useEffect(() => { setFails(f => (lobby.isError ? f + 1 : 0)); }, [lobby.dataUpdatedAt, lobby.errorUpdatedAt, lobby.isError]);
  const room = lobby.data;
  const fatal = lobby.isError && /not found|expired|not a member|left this room|forbidden/i.test(lobby.error.message);

  useEffect(() => { if (room?.status === 'playing') onMatch(room.difficulty); }, [room?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => qc.invalidateQueries({ queryKey: ['lobby', code] });
  const ready = useMutation({ mutationFn: (r: boolean) => setReady({ data: { ...auth, ready: r } }), onSuccess: refresh, onError: e => toast.error(netError(e)) });
  const settings = useMutation({
    mutationFn: (s: { difficulty?: string; waveTarget?: number; revive?: boolean; locked?: boolean; maxPlayers?: number; kickPlayerId?: string }) => updateRoomSettings({ data: { ...auth, ...s } }),
    onSuccess: refresh, onError: e => toast.error(netError(e)),
  });
  const start = useMutation({ mutationFn: () => startMatch({ data: auth }), onSuccess: refresh, onError: e => toast.error(netError(e)) });
  const leave = useMutation({ mutationFn: () => leaveRoom({ data: auth }), onSettled: onLeave });

  const link = typeof window !== 'undefined' ? `${window.location.origin}/?room=${code}` : '';
  const share = async () => {
    audio.play('ui');
    if (navigator.share) {
      try { await navigator.share({ title: 'FIGHT WAR AR', text: `Join my squad in FIGHT WAR AR — room ${code}`, url: link }); return; } catch { /* cancelled */ }
    }
    try { await navigator.clipboard.writeText(link); toast.success('Invite link copied'); } catch { toast.error('Copy failed — share the code instead'); }
  };

  if (fatal || (!room && lobby.isError)) {
    return (
      <Screen title="Lobby" onBack={onLeave}>
        <div className="hud-glass rounded-md p-5">
          <p className="font-semibold text-destructive">{fatal ? lobby.error!.message : netError(lobby.error)}</p>
          <div className="mt-4 flex gap-2">
            {!fatal && <Button onClick={() => lobby.refetch()}>Retry</Button>}
            <Button variant="outline" onClick={onLeave}>Back</Button>
          </div>
        </div>
      </Screen>
    );
  }
  if (!room) return <Screen title="Lobby" onBack={onLeave}><p className="text-muted-foreground">Connecting to room {code}…</p></Screen>;

  const me = room.players.find(p => p.isMe);
  const others = room.players.filter(p => p.id !== room.hostId);
  const allReady = others.every(p => p.ready);
  const canStart = room.isHost && room.players.length >= 2 && allReady && room.status === 'lobby';
  const slots = Array.from({ length: room.maxPlayers }, (_, i) => room.players[i]);

  return (
    <Screen title="Squad lobby" onBack={() => leave.mutate()}>
      {fails > 2 && <p className="mb-3 flex items-center gap-2 rounded-md border border-destructive/60 p-2 text-sm text-destructive"><WifiOff className="h-4 w-4" />Connection interrupted — reconnecting…</p>}
      {room.status === 'ended' && <p className="mb-3 rounded-md border border-border p-2 text-sm text-muted-foreground">This room’s match has ended. Create a new room to play again.</p>}
      <div className="hud-glass flex flex-wrap items-center justify-between gap-3 rounded-md p-4">
        <div>
          <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Room code {room.locked && '· locked'}</div>
          <div className="font-mono text-4xl font-bold tracking-[0.3em] text-primary">{room.code}</div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { void navigator.clipboard?.writeText(room.code).then(() => toast.success('Code copied')); }}><Copy className="mr-1 h-4 w-4" />Code</Button>
          <Button onClick={share}><Share2 className="mr-1 h-4 w-4" />Invite friends</Button>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs uppercase tracking-[0.25em] text-muted-foreground">
        <span>Players {room.players.length}/{room.maxPlayers}</span>
        <span>{room.isHost ? 'You are the host' : 'Waiting for host'}</span>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {slots.map((p, i) => p ? (
          <div key={p.id} className={`hud-glass flex items-center gap-3 rounded-md p-3 ${p.isMe ? 'border-primary/60' : ''}`}>
            <Avatar id={p.avatar} size={44} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 truncate font-bold uppercase tracking-wider">
                {p.name}{p.isMe && <span className="text-xs text-muted-foreground">(you)</span>}
                {p.id === room.hostId && <Crown className="h-3.5 w-3.5 shrink-0 text-primary" />}
              </div>
              <div className="flex items-center gap-1 text-xs">
                {p.connection === 'online' ? <Wifi className="h-3 w-3 text-primary" /> : <WifiOff className="h-3 w-3 text-destructive" />}
                <span className="text-muted-foreground">{p.connection}</span>
              </div>
            </div>
            <span className={`rounded px-2 py-1 text-[10px] font-bold uppercase tracking-widest ${p.ready || p.id === room.hostId ? 'bg-primary/20 text-primary' : 'bg-white/5 text-muted-foreground'}`}>
              {p.id === room.hostId ? 'Host' : p.ready ? 'Ready' : 'Not ready'}
            </span>
            {room.isHost && !p.isMe && room.status === 'lobby' && (
              <button onClick={() => settings.mutate({ kickPlayerId: p.id })} className="text-muted-foreground hover:text-destructive" aria-label="Remove player"><UserX className="h-4 w-4" /></button>
            )}
          </div>
        ) : (
          <div key={`empty-${i}`} className="flex h-[70px] items-center justify-center rounded-md border border-dashed border-border text-xs uppercase tracking-[0.25em] text-muted-foreground">Open slot</div>
        ))}
      </div>

      <MatchSettings room={room} onChange={s => settings.mutate(s)} />

      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        {room.isHost ? (
          <Button size="lg" className="h-12 flex-1 font-bold uppercase tracking-[0.2em]" disabled={!canStart || start.isPending} onClick={() => start.mutate()}>
            {start.isPending ? 'Starting…' : room.players.length < 2 ? 'Need 2+ players' : !allReady ? 'Waiting for ready' : 'Start battle'}
          </Button>
        ) : (
          <Button size="lg" className="h-12 flex-1 font-bold uppercase tracking-[0.2em]" variant={me?.ready ? 'outline' : 'default'} disabled={ready.isPending || room.status !== 'lobby'}
            onClick={() => ready.mutate(!me?.ready)}>
            {me?.ready ? <><Check className="mr-2 h-4 w-4" />Ready — tap to cancel</> : 'I’m ready'}
          </Button>
        )}
        <Button size="lg" variant="outline" className="h-12" disabled={leave.isPending} onClick={() => leave.mutate()}>Leave room</Button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Your camera turns on only when the battle starts. Each player uses their own camera, and video never leaves their device.</p>
    </Screen>
  );
}

type RoomView = NonNullable<Awaited<ReturnType<typeof getLobby>>>;

function MatchSettings({ room, onChange }: { room: RoomView; onChange: (s: { difficulty?: string; waveTarget?: number; revive?: boolean; locked?: boolean; maxPlayers?: number }) => void }) {
  const dis = !room.isHost || room.status !== 'lobby';
  const btn = (on: boolean) => `rounded px-2.5 py-1.5 text-xs font-bold uppercase ${on ? 'bg-primary text-primary-foreground' : 'bg-white/5 text-muted-foreground'} disabled:opacity-60`;
  return (
    <div className="hud-glass mt-4 grid gap-3 rounded-md p-4 text-sm">
      <div className="text-xs font-semibold uppercase tracking-[0.3em] text-muted-foreground">Match settings {dis && '· host only'}</div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="uppercase tracking-wider">Difficulty</span>
        <div className="flex gap-1">{DIFFICULTIES.map(d => <button key={d} disabled={dis} onClick={() => onChange({ difficulty: d })} className={btn(room.difficulty === d)}>{d}</button>)}</div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="uppercase tracking-wider">Waves to win</span>
        <div className="flex gap-1">{[3, 5, 8, 12].map(w => <button key={w} disabled={dis} onClick={() => onChange({ waveTarget: w })} className={btn(room.waveTarget === w)}>{w}</button>)}</div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="uppercase tracking-wider">Max players</span>
        <div className="flex gap-1">{[2, 3, 4].map(n => <button key={n} disabled={dis || n < room.players.length} onClick={() => onChange({ maxPlayers: n })} className={btn(room.maxPlayers === n)}>{n}</button>)}</div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="uppercase tracking-wider">Revive downed players after each wave</span>
        <Switch disabled={dis} checked={room.revive} onCheckedChange={v => onChange({ revive: v })} />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 uppercase tracking-wider">{room.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}Lock room (no new joins)</span>
        <Switch disabled={dis} checked={room.locked} onCheckedChange={v => onChange({ locked: v })} />
      </div>
    </div>
  );
}
