import { Crosshair } from 'lucide-react';
import { MenuButton } from './ui-kit';
import type { Stats } from '../game/storage';

export type MenuTarget = 'play' | 'training' | 'modes' | 'weapons' | 'settings' | 'stats';

export function MainMenu({ stats, onSelect }: { stats: Stats; onSelect: (t: MenuTarget) => void }) {
  return (
    <div className="grid-bg fixed inset-0 overflow-y-auto">
      <div className="safe-top safe-x mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-8 py-10">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border-2 border-primary text-primary">
            <Crosshair className="h-8 w-8" />
          </div>
          <h1 className="text-5xl font-bold leading-none tracking-[0.12em]">
            FIGHT <span className="text-primary">WAR</span>
          </h1>
          <div className="mt-1 font-mono text-sm tracking-[0.6em] text-muted-foreground">— A R —</div>
          <p className="mx-auto mt-4 max-w-xs text-sm text-muted-foreground">
            First-person combat over your live camera. Your real surroundings, virtual hostiles.
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <MenuButton primary onClick={() => onSelect('play')} sub="Survival · endless waves">Play</MenuButton>
          <MenuButton onClick={() => onSelect('training')} sub="Target range · unlimited ammo">Training</MenuButton>
          <MenuButton onClick={() => onSelect('modes')} sub="Missions · Time Attack">Game modes</MenuButton>
          <MenuButton onClick={() => onSelect('weapons')} sub="Loadout & unlocks">Weapon selection</MenuButton>
          <div className="grid grid-cols-2 gap-2.5">
            <MenuButton onClick={() => onSelect('settings')}>Settings</MenuButton>
            <MenuButton onClick={() => onSelect('stats')}>Statistics</MenuButton>
          </div>
        </div>
        <div className="flex justify-center gap-6 font-mono text-xs text-muted-foreground">
          <span>BEST <b className="text-foreground">{stats.bestScore}</b></span>
          <span>WAVE <b className="text-foreground">{stats.highestWave}</b></span>
          <span>KILLS <b className="text-foreground">{stats.enemiesDefeated}</b></span>
        </div>
      </div>
    </div>
  );
}
