import { Slider } from '@project/components/ui/slider';
import { Switch } from '@project/components/ui/switch';
import { Button } from '@project/components/ui/button';
import type { ReactNode } from 'react';
import type { Settings, Stats } from '../game/storage';

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/60 py-3">
      <div className="min-w-0">
        <div className="text-sm font-semibold uppercase tracking-wider">{label}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: T[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-md border border-border p-0.5">
      {options.map(o => (
        <button key={o} onClick={() => onChange(o)} className={`rounded px-2.5 py-1 text-xs font-semibold uppercase ${value === o ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>
          {o}
        </button>
      ))}
    </div>
  );
}

export function SettingsPanel({ settings, onChange, gyroAvailable }: { settings: Settings; onChange: (s: Settings) => void; gyroAvailable: boolean }) {
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => onChange({ ...settings, [k]: v });
  return (
    <div className="hud-glass rounded-md px-4">
      <Row label="Volume">
        <Slider className="w-32" min={0} max={1} step={0.05} value={[settings.volume]} onValueChange={v => set('volume', v[0])} />
      </Row>
      <Row label="Mute"><Switch checked={settings.muted} onCheckedChange={v => set('muted', v)} /></Row>
      <Row label="Look sensitivity" hint={settings.sensitivity.toFixed(2) + '×'}>
        <Slider className="w-32" min={0.2} max={3} step={0.05} value={[settings.sensitivity]} onValueChange={v => set('sensitivity', v[0])} />
      </Row>
      <Row label="Aim sensitivity" hint={'While aiming: ' + settings.aimSensitivity.toFixed(2) + '×'}>
        <Slider className="w-32" min={0.2} max={1} step={0.05} value={[settings.aimSensitivity]} onValueChange={v => set('aimSensitivity', v[0])} />
      </Row>
      <Row label="Aim zoom"><Switch checked={settings.adsZoom} onCheckedChange={v => set('adsZoom', v)} /></Row>
      <Row label="Graphics" hint="Resolution also adapts automatically to keep play smooth">
        <Seg value={settings.quality} options={['low', 'medium', 'high']} onChange={v => set('quality', v)} />
      </Row>
      <Row label="Difficulty"><Seg value={settings.difficulty} options={['easy', 'normal', 'hard', 'expert']} onChange={v => set('difficulty', v)} /></Row>
      <Row label="Gyroscope aiming" hint={gyroAvailable ? 'Move your phone to aim. Touch aiming always works.' : 'Not available on this device'}>
        <Switch disabled={!gyroAvailable} checked={settings.gyro && gyroAvailable} onCheckedChange={v => set('gyro', v)} />
      </Row>
      <Row label="Haptics" hint="Vibration on fire and damage, where supported"><Switch checked={settings.haptics} onCheckedChange={v => set('haptics', v)} /></Row>
    </div>
  );
}

export function StatsPanel({ stats, onReset }: { stats: Stats; onReset: () => void }) {
  const acc = stats.shotsFired ? Math.round((stats.shotsHit / stats.shotsFired) * 100) : 0;
  const items: [string, string | number][] = [
    ['Best score', stats.bestScore], ['Highest wave', stats.highestWave], ['Enemies defeated', stats.enemiesDefeated],
    ['Accuracy', acc + '%'], ['Headshots', stats.headshots], ['Shots fired', stats.shotsFired],
    ['Games played', stats.gamesPlayed], ['Missions done', `${stats.missionsCompleted.length}/3`],
  ];
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map(([k, v]) => (
          <div key={k} className="hud-glass rounded-md p-3">
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{k}</div>
            <div className="font-mono text-2xl font-bold">{v}</div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        {(['survival', 'timeattack', 'training'] as const).map(m => (
          <div key={m} className="hud-glass rounded-md p-3">
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Best · {m === 'timeattack' ? 'time attack' : m}</div>
            <div className="font-mono text-xl font-bold text-primary">{stats.bestByMode[m] ?? 0}</div>
          </div>
        ))}
      </div>
      <Button variant="outline" className="mt-6" onClick={onReset}>Reset statistics</Button>
      <p className="mt-2 text-xs text-muted-foreground">Statistics are stored only on this device.</p>
    </div>
  );
}
