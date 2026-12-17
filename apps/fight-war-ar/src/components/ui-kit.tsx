import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { audio } from '../game/audio';

export function Screen({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <div className="grid-bg fixed inset-0 overflow-y-auto">
      <div className="safe-top safe-x mx-auto w-full max-w-3xl pb-12">
        <div className="flex items-center gap-3 py-4">
          <button
            onClick={() => { audio.play('ui'); onBack(); }}
            className="hud-glass flex h-10 w-10 items-center justify-center rounded-md hover:border-primary"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-2xl font-bold uppercase tracking-[0.2em]">{title}</h1>
        </div>
        {children}
      </div>
    </div>
  );
}

export function MenuButton({ children, onClick, primary, sub }: { children: ReactNode; onClick: () => void; primary?: boolean; sub?: string }) {
  return (
    <button
      onClick={() => { audio.unlock(); audio.play('ui'); onClick(); }}
      className={`group w-full rounded-md border px-5 py-3 text-left transition-all active:scale-[0.98] ${
        primary
          ? 'border-primary bg-primary text-primary-foreground hover:brightness-110'
          : 'hud-glass hover:border-primary/70 hover:bg-secondary/60'
      }`}
    >
      <div className="text-lg font-bold uppercase tracking-[0.18em]">{children}</div>
      {sub && <div className={`text-xs ${primary ? 'text-primary-foreground/75' : 'text-muted-foreground'}`}>{sub}</div>}
    </button>
  );
}
