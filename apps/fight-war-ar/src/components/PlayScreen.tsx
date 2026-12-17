import { useEffect, useRef, useState } from 'react';
import { Button } from '@project/components/ui/button';
import { GameEngine, type GameResults, type HudSnapshot } from '../game/engine';
import { audio } from '../game/audio';
import { MISSIONS, MODES, WEAPONS, type ModeId } from '../game/config';
import type { Settings, Stats } from '../game/storage';
import { Hud } from './Hud';
import { SettingsPanel } from './SettingsStats';
import { Avatar } from './Avatar';
import { leaveRoom, syncMatch } from '../lib/rooms.functions';
import type { Identity } from '../game/identity';
import type { Snapshot } from '../game/sim';

type SyncResult = Awaited<ReturnType<typeof syncMatch>>;

interface Props {
  mode: ModeId;
  missionId?: string;
  weaponId: string;
  settings: Settings;
  stats: Stats;
  cameraLost: boolean;
  onRetryCamera: () => void;
  onSettings: (s: Settings) => void;
  onEnd: (r: GameResults) => Stats; // persists and returns updated stats
  onExit: () => void;
  coop?: { code: string; identity: Identity };
}

export function PlayScreen(props: Props) {
  const { settings, mode } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [hit, setHit] = useState<{ k: number; kind: 'hit' | 'head' | 'kill' | null }>({ k: 0, kind: null });
  const [hurtKey, setHurtKey] = useState(0);
  const [banner, setBanner] = useState<{ k: number; text: string; sub?: string } | null>(null);
  const [paused, setPaused] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [results, setResults] = useState<{ r: GameResults; best: number } | null>(null);
  const [runKey, setRunKey] = useState(0);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const onEndRef = useRef(props.onEnd);
  onEndRef.current = props.onEnd;
  const coop = props.coop;
  const [net, setNet] = useState<{ snap: Snapshot; names: SyncResult['names'] } | null>(null);
  const [netFails, setNetFails] = useState(0);

  const unlocked = WEAPONS.filter(w => props.stats.bestScore >= w.unlockScore);
  const isTouch = typeof window !== 'undefined' && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window);

  // Engine lifecycle (restart bumps runKey)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let engine: GameEngine;
    try {
      engine = new GameEngine(canvas, settingsRef.current, mode, {
        hud: setHud,
        hit: kind => setHit(h => ({ k: h.k + 1, kind })),
        hurt: () => setHurtKey(k => k + 1),
        banner: (text, sub) => setBanner(b => ({ k: (b?.k ?? 0) + 1, text, sub })),
        end: r => {
          if (document.pointerLockElement) document.exitPointerLock();
          const st = onEndRef.current(r);
          setResults({ r, best: Math.max(st.bestByMode[r.mode] ?? 0, st.bestScore) });
        },
      }, props.weaponId, props.missionId);
    } catch (e) {
      console.error(e);
      setResults(null);
      return;
    }
    engineRef.current = engine;
    if (coop) engine.enableNet(coop.identity.playerId);
    engine.setGyro(settingsRef.current.gyro);
    engine.start();
    setPaused(false);
    setResults(null);
    const onResize = () => engine.resize();
    const onVis = () => { if (document.hidden) { engine.setPaused(true); setPaused(true); } };
    const onOrient = (e: DeviceOrientationEvent) => { if (e.alpha != null && e.beta != null) engine.orientation(e.alpha, e.beta); };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('deviceorientation', onOrient);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('deviceorientation', onOrient);
      engine.dispose();
      engineRef.current = null;
    };
  }, [runKey, mode, props.missionId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    audio.setVolume(settings.volume, settings.muted);
    engineRef.current?.updateSettings(settings);
    engineRef.current?.setGyro(settings.gyro);
  }, [settings]);

  // In co-op the battle keeps running on the server, so local pause only shows the menu.
  useEffect(() => {
    engineRef.current?.setPaused(coop ? !!results : paused || !!results || props.cameraLost);
  }, [paused, results, props.cameraLost, coop]);

  // Co-op: send shots and receive the authoritative state ~4 times a second.
  useEffect(() => {
    if (!coop) return;
    let alive = true;
    let fails = 0;
    const loop = async () => {
      while (alive) {
        const t0 = performance.now();
        const e = engineRef.current;
        const shots = e?.takeShots() ?? null;
        try {
          const res = await syncMatch({ data: { playerId: coop.identity.playerId, token: coop.identity.token, code: coop.code, shots } });
          if (!alive) return;
          fails = 0;
          setNetFails(0);
          setNet({ snap: res.snap, names: res.names });
          engineRef.current?.applySnapshot(res.snap);
          if (res.snap.ended) return;
        } catch (err) {
          if (shots && !/too many/i.test(String((err as Error)?.message))) engineRef.current?.requeue(shots);
          if (/not a member|left this match|not part/i.test(String((err as Error)?.message))) { alive = false; props.onExit(); return; }
          fails++;
          setNetFails(fails);
        }
        const wait = Math.max(0, (fails ? Math.min(3000, 400 * fails) : 250) - (performance.now() - t0));
        await new Promise(res => setTimeout(res, wait));
      }
    };
    void loop();
    return () => { alive = false; };
  }, [runKey, coop]); // eslint-disable-line react-hooks/exhaustive-deps

  const exit = () => {
    if (coop && !results) void leaveRoom({ data: { playerId: coop.identity.playerId, token: coop.identity.token, code: coop.code } }).catch(() => {});
    props.onExit();
  };

  const pause = () => { if (document.pointerLockElement) document.exitPointerLock(); setPaused(true); audio.play('ui'); };
  const mute = () => props.onSettings({ ...settings, muted: !settings.muted });
  const swap = () => {
    const e = engineRef.current;
    if (!e || !hud || unlocked.length < 2) return;
    const i = unlocked.findIndex(w => w.id === hud.weaponId);
    e.switchWeapon(unlocked[(i + 1) % unlocked.length].id);
  };

  // Pointer lock exit (Esc) pauses on desktop
  useEffect(() => {
    const onLock = () => { if (!document.pointerLockElement && engineRef.current && !engineRef.current.paused && !results) setPaused(true); };
    document.addEventListener('pointerlockchange', onLock);
    return () => document.removeEventListener('pointerlockchange', onLock);
  }, [results]);

  // Keyboard
  useEffect(() => {
    const down = (ev: KeyboardEvent) => {
      const e = engineRef.current;
      if (!e || ev.repeat && ev.code !== 'Space') return;
      if (ev.code === 'Escape' || ev.code === 'KeyP') { setPaused(p => !p); return; }
      if (paused || results) return;
      if (ev.code === 'Space' || ev.code === 'KeyF') { ev.preventDefault(); if (!ev.repeat) e.setTrigger(true); }
      else if (ev.code === 'KeyR') e.reload();
      else if (ev.code === 'KeyB') e.toggleAuto();
      else if (ev.code === 'KeyM') mute();
      else if (ev.code === 'ShiftLeft' || ev.code === 'KeyQ') e.setAim(!e.aiming);
      else if (/^Digit[1-3]$/.test(ev.code)) {
        const w = WEAPONS[Number(ev.code.slice(5)) - 1];
        if (w && unlocked.includes(w)) e.switchWeapon(w.id);
      } else if (ev.code === 'ArrowLeft') e.look(-30, 0);
      else if (ev.code === 'ArrowRight') e.look(30, 0);
      else if (ev.code === 'ArrowUp') e.look(0, -30);
      else if (ev.code === 'ArrowDown') e.look(0, 30);
    };
    const up = (ev: KeyboardEvent) => { if (ev.code === 'Space' || ev.code === 'KeyF') engineRef.current?.setTrigger(false); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  });

  // Playfield pointer: drag to aim, tap to shoot; desktop uses pointer lock
  const drag = useRef<{ id: number; x: number; y: number; sx: number; sy: number; t: number } | null>(null);
  const onDown = (ev: React.PointerEvent) => {
    const e = engineRef.current;
    if (!e || paused || results) return;
    audio.unlock();
    if (ev.pointerType === 'mouse') {
      if (!document.pointerLockElement) {
        if (!isTouch) { try { void (ev.currentTarget as HTMLElement).requestPointerLock(); } catch { /* fall back to drag */ } }
      } else {
        if (ev.button === 0) e.setTrigger(true);
        if (ev.button === 2) e.setAim(!e.aiming);
        return;
      }
    }
    if (drag.current) return;
    drag.current = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, t: performance.now() };
  };
  const onMove = (ev: React.PointerEvent) => {
    const e = engineRef.current;
    if (!e) return;
    if (document.pointerLockElement) { e.look(ev.movementX, ev.movementY); return; }
    const d = drag.current;
    if (!d || d.id !== ev.pointerId) return;
    e.look(ev.clientX - d.x, ev.clientY - d.y);
    d.x = ev.clientX;
    d.y = ev.clientY;
  };
  const onUp = (ev: React.PointerEvent) => {
    const e = engineRef.current;
    if (document.pointerLockElement) { if (ev.button === 0) e?.setTrigger(false); return; }
    const d = drag.current;
    if (!d || d.id !== ev.pointerId) return;
    drag.current = null;
    const moved = Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy);
    if (moved < 10 && performance.now() - d.t < 260) e?.tapFire();
  };

  const modeName = mode === 'mission' ? MISSIONS.find(m => m.id === props.missionId)?.name : MODES.find(m => m.id === mode)?.name;

  return (
    <div className="game-lock">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div
        className="absolute inset-0"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => { drag.current = null; }}
        onContextMenu={e => e.preventDefault()}
      />
      {hurtKey > 0 && <div key={hurtKey} className="animate-hurt pointer-events-none absolute inset-0 shadow-[inset_0_0_120px_40px_hsl(var(--destructive)/0.75)]" />}
      {hud && hud.health <= 30 && <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_90px_20px_hsl(var(--destructive)/0.35)]" />}
      {banner && (
        <div key={banner.k} className="animate-banner pointer-events-none absolute inset-x-0 top-[30%] text-center">
          <div className="text-3xl font-bold tracking-[0.2em] text-primary drop-shadow sm:text-5xl">{banner.text}</div>
          {banner.sub && <div className="mt-1 text-sm uppercase tracking-[0.3em] text-foreground/80">{banner.sub}</div>}
        </div>
      )}
      {hud && !results && (
        <Hud
          hud={hud} muted={settings.muted} hitKey={hit.k} hitKind={hit.kind}
          onPause={pause} onSettings={() => { pause(); setShowSettings(true); }} onMute={mute}
          onReload={() => engineRef.current?.reload()} onSwap={swap} canSwap={unlocked.length > 1}
          onAuto={() => engineRef.current?.toggleAuto()}
          onAim={() => { const e = engineRef.current; if (e) e.setAim(!e.aiming); }}
          onFire={d => engineRef.current?.setTrigger(d)}
        />
      )}

      {coop && net && !results && <TeamPanel snap={net.snap} names={net.names} myId={coop.identity.playerId} />}
      {coop && netFails > 2 && !results && (
        <div className="pointer-events-none absolute inset-x-0 top-[38%] text-center">
          <span className="hud-glass rounded-md px-3 py-2 font-mono text-sm text-destructive">Connection interrupted — reconnecting…</span>
        </div>
      )}
      {coop && engineRef.current?.isDown && !results && (
        <div className="pointer-events-none absolute inset-0 bg-black/40 grayscale" />
      )}
      {props.cameraLost && !results && (
        <Overlay title="Camera interrupted">
          <p className="mb-4 text-sm text-muted-foreground">The camera stream stopped (another app may be using it). The game is paused.</p>
          <Button className="w-full" onClick={props.onRetryCamera}>Reconnect camera</Button>
          <Button variant="outline" className="mt-2 w-full" onClick={exit}>Exit to menu</Button>
        </Overlay>
      )}

      {paused && !results && !props.cameraLost && (
        <Overlay title={showSettings ? 'Settings' : 'Paused'}>
          {showSettings ? (
            <>
              <SettingsPanel settings={settings} onChange={props.onSettings} gyroAvailable={'DeviceOrientationEvent' in window && isTouch} />
              {settings.gyro && <Button variant="outline" className="mt-3 w-full" onClick={() => engineRef.current?.calibrateGyro()}>Recalibrate motion aim</Button>}
              <Button className="mt-3 w-full" onClick={() => setShowSettings(false)}>Done</Button>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="mb-2 text-center font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">{modeName}</div>
              <Button size="lg" onClick={() => { audio.play('ui'); setPaused(false); }}>Resume</Button>
              {coop && <p className="text-center text-xs text-muted-foreground">The co-op battle continues while this menu is open.</p>}
              {!coop && <Button size="lg" variant="outline" onClick={() => setRunKey(k => k + 1)}>Restart</Button>}
              {mode === 'training' && <Button size="lg" variant="outline" onClick={() => { setPaused(false); engineRef.current?.endTraining(); }}>Finish training</Button>}
              <Button size="lg" variant="outline" onClick={() => setShowSettings(true)}>Settings</Button>
              <Button size="lg" variant="outline" onClick={exit}>Exit to menu</Button>
            </div>
          )}
        </Overlay>
      )}

      {results && (
        <Overlay title={results.r.title} accent={results.r.success}>
          <div className="mb-2 text-center font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">{modeName}</div>
          <div className="mb-4 text-center font-mono text-5xl font-bold text-primary">{results.r.score.toLocaleString('en-US')}</div>
          <div className="mb-5 grid grid-cols-3 gap-2 text-center font-mono">
            <Cell k="Accuracy" v={`${results.r.accuracy}%`} />
            <Cell k="Defeated" v={results.r.kills} />
            <Cell k="Headshots" v={results.r.headshots} />
            <Cell k={mode === 'training' ? 'Shots' : 'Wave'} v={mode === 'training' ? results.r.shots : results.r.wave} />
            <Cell k="Time" v={`${results.r.duration}s`} />
            <Cell k="Best" v={results.best} />
          </div>
          {coop && net && <TeamResults snap={net.snap} names={net.names} myId={coop.identity.playerId} />}
          {!coop && <Button size="lg" className="w-full" onClick={() => setRunKey(k => k + 1)}>Retry</Button>}
          <Button size="lg" variant="outline" className="mt-2 w-full" onClick={exit}>Return to menu</Button>
        </Overlay>
      )}
    </div>
  );
}

function Overlay({ title, children, accent }: { title: string; children: React.ReactNode; accent?: boolean }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
      <div className="hud-glass max-h-full w-full max-w-sm overflow-y-auto rounded-lg p-5">
        <h2 className={`mb-4 text-center text-2xl font-bold uppercase tracking-[0.25em] ${accent ? 'text-primary' : ''}`}>{title}</h2>
        {children}
      </div>
    </div>
  );
}

function Cell({ k, v }: { k: string; v: string | number }) {
  return (
    <div className="rounded-md bg-white/5 p-2">
      <div className="text-[9px] uppercase tracking-widest text-muted-foreground">{k}</div>
      <div className="text-lg font-bold">{v}</div>
    </div>
  );
}

type Names = SyncResult['names'];

function TeamPanel({ snap, names, myId }: { snap: Snapshot; names: Names; myId: string }) {
  return (
    <div className="pointer-events-none absolute left-2 top-1/2 flex -translate-y-1/2 flex-col gap-1.5 sm:left-3">
      {snap.players.filter(p => p.id !== myId).map(p => {
        const n = names[p.id];
        return (
          <div key={p.id} className={`hud-glass flex w-32 items-center gap-2 rounded-md p-1.5 ${p.down || p.left ? 'opacity-50' : ''}`}>
            <Avatar id={n?.avatar ?? 'shield'} size={24} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-mono text-[10px] uppercase">{n?.name ?? 'Soldier'}{!n?.online && !p.left ? ' ·off' : ''}</div>
              <div className="h-1 overflow-hidden rounded bg-white/15"><div className={`h-full ${p.down ? 'bg-destructive' : 'bg-primary'}`} style={{ width: `${p.hp}%` }} /></div>
              <div className="font-mono text-[9px] text-muted-foreground">{p.left ? 'LEFT' : p.down ? 'DOWN' : `${p.score} pts`}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TeamResults({ snap, names, myId }: { snap: Snapshot; names: Names; myId: string }) {
  const rows = [...snap.players].sort((a, b) => b.score - a.score);
  return (
    <div className="mb-4">
      <div className="mb-2 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">Team score <b className="text-primary">{snap.team.toLocaleString('en-US')}</b> · wave {snap.wave}/{snap.waveTarget}</div>
      <div className="space-y-1">
        {rows.map(p => (
          <div key={p.id} className={`flex items-center gap-2 rounded bg-white/5 p-1.5 font-mono text-xs ${p.id === myId ? 'ring-1 ring-primary' : ''}`}>
            <Avatar id={names[p.id]?.avatar ?? 'shield'} size={22} />
            <span className="min-w-0 flex-1 truncate uppercase">{names[p.id]?.name ?? 'Soldier'}</span>
            <span>{p.kills}K</span>
            <span>{p.shots ? Math.round((p.hits / p.shots) * 100) : 0}%</span>
            <span className="w-14 text-right font-bold">{p.score}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
