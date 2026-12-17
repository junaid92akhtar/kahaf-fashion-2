import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { MainMenu, type MenuTarget } from '../components/MainMenu';
import { ModesScreen, WeaponsScreen } from '../components/ModesWeapons';
import { FriendsScreen } from '../components/FriendsScreen';
import { LobbyScreen } from '../components/LobbyScreen';
import { lastRoom, loadIdentity, rememberRoom, type Identity } from '../game/identity';
import { leaveRoom } from '../lib/rooms.functions';
import { z } from 'zod';
import { SettingsPanel, StatsPanel } from '../components/SettingsStats';
import { SetupScreen } from '../components/SetupScreen';
import { PlayScreen } from '../components/PlayScreen';
import { Screen } from '../components/ui-kit';
import { CameraManager } from '../game/camera';
import { audio } from '../game/audio';
import { MISSIONS, MODES, weaponById, type ModeId } from '../game/config';
import type { GameResults } from '../game/engine';
import { DEFAULT_STATS, type Difficulty, loadSettings, loadStats, resetStats, saveSettings, saveStats, type Settings, type Stats } from '../game/storage';

export const Route = createFileRoute('/')({
  ssr: false,
  validateSearch: z.object({ room: z.string().max(10).optional() }),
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

type View = 'menu' | 'solo' | 'friends' | 'lobby' | 'weapons' | 'settings' | 'stats' | 'setup' | 'play';

function App() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [view, setView] = useState<View>(search.room ? 'friends' : 'menu');
  const [identity, setIdentity] = useState<Identity>(() => loadIdentity());
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [coopDifficulty, setCoopDifficulty] = useState<Difficulty>('normal');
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
    if (search.room) void navigate({ search: {} });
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
    setView(t);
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

  const modeLabel = mode === 'coop' ? `Co-op · room ${roomCode}` : mode === 'mission' ? MISSIONS.find(m => m.id === missionId)?.name ?? 'Mission' : MODES.find(m => m.id === mode)?.name ?? '';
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
      {view === 'solo' && (
        <ModesScreen stats={stats} difficulty={settings.difficulty} onDifficulty={d => setSettings({ ...settings, difficulty: d })} onBack={toMenu} onStart={begin} />
      )}
      {view === 'friends' && (
        <FriendsScreen
          identity={identity} onIdentity={setIdentity} initialCode={search.room ?? lastRoom() ?? undefined} onBack={toMenu}
          onRoom={code => { rememberRoom(code); setRoomCode(code); setView('lobby'); }}
        />
      )}
      {view === 'lobby' && roomCode && (
        <LobbyScreen
          code={roomCode} identity={identity}
          onLeave={() => { rememberRoom(null); setRoomCode(null); setView('friends'); }}
          onMatch={d => { setCoopDifficulty(d); setMode('coop'); setMissionId(undefined); setView('setup'); }}
        />
      )}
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
          onBack={() => {
            if (mode === 'coop' && roomCode) {
              void leaveRoom({ data: { playerId: identity.playerId, token: identity.token, code: roomCode } }).catch(() => {});
              rememberRoom(null);
            }
            toMenu();
          }}
          onStart={camOn => { audio.unlock(); setWithCamera(camOn); setCameraLost(false); setView('play'); }}
        />
      )}
      {view === 'play' && !fatal && (
        <PlayScreen
          key={`${mode}-${missionId}`}
          mode={mode} missionId={missionId} weaponId={weaponId} stats={stats}
          settings={mode === 'coop' ? { ...settings, difficulty: coopDifficulty } : settings}
          coop={mode === 'coop' && roomCode ? { code: roomCode, identity } : undefined}
          cameraLost={withCamera && cameraLost} onRetryCamera={retryCamera}
          onSettings={s => setSettings(mode === 'coop' ? { ...s, difficulty: settings.difficulty } : s)} onEnd={recordResult} onExit={() => { if (mode === 'coop') rememberRoom(null); toMenu(); }}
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
