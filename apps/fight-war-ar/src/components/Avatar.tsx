import { Crosshair, Flame, Shield, Skull, Star, Swords, Target, Zap, type LucideIcon } from 'lucide-react';

export const AVATARS: { id: string; Icon: LucideIcon; color: string }[] = [
  { id: 'shield', Icon: Shield, color: 'hsl(82 35% 45%)' },
  { id: 'skull', Icon: Skull, color: 'hsl(0 0% 75%)' },
  { id: 'crosshair', Icon: Crosshair, color: 'hsl(38 95% 55%)' },
  { id: 'flame', Icon: Flame, color: 'hsl(15 85% 55%)' },
  { id: 'zap', Icon: Zap, color: 'hsl(52 90% 55%)' },
  { id: 'star', Icon: Star, color: 'hsl(190 60% 55%)' },
  { id: 'swords', Icon: Swords, color: 'hsl(280 30% 65%)' },
  { id: 'target', Icon: Target, color: 'hsl(4 80% 60%)' },
];

export function Avatar({ id, size = 40 }: { id: string; size?: number }) {
  const a = AVATARS.find(x => x.id === id) ?? AVATARS[0];
  return (
    <div className="flex shrink-0 items-center justify-center rounded-md border border-white/15 bg-black/40" style={{ width: size, height: size, color: a.color }}>
      <a.Icon style={{ width: size * 0.55, height: size * 0.55 }} />
    </div>
  );
}
