// Camera engine: permission, rear-camera preference, fallback, switching, interruption and cleanup.
// Footage stays on the device: it's only attached to a local <video> element, never recorded or sent.
export type CameraError = 'denied' | 'unavailable' | 'insecure' | 'unsupported' | 'interrupted' | 'unknown';

export class CameraManager {
  stream: MediaStream | null = null;
  facing: 'environment' | 'user' = 'environment';
  devices: MediaDeviceInfo[] = [];
  onInterrupted: (() => void) | null = null;

  static describe(err: CameraError) {
    switch (err) {
      case 'denied': return 'Camera permission was blocked. Allow camera access in your browser settings (the icon in the address bar), then try again.';
      case 'unavailable': return 'No camera was found, or another app is using it. Close other camera apps and try again.';
      case 'insecure': return 'Camera access needs a secure (HTTPS) connection.';
      case 'unsupported': return 'This browser does not support camera access.';
      case 'interrupted': return 'The camera stream stopped. Tap retry to reconnect.';
      default: return 'The camera could not be started.';
    }
  }

  async start(video: HTMLVideoElement, facing = this.facing): Promise<CameraError | null> {
    if (!window.isSecureContext) return 'insecure';
    if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
    this.stop(video);
    const attempts: MediaStreamConstraints[] = [
      { video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
      { video: { facingMode: facing === 'environment' ? 'user' : 'environment' }, audio: false },
      { video: true, audio: false },
    ];
    let lastErr: unknown = null;
    for (const c of attempts) {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia(c);
        break;
      } catch (e) {
        lastErr = e;
        const name = (e as DOMException)?.name;
        if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
      }
    }
    if (!this.stream) {
      const name = (lastErr as DOMException)?.name;
      return name === 'NotFoundError' || name === 'NotReadableError' || name === 'OverconstrainedError' ? 'unavailable' : 'unknown';
    }
    const track = this.stream.getVideoTracks()[0];
    const s = track?.getSettings();
    this.facing = s?.facingMode === 'user' ? 'user' : s?.facingMode === 'environment' ? 'environment' : facing;
    track?.addEventListener('ended', () => this.onInterrupted?.());
    video.srcObject = this.stream;
    video.muted = true;
    video.playsInline = true;
    try { await video.play(); } catch { /* autoplay may resume on next gesture */ }
    try { this.devices = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'); } catch { /* ignore */ }
    return null;
  }

  get canSwitch() { return this.devices.length > 1; }
  get mirrored() { return this.facing === 'user'; }

  async switch(video: HTMLVideoElement) {
    return this.start(video, this.facing === 'environment' ? 'user' : 'environment');
  }

  get active() {
    return !!this.stream && this.stream.getVideoTracks().some(t => t.readyState === 'live');
  }

  stop(video?: HTMLVideoElement | null) {
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    if (video) video.srcObject = null;
  }
}
