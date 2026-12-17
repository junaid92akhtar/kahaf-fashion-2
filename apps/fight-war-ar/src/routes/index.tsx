import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { MainMenu, type MenuTarget } from '../components/MainMenu';
import { ModesScreen, WeaponsScreen } from '../components/ModesWeapons';
import { SettingsPanel, StatsPanel } from '../components/SettingsStats';
import { SetupScreen } from '../components/SetupScreen';
import { PlayScreen } from '../components/PlayScreen';
import { Screen } from '../components/ui-kit';
import { CameraManager } from '../game/camera';
import { audio } from '../game/audio';
import { MISSIONS, MODES, weaponById, type ModeId } from '../game/config';
import type { GameResults } from '../game/engine';
import { DEFAULT_STATS, loadSettings, loadStats, resetStats, saveSettings, saveStats, type Settings, type Stats } from '../game/storage';

export const Route = createFileRoute('/')({
  ssr: false,
  head: () => ({
    meta: [
      { title: 'FIGHT WAR AR — Camera combat' },
      { name: 'description', content: 'A first-person shooter played over your live device camera, right in the browser.' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { name: 'theme-color', content: '#0f100d' },
    ],
  }),
  component: App,
});

type View = 'menu' | 'modes' | 'weapons' | 'settings' | 'stats' | 'setup' | 'play';

function App() {
  const [view, setView] = useState<View>('menu');
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings());
  const [stats, setStats] = useState<Stats>(() => loadStats());
  const [mode, setMode] = useState<ModeId>('survival');
  const [missionId, setMissionId] = useState<string | undefined>();
  const [withCamera, setWithCamera] = useState(true);
  const [cameraLost, setCameraLost] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const camRef = useRef(new CameraManager());
  const cam = camRef.current;

  useEffect(() => { document.documentElement.classList.add('dark'); }, []);
  useEffect(() => { audio.setVolume(settings.volume, settings.muted); }, [settings]);
  useEffect(() => {
    cam.onInterrupted = () => setCameraLost(true);
    return () => cam.stop(videoRef.current);
  }, [cam]);

  // Unexpected errors never leave a blank screen
  const [fatal, setFatal] = useState<string | null>(null);
  useEffect(() => {
    const onErr = (e: ErrorEvent) => { console.error(e.error); if (view === 'play') setFatal(e.message || 'Unexpected error'); };
    window.addEventListener('error', onErr);
    return () => window.removeEventListener('error', onErr);
  }, [view]);

  const setSettings = (s: Settings) => { setSettingsState(s); saveSettings(s); };

  const toMenu = () => {
    cam.stop(videoRef.current); // release the camera whenever gameplay is left
    setCameraLost(false);
    setFatal(null);
    setStats(loadStats());
    setView('menu');
  };

  const begin = (m: ModeId, mission?: string) => {
    setMode(m);
    setMissionId(mission);
    setView('setup');
  };

  const onMenu = (t: MenuTarget) => {
    if (t === 'play') begin('survival');
    else if (t === 'training') begin('training');
    else setView(t);
  };

  const recordResult = (r: GameResults): Stats => {
    const s = loadStats();
    const counts = r.mode !== 'training';
    const next: Stats = {
      ...s,
      gamesPlayed: s.gamesPlayed + 1,
      shotsFired: s.shotsFired + r.shots,
      shotsHit: s.shotsHit + r.hits,
      headshots: s.headshots + r.headshots,
      enemiesDefeated: s.enemiesDefeated + (counts ? r.kills : 0),
      bestScore: counts ? Math.max(s.bestScore, r.score) : s.bestScore,
      highestWave: r.mode === 'survival' ? Math.max(s.highestWave, r.wave) : s.highestWave,
      bestByMode: { ...s.bestByMode, [r.mode]: Math.max(s.bestByMode[r.mode] ?? 0, r.score) },
      missionsCompleted: r.mode === 'mission' && r.success && r.missionId && !s.missionsCompleted.includes(r.missionId)
        ? [...s.missionsCompleted, r.missionId] : s.missionsCompleted,
    };
    saveStats(next);
    setStats(next);
    return next;
  };

  const retryCamera = async () => {
    const v = videoRef.current;
    if (!v) return;
    const err = await cam.start(v, settings.facing);
    if (!err) setCameraLost(false);
  };

  const modeLabel = mode === 'mission' ? MISSIONS.find(m => m.id === missionId)?.name ?? 'Mission' : MODES.find(m => m.id === mode)?.name ?? '';
  const showVideo = view === 'setup' || (view === 'play' && withCamera);
  const weaponId = stats.bestScore >= weaponById(stats.selectedWeapon).unlockScore ? stats.selectedWeapon : 'm4';

  return (
    <>
      {/* Live camera layer, always behind the 3D canvas */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={`fixed inset-0 h-full w-full object-cover ${showVideo ? '' : 'hidden'} ${cam.mirrored ? '-scale-x-100' : ''}`}
      />
      {view === 'play' && !withCamera && (
        <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_50%_40%,hsl(75_12%_28%),hsl(80_10%_8%))]" />
      )}

      {view === 'menu' && <MainMenu stats={stats} onSelect={onMenu} />}
      {view === 'modes' && <ModesScreen stats={stats} onBack={toMenu} onStart={begin} />}
      {view === 'weapons' && (
        <WeaponsScreen stats={stats} onBack={toMenu} onSelect={id => { const n = { ...stats, selectedWeapon: id }; setStats(n); saveStats(n); }} />
      )}
      {view === 'settings' && (
        <Screen title="Settings" onBack={toMenu}>
          <SettingsPanel settings={settings} onChange={setSettings} gyroAvailable={'DeviceOrientationEvent' in window && navigator.maxTouchPoints > 0} />
          <p className="mt-3 text-xs text-muted-foreground">Settings are saved on this device.</p>
        </Screen>
      )}
      {view === 'stats' && (
        <Screen title="Statistics" onBack={toMenu}>
          <StatsPanel stats={stats} onReset={() => { resetStats(); setStats({ ...DEFAULT_STATS }); }} />
        </Screen>
      )}
      {view === 'setup' && (
        <SetupScreen
          cam={cam} videoRef={videoRef} settings={settings} onSettings={setSettings} modeLabel={modeLabel}
          onBack={toMenu}
          onStart={camOn => { audio.unlock(); setWithCamera(camOn); setCameraLost(false); setView('play'); }}
        />
      )}
      {view === 'play' && !fatal && (
        <PlayScreen
          key={`${mode}-${missionId}`}
          mode={mode} missionId={missionId} weaponId={weaponId} settings={settings} stats={stats}
          cameraLost={withCamera && cameraLost} onRetryCamera={retryCamera}
          onSettings={setSettings} onEnd={recordResult} onExit={toMenu}
        />
      )}
      {fatal && (
        <Screen title="Something went wrong" onBack={toMenu}>
          <p className="text-sm text-muted-foreground">{fatal}</p>
          <p className="mt-2 text-sm text-muted-foreground">Your stats are safe. Go back to the menu and start again.</p>
        </Screen>
      )}
    </>
  );
}
