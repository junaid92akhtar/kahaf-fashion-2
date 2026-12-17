import { Lock, Check } from 'lucide-react';
import { Screen } from './ui-kit';
import { DIFFICULTIES, MISSIONS, MODES, WEAPONS, type ModeId } from '../game/config';
import type { Difficulty, Stats } from '../game/storage';
import { audio } from '../game/audio';

const DIFF_INFO: Record<Difficulty, string> = {
  easy: 'Slower enemies, fewer attacks, lower damage.',
  normal: 'Balanced enemy behaviour.',
  hard: 'Faster attacks, more movement, tougher enemies.',
  expert: 'Aggressive elite enemies and half the ammo and healing.',
};

interface SoloProps {
  stats: Stats; difficulty: Difficulty; onDifficulty: (d: Difficulty) => void;
  onBack: () => void; onStart: (m: ModeId, missionId?: string) => void;
}

export function ModesScreen({ stats, difficulty, onDifficulty, onBack, onStart }: SoloProps) {
  const click = (m: ModeId, id?: string) => { audio.unlock(); audio.play('ui'); onStart(m, id); };
  return (
    <Screen title="Play solo" onBack={onBack}>
      <div className="hud-glass mb-4 rounded-md p-4">
        <div className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-muted-foreground">AI difficulty</div>
        <div className="grid grid-cols-4 gap-1.5">
          {DIFFICULTIES.map(d => (
            <button key={d} onClick={() => { audio.play('ui'); onDifficulty(d); }}
              className={`rounded px-2 py-2 text-xs font-bold uppercase tracking-wider ${difficulty === d ? 'bg-primary text-primary-foreground' : 'bg-white/5 text-muted-foreground hover:text-foreground'}`}>
              {d}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{DIFF_INFO[difficulty]}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {MODES.filter(m => m.id !== 'mission' && m.id !== 'coop').map(m => (
          <button key={m.id} onClick={() => click(m.id)} className="hud-glass rounded-md p-4 text-left hover:border-primary">
            <div className="text-lg font-bold uppercase tracking-widest">{m.name}</div>
            <div className="text-sm text-muted-foreground">{m.desc}</div>
            <div className="mt-2 font-mono text-xs text-primary">BEST {stats.bestByMode[m.id] ?? 0}</div>
          </button>
        ))}
      </div>
      <h2 className="mb-2 mt-8 text-sm font-semibold uppercase tracking-[0.3em] text-muted-foreground">Missions</h2>
      <div className="grid gap-3">
        {MISSIONS.map((m, i) => {
          const done = stats.missionsCompleted.includes(m.id);
          return (
            <button key={m.id} onClick={() => click('mission', m.id)} className="hud-glass flex items-center gap-4 rounded-md p-4 text-left hover:border-primary">
              <div className="font-mono text-2xl font-bold text-primary">0{i + 1}</div>
              <div className="min-w-0 flex-1">
                <div className="font-bold uppercase tracking-widest">{m.name}</div>
                <div className="text-sm text-muted-foreground">{m.brief} · {m.ammo} rounds</div>
              </div>
              {done && <Check className="h-5 w-5 shrink-0 text-primary" />}
            </button>
          );
        })}
      </div>
    </Screen>
  );
}

export function WeaponsScreen({ stats, onBack, onSelect }: { stats: Stats; onBack: () => void; onSelect: (id: string) => void }) {
  return (
    <Screen title="Weapons" onBack={onBack}>
      <p className="mb-4 text-sm text-muted-foreground">Unlock weapons by reaching a best score. In battle, switch between unlocked weapons with the swap button or keys 1–3.</p>
      <div className="grid gap-3">
        {WEAPONS.map(w => {
          const locked = stats.bestScore < w.unlockScore;
          const sel = stats.selectedWeapon === w.id;
          return (
            <button
              key={w.id}
              disabled={locked}
              onClick={() => { audio.play('ui'); onSelect(w.id); }}
              className={`hud-glass rounded-md p-4 text-left ${sel ? 'border-primary' : ''} ${locked ? 'opacity-50' : 'hover:border-primary'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold uppercase tracking-widest">{w.name}</div>
                  <div className="text-xs text-muted-foreground">{w.kind}{w.autoCapable ? ' · semi/auto' : ' · semi-auto'}</div>
                </div>
                {locked ? (
                  <span className="flex items-center gap-1 font-mono text-xs"><Lock className="h-4 w-4" /> {w.unlockScore}</span>
                ) : sel ? <span className="font-mono text-xs text-primary">EQUIPPED</span> : null}
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2 font-mono text-xs">
                <Stat label="DMG" v={w.damage} max={80} />
                <Stat label="RATE" v={Math.round(60 / w.fireInterval)} max={900} />
                <Stat label="MAG" v={w.magSize} max={40} />
                <Stat label="RELOAD" v={w.reloadTime} max={3} suffix="s" invert />
              </div>
            </button>
          );
        })}
      </div>
    </Screen>
  );
}

function Stat({ label, v, max, suffix = '', invert }: { label: string; v: number; max: number; suffix?: string; invert?: boolean }) {
  const pct = Math.min(100, (invert ? 1 - v / max + 0.3 : v / max) * 100);
  return (
    <div>
      <div className="flex justify-between text-muted-foreground"><span>{label}</span><span className="text-foreground">{v}{suffix}</span></div>
      <div className="mt-1 h-1 rounded bg-muted"><div className="h-1 rounded bg-primary" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
