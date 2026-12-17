import { useEffect, useState, type RefObject } from 'react';
import { Camera, CheckCircle2, CircleSlash, RefreshCw, SwitchCamera, ShieldCheck, Compass } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Screen } from './ui-kit';
import { CameraManager, type CameraError } from '../game/camera';
import { detectCompat, requestOrientationPermission, type Compat } from '../game/compat';
import { audio } from '../game/audio';
import type { Settings } from '../game/storage';

interface Props {
  cam: CameraManager;
  videoRef: RefObject<HTMLVideoElement | null>;
  settings: Settings;
  onSettings: (s: Settings) => void;
  modeLabel: string;
  onBack: () => void;
  onStart: (withCamera: boolean) => void;
}

export function SetupScreen({ cam, videoRef, settings, onSettings, modeLabel, onBack, onStart }: Props) {
  const [compat, setCompat] = useState<Compat | null>(null);
  const [status, setStatus] = useState<'idle' | 'starting' | 'live' | CameraError>(cam.active ? 'live' : 'idle');
  const [gyroOk, setGyroOk] = useState<boolean | null>(null);

  useEffect(() => { void detectCompat().then(setCompat); }, []);

  const startCam = async (switching = false) => {
    audio.unlock();
    const v = videoRef.current;
    if (!v) return;
    setStatus('starting');
    const err = switching ? await cam.switch(v) : await cam.start(v, settings.facing);
    if (!err) onSettings({ ...settings, facing: cam.facing });
    setStatus(err ?? 'live');
  };

  const enableGyro = async () => {
    const ok = await requestOrientationPermission();
    setGyroOk(ok);
    onSettings({ ...settings, gyro: ok });
  };

  const live = status === 'live';
  const err = status !== 'idle' && status !== 'starting' && status !== 'live' ? status : null;

  return (
    <Screen title="Camera setup" onBack={onBack}>
      <div className="grid gap-4 md:grid-cols-[1fr_280px]">
        <div className="hud-glass relative flex aspect-video items-center justify-center overflow-hidden rounded-md">
          {!live && (
            <div className="p-6 text-center">
              <Camera className="mx-auto mb-3 h-10 w-10 text-primary" />
              {err ? (
                <>
                  <p className="font-semibold text-destructive">Camera unavailable</p>
                  <p className="mt-1 text-sm text-muted-foreground">{CameraManager.describe(err)}</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Button onClick={() => startCam()}><RefreshCw className="mr-2 h-4 w-4" />Retry</Button>
                    <Button variant="outline" onClick={() => onStart(false)}>Play without camera</Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    The camera is shown only on your screen as the battlefield background. Nothing is recorded, stored or uploaded.
                  </p>
                  <Button className="mt-4" disabled={status === 'starting'} onClick={() => startCam()}>
                    {status === 'starting' ? 'Requesting…' : 'Enable camera'}
                  </Button>
                </>
              )}
            </div>
          )}
          {live && (
            <div className="absolute inset-0 flex items-end justify-between p-3">
              <span className="hud-glass rounded px-2 py-1 font-mono text-xs"><span className="mr-1 text-primary">●</span>LIVE · {cam.facing === 'user' ? 'FRONT' : 'REAR'}</span>
              {cam.canSwitch && (
                <Button size="sm" variant="outline" onClick={() => startCam(true)}><SwitchCamera className="mr-1 h-4 w-4" />Switch</Button>
              )}
            </div>
          )}
        </div>
        <div className="hud-glass rounded-md p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-widest"><ShieldCheck className="h-4 w-4 text-primary" />Device check</div>
          {!compat ? <p className="text-sm text-muted-foreground">Checking…</p> : (
            <ul className="space-y-1.5 text-sm">
              <Check ok={compat.secure} label="Secure connection" />
              <Check ok={compat.camera} label="Camera API" />
              <Check ok={compat.webgl} label={compat.webgl2 ? 'WebGL 2' : 'WebGL'} />
              <Check ok={compat.webAudio} label="Web Audio" />
              <Check ok={compat.touch} label="Touch input" neutral />
              <Check ok={compat.orientation && compat.mobile} label="Motion sensors" neutral />
              <Check ok={compat.webxr === 'supported'} label={`Spatial AR (WebXR): ${compat.webxr}`} neutral />
              <Check ok={compat.storage} label="Local save" />
            </ul>
          )}
          {compat?.webxr === 'supported' && (
            <p className="mt-2 text-xs text-muted-foreground">Your browser supports immersive AR. This release plays in camera-overlay mode, where enemy distances are virtual, not measured.</p>
          )}
        </div>
      </div>

      {compat && !compat.webgl && (
        <p className="mt-4 rounded-md border border-destructive p-3 text-sm text-destructive">WebGL is unavailable, so the 3D battlefield can’t render. Try enabling hardware acceleration or another browser.</p>
      )}

      {compat?.orientation && compat.mobile && (
        <div className="hud-glass mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md p-4">
          <div className="flex items-center gap-3">
            <Compass className="h-5 w-5 text-primary" />
            <div>
              <div className="text-sm font-semibold uppercase tracking-wider">Motion aiming (optional)</div>
              <div className="text-xs text-muted-foreground">
                {gyroOk === false ? 'Motion permission denied — touch aiming will be used.' : settings.gyro ? 'Enabled. Hold your phone where you want “forward” to be; it calibrates when the battle starts.' : 'Aim by moving your phone. Touch aiming always works too.'}
              </div>
            </div>
          </div>
          <Button variant="outline" onClick={() => (settings.gyro ? onSettings({ ...settings, gyro: false }) : enableGyro())}>
            {settings.gyro ? 'Disable' : 'Enable'}
          </Button>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" className="h-12 flex-1 text-base font-bold uppercase tracking-[0.2em]" disabled={!live || !compat?.webgl} onClick={() => onStart(true)}>
          Start battle · {modeLabel}
        </Button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Controls — touch: drag to aim, tap to shoot, use the AIM / FIRE buttons. Desktop: click to lock the mouse, move to aim, left click fire, right click aim, R reload, 1–3 weapons, B fire mode, M mute, Esc pause.
      </p>
    </Screen>
  );
}

function Check({ ok, label, neutral }: { ok: boolean; label: string; neutral?: boolean }) {
  return (
    <li className="flex items-center gap-2">
      {ok ? <CheckCircle2 className="h-4 w-4 text-primary" /> : <CircleSlash className={`h-4 w-4 ${neutral ? 'text-muted-foreground' : 'text-destructive'}`} />}
      <span className={ok ? '' : 'text-muted-foreground'}>{label}</span>
    </li>
  );
}
