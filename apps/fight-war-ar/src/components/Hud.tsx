import { ChevronLeft, ChevronRight, Pause, Settings as Cog, Volume2, VolumeX, RotateCw, Repeat } from 'lucide-react';
import type { HudSnapshot } from '../game/engine';
import { weaponById } from '../game/config';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const stop = (e: React.PointerEvent | React.MouseEvent) => e.stopPropagation();

interface Props {
  hud: HudSnapshot;
  muted: boolean;
  hitKey: number;
  hitKind: 'hit' | 'head' | 'kill' | null;
  onPause: () => void;
  onSettings: () => void;
  onMute: () => void;
  onReload: () => void;
  onSwap: () => void;
  canSwap: boolean;
  onAuto: () => void;
  onAim: () => void;
  onFire: (down: boolean) => void;
}

export function Hud(p: Props) {
  const { hud } = p;
  const w = weaponById(hud.weaponId);
  const lowHp = hud.health <= 30;
  const lowAmmo = hud.mag <= Math.ceil(hud.magSize * 0.2);
  return (
    <div className="pointer-events-none absolute inset-0 font-mono text-foreground">
      {/* Top */}
      <div className="safe-top safe-x absolute inset-x-0 top-0 flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <button onPointerDown={stop} onClick={p.onPause} className="hud-glass pointer-events-auto flex h-11 w-11 items-center justify-center rounded-md" aria-label="Pause">
            <Pause className="h-5 w-5" />
          </button>
          <div className="hud-glass rounded-md px-3 py-1.5">
            <div className={`text-lg font-bold leading-tight ${hud.timeDown && hud.time < 10 ? 'text-destructive' : ''}`}>{fmt(hud.time)}</div>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1.5 w-20 overflow-hidden rounded bg-white/15 sm:w-28">
                <div className={`h-full transition-all ${lowHp ? 'bg-destructive' : 'bg-primary'}`} style={{ width: `${hud.health}%` }} />
              </div>
              <span className={`text-xs ${lowHp ? 'text-destructive' : ''}`}>{Math.ceil(hud.health)}</span>
            </div>
          </div>
        </div>
        <div className="hud-glass hidden min-w-0 rounded-md px-3 py-1.5 text-center sm:block">
          <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Wave {hud.wave} · Hostiles {hud.enemies}</div>
          <div className="truncate text-xs text-primary">{hud.objective}</div>
        </div>
        <div className="flex items-start gap-2">
          <div className="hud-glass rounded-md px-3 py-1.5 text-right">
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{w.name}{w.autoCapable ? ` · ${hud.auto ? 'AUTO' : 'SEMI'}` : ''}</div>
            <div className="leading-tight">
              <span className={`text-2xl font-bold ${lowAmmo ? 'text-destructive' : ''}`}>{hud.mag}</span>
              <span className="text-sm text-muted-foreground"> / {hud.reserve < 0 ? '∞' : hud.reserve}</span>
            </div>
            <div className="text-[10px] uppercase tracking-widest text-primary">{hud.reloading ? 'Reloading…' : hud.mag === 0 ? 'Empty' : `Mag ${hud.magSize}`}</div>
          </div>
          <div className="flex flex-col gap-2">
            <button onPointerDown={stop} onClick={p.onMute} className="hud-glass pointer-events-auto flex h-9 w-9 items-center justify-center rounded-md" aria-label="Mute">
              {p.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button onPointerDown={stop} onClick={p.onSettings} className="hud-glass pointer-events-auto flex h-9 w-9 items-center justify-center rounded-md" aria-label="Settings">
              <Cog className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
      {/* Score under top bar */}
      <div className="absolute left-1/2 top-[calc(max(0.75rem,env(safe-area-inset-top))+3.6rem)] -translate-x-1/2 text-center sm:top-[calc(max(0.75rem,env(safe-area-inset-top))+3.8rem)]">
        <div className="text-2xl font-bold tracking-wider drop-shadow">{hud.score.toLocaleString('en-US')}</div>
        <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground sm:hidden">W{hud.wave} · {hud.enemies} left · {hud.objective}</div>
        {hud.streak >= 3 && <div className="text-xs text-primary">STREAK ×{hud.streak}</div>}
      </div>

      {/* Threat indicators */}
      {hud.threatLeft > 0 && (
        <div className="absolute left-2 top-1/2 flex -translate-y-1/2 items-center text-destructive"><ChevronLeft className="h-8 w-8" /><span className="text-sm font-bold">{hud.threatLeft}</span></div>
      )}
      {hud.threatRight > 0 && (
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center text-destructive"><span className="text-sm font-bold">{hud.threatRight}</span><ChevronRight className="h-8 w-8" /></div>
      )}

      <Crosshair aiming={hud.aiming} />
      {p.hitKind && (
        <div key={p.hitKey} className="animate-hitmark absolute left-1/2 top-1/2 -ml-4 -mt-4 h-8 w-8">
          <HitMarker color={p.hitKind === 'kill' ? 'hsl(var(--destructive))' : p.hitKind === 'head' ? 'hsl(var(--primary))' : 'white'} />
        </div>
      )}

      {/* Bottom controls */}
      <div className="safe-bottom safe-x absolute inset-x-0 bottom-0 flex items-end justify-between">
        <button
          onPointerDown={e => { stop(e); p.onAim(); }}
          className={`pointer-events-auto flex h-20 w-20 items-center justify-center rounded-full border-2 text-sm font-bold tracking-widest ${hud.aiming ? 'border-primary bg-primary/30 text-primary' : 'hud-glass'}`}
        >AIM</button>
        <div className="flex items-end gap-2">
          <div className="flex flex-col gap-2">
            {w.autoCapable && (
              <button onPointerDown={stop} onClick={p.onAuto} className="hud-glass pointer-events-auto h-10 w-14 rounded-md text-[10px] font-bold">{hud.auto ? 'AUTO' : 'SEMI'}</button>
            )}
            {p.canSwap && (
              <button onPointerDown={stop} onClick={p.onSwap} className="hud-glass pointer-events-auto flex h-10 w-14 items-center justify-center rounded-md" aria-label="Switch weapon"><Repeat className="h-4 w-4" /></button>
            )}
            <button onPointerDown={stop} onClick={p.onReload} className="hud-glass pointer-events-auto flex h-12 w-14 items-center justify-center rounded-md" aria-label="Reload"><RotateCw className="h-5 w-5" /></button>
          </div>
          <button
            onPointerDown={e => { stop(e); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); p.onFire(true); }}
            onPointerUp={e => { stop(e); p.onFire(false); }}
            onPointerCancel={() => p.onFire(false)}
            onContextMenu={e => e.preventDefault()}
            className="pointer-events-auto flex h-24 w-24 items-center justify-center rounded-full border-2 border-destructive/80 bg-destructive/35 text-base font-bold tracking-widest backdrop-blur active:bg-destructive/60"
          >FIRE</button>
        </div>
      </div>
    </div>
  );
}

function Crosshair({ aiming }: { aiming: boolean }) {
  if (aiming) {
    return (
      <div className="absolute left-1/2 top-1/2 -ml-[22px] -mt-[22px] h-11 w-11 rounded-full border border-white/70">
        <div className="absolute left-1/2 top-1/2 -ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full bg-destructive shadow-[0_0_6px_hsl(var(--destructive))]" />
      </div>
    );
  }
  const bar = 'absolute bg-white shadow-[0_0_2px_black]';
  return (
    <div className="absolute left-1/2 top-1/2 h-0 w-0">
      <div className={`${bar} -left-px -top-[18px] h-2.5 w-0.5`} />
      <div className={`${bar} -left-px top-[8px] h-2.5 w-0.5`} />
      <div className={`${bar} -left-[18px] -top-px h-0.5 w-2.5`} />
      <div className={`${bar} left-[8px] -top-px h-0.5 w-2.5`} />
      <div className="absolute -left-[2px] -top-[2px] h-1 w-1 rounded-full bg-primary" />
    </div>
  );
}

function HitMarker({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" stroke={color} strokeWidth="3" strokeLinecap="round">
      <path d="M4 4l7 7M28 4l-7 7M4 28l7-7M28 28l-7-7" />
    </svg>
  );
}
