// Runtime capability detection — every result is measured, never assumed.
export interface Compat {
  secure: boolean;
  camera: boolean;
  webgl: boolean;
  webgl2: boolean;
  maxTexture: number;
  webAudio: boolean;
  touch: boolean;
  orientation: boolean;
  orientationNeedsPermission: boolean;
  webxr: 'supported' | 'unsupported' | 'unavailable';
  mobile: boolean;
  storage: boolean;
}

export async function detectCompat(): Promise<Compat> {
  let webgl = false, webgl2 = false, maxTexture = 0;
  try {
    const c = document.createElement('canvas');
    const gl2 = c.getContext('webgl2');
    const gl = (gl2 || c.getContext('webgl')) as WebGLRenderingContext | null;
    webgl = !!gl;
    webgl2 = !!gl2;
    if (gl) maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  } catch { /* no webgl */ }

  let webxr: Compat['webxr'] = 'unavailable';
  const xr = (navigator as Navigator & { xr?: { isSessionSupported(m: string): Promise<boolean> } }).xr;
  if (xr) {
    try { webxr = (await xr.isSessionSupported('immersive-ar')) ? 'supported' : 'unsupported'; } catch { webxr = 'unsupported'; }
  }
  let storage = false;
  try { localStorage.setItem('fwar.t', '1'); localStorage.removeItem('fwar.t'); storage = true; } catch { /* blocked */ }

  const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
  return {
    secure: window.isSecureContext,
    camera: !!navigator.mediaDevices?.getUserMedia,
    webgl, webgl2, maxTexture,
    webAudio: !!(window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext),
    touch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
    orientation: !!DOE,
    orientationNeedsPermission: typeof DOE?.requestPermission === 'function',
    webxr,
    mobile: /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent),
    storage,
  };
}

export async function requestOrientationPermission(): Promise<boolean> {
  const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
  if (!DOE) return false;
  if (typeof DOE.requestPermission === 'function') {
    try { return (await DOE.requestPermission()) === 'granted'; } catch { return false; }
  }
  return true;
}
