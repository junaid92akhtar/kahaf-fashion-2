import * as THREE from 'three';
import { audio } from './audio';
import { DIFFICULTY, MISSIONS, weaponById, WEAPONS, type ModeId, type WeaponDef } from './config';
import { Enemy, EnemyState, type EnemyParams } from './enemy';
import type { Settings } from './storage';
import { WeaponView } from './weapon';
import type { ShotPayload, Snapshot } from './sim';

export interface HudSnapshot {
  health: number;
  mag: number;
  magSize: number;
  reserve: number; // -1 = unlimited
  reloading: boolean;
  score: number;
  wave: number;
  enemies: number;
  time: number; // seconds elapsed or remaining (see timeDown)
  timeDown: boolean;
  accuracy: number;
  aiming: boolean;
  weaponId: string;
  auto: boolean;
  streak: number;
  objective: string;
  threatLeft: number;
  threatRight: number;
  fps: number;
}

export interface GameResults {
  mode: ModeId;
  missionId?: string;
  success: boolean;
  title: string;
  score: number;
  accuracy: number;
  shots: number;
  hits: number;
  headshots: number;
  kills: number;
  wave: number;
  duration: number;
  team?: number;
}

export interface EngineEvents {
  hud: (s: HudSnapshot) => void;
  hit: (kind: 'hit' | 'head' | 'kill') => void;
  hurt: () => void;
  banner: (text: string, sub?: string) => void;
  end: (r: GameResults) => void;
}

interface Particle { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }

export class GameEngine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam: THREE.PerspectiveCamera;
  private weaponView: WeaponView;
  private raycaster = new THREE.Raycaster();
  private enemies: Enemy[] = [];
  private particles: Particle[] = [];
  private raf = 0;
  private last = 0;
  private running = false;
  paused = false;
  private ended = false;

  // view
  yaw = 0;
  pitch = 0;
  private baseFov = 70;
  private gyroBase: { a: number; b: number } | null = null;
  private gyroOn = false;

  // player
  private health = 100;
  private weapon: WeaponDef;
  private ammo: Record<string, { mag: number; reserve: number }> = {};
  private lastShot = 0;
  private reloadUntil = 0;
  private trigger = false;
  private triggerConsumed = false;
  auto = false;
  aiming = false;
  private adsT = 0;

  // stats
  private score = 0;
  private shots = 0;
  private hits = 0;
  private headshots = 0;
  private kills = 0;
  private streak = 0;
  private elapsed = 0;

  // waves / spawning
  private wave = 0;
  private toSpawn = 0;
  private spawnT = 0;
  private intermission = 0;
  private timeLimit = 0;

  // co-op networking
  private net: { myId: string } | null = null;
  private netDown = false;
  private pendingShots: ShotPayload = { w: 'm4', n: 0, h: [] };
  private team = 0;
  private waveTarget = 0;
  private netT = 0;

  // perf
  private frames = 0;
  private fpsT = 0;
  private fps = 60;
  private scale = 1;
  private hudT = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private settings: Settings,
    private mode: ModeId,
    private events: EngineEvents,
    weaponId: string,
    private missionId?: string,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: settings.quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.cam = new THREE.PerspectiveCamera(this.baseFov, 1, 0.05, 200);
    this.scene.add(new THREE.HemisphereLight(0xdfe7ff, 0x3a3020, 1.6));
    const sun = new THREE.DirectionalLight(0xfff0d0, 1.8);
    sun.position.set(3, 6, 2);
    this.scene.add(sun);
    this.weaponView = new WeaponView(1);
    this.weapon = weaponById(weaponId);
    for (const w of WEAPONS) {
      const limited = mode === 'survival' || mode === 'mission' || mode === 'versus' || mode === 'coop';
      let reserve = limited ? Math.round(w.reserve * DIFFICULTY[settings.difficulty].resources) : -1;
      if (mode === 'mission') {
        const m = MISSIONS.find(x => x.id === missionId);
        reserve = Math.max(0, (m?.ammo ?? w.reserve) - w.magSize);
      }
      this.ammo[w.id] = { mag: w.magSize, reserve };
    }
    this.weaponView.setWeapon(this.weapon, false);
    const pool = new THREE.SphereGeometry(0.04, 5, 4);
    const count = settings.quality === 'low' ? 16 : settings.quality === 'medium' ? 32 : 60;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(pool, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
      m.visible = false;
      this.scene.add(m);
      this.particles.push({ mesh: m, vel: new THREE.Vector3(), life: 0 });
    }
    this.scale = settings.quality === 'low' ? 0.6 : settings.quality === 'medium' ? 0.85 : 1;
    this.resize();
    if (mode === 'timeattack') this.timeLimit = 60;
    if (mode === 'mission' && this.mission?.kind === 'survive') this.timeLimit = this.mission.target;
  }

  private get mission() { return MISSIONS.find(m => m.id === this.missionId); }

  start() {
    this.running = true;
    this.last = performance.now();
    if (this.mode === 'training') this.setupTraining();
    else if (!this.net) this.nextWave();
    const loop = (t: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      if (!this.paused) this.update(dt);
      this.render();
      this.measure(dt);
    };
    this.raf = requestAnimationFrame(loop);
    this.emitHud();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.settings.quality === 'high' ? 2 : 1.5);
    this.renderer.setPixelRatio(dpr * this.scale);
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h;
    // Keep horizontal field of view sensible in portrait.
    this.baseFov = w < h ? 78 : 62;
    this.cam.updateProjectionMatrix();
    this.weaponView.resize(w / h);
  }

  private measure(dt: number) {
    this.frames++;
    this.fpsT += dt;
    if (this.fpsT >= 2) {
      this.fps = Math.round(this.frames / this.fpsT);
      this.frames = 0;
      this.fpsT = 0;
      // Adaptive resolution: step down when struggling, recover slowly.
      if (!this.paused) {
        const prev = this.scale;
        if (this.fps < 40 && this.scale > 0.5) this.scale = Math.max(0.5, this.scale * 0.85);
        else if (this.fps > 57 && this.scale < 1 && this.settings.quality !== 'low') this.scale = Math.min(1, this.scale * 1.05);
        if (prev !== this.scale) this.resize();
      }
    }
  }

  // ---------- input API ----------
  look(dx: number, dy: number) {
    if (this.paused || this.ended) return;
    const s = this.settings.sensitivity * (this.aiming ? this.settings.aimSensitivity : 1) * 0.0045;
    this.yaw += dx * s;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * s, -0.9, 0.9);
    this.weaponView.swayX = THREE.MathUtils.clamp(this.weaponView.swayX - dx * 0.02, -1, 1);
    this.weaponView.swayY = THREE.MathUtils.clamp(this.weaponView.swayY + dy * 0.02, -1, 1);
  }

  setGyro(on: boolean) { this.gyroOn = on; this.gyroBase = null; }
  calibrateGyro() { this.gyroBase = null; }
  orientation(alpha: number, beta: number) {
    if (!this.gyroOn || this.paused) return;
    if (!this.gyroBase) { this.gyroBase = { a: alpha, b: beta }; return; }
    let da = alpha - this.gyroBase.a;
    if (da > 180) da -= 360;
    if (da < -180) da += 360;
    const db = beta - this.gyroBase.b;
    this.gyroBase = { a: alpha, b: beta };
    const s = this.settings.sensitivity * (this.aiming ? this.settings.aimSensitivity : 1);
    this.yaw -= THREE.MathUtils.degToRad(da) * s;
    this.pitch = THREE.MathUtils.clamp(this.pitch + THREE.MathUtils.degToRad(db) * s, -0.9, 0.9);
  }

  setTrigger(down: boolean) {
    this.trigger = down;
    if (down) { this.triggerConsumed = false; this.tryFire(); }
  }
  tapFire() { this.triggerConsumed = false; this.tryFire(); }
  setAim(on: boolean) { if (!this.ended) this.aiming = on; }
  toggleAuto() {
    if (!this.weapon.autoCapable) { this.auto = false; return; }
    this.auto = !this.auto;
    audio.play('ui');
    this.emitHud();
  }

  reload() {
    const a = this.ammo[this.weapon.id];
    const now = performance.now() / 1000;
    if (this.paused || this.ended || now < this.reloadUntil || this.weaponView.busy) return;
    if (a.mag >= this.weapon.magSize || a.reserve === 0) return;
    this.reloadUntil = now + this.weapon.reloadTime;
    this.weaponView.reload(this.weapon.reloadTime);
    audio.play('reload');
    this.emitHud();
  }

  switchWeapon(id: string) {
    if (id === this.weapon.id || this.paused || this.ended) return;
    this.reloadUntil = 0;
    this.weapon = weaponById(id);
    if (!this.weapon.autoCapable) this.auto = false;
    this.weaponView.setWeapon(this.weapon, true);
    audio.play('reload');
    this.emitHud();
  }

  setPaused(p: boolean) {
    this.paused = p;
    this.trigger = false;
    this.last = performance.now();
  }

  updateSettings(s: Settings) {
    const q = s.quality !== this.settings.quality;
    this.settings = s;
    if (q) { this.scale = s.quality === 'low' ? 0.6 : s.quality === 'medium' ? 0.85 : 1; this.resize(); }
  }

  // ---------- shooting pipeline ----------
  private tryFire() {
    if (this.paused || this.ended || this.netDown || (this.triggerConsumed && !this.auto)) return; // 1. state
    const now = performance.now() / 1000;
    if (now - this.lastShot < this.weapon.fireInterval) return; // 3. cooldown
    if (now < this.reloadUntil || this.weaponView.busy) return;
    const a = this.ammo[this.weapon.id];
    if (a.mag <= 0) { // 4. ammo
      audio.play('empty');
      this.triggerConsumed = true;
      this.reload();
      return;
    }
    this.triggerConsumed = true;
    this.lastShot = now;
    a.mag--;
    if (this.net) { this.pendingShots.n++; this.pendingShots.w = this.weapon.id; }
    this.shots++;
    this.weaponView.fire(this.weapon.recoil); // 5-6
    audio.play(this.weapon.id === 'dmr' ? 'fireHeavy' : 'fire');
    if (this.settings.haptics) navigator.vibrate?.(15);
    this.pitch = Math.min(0.9, this.pitch + 0.006 * this.weapon.recoil * (this.aiming ? 0.5 : 1));
    // 7. ray from crosshair (screen center) with spread
    const spread = this.weapon.spread * (this.aiming ? 0.15 : 1);
    const ndc = new THREE.Vector2((Math.random() - 0.5) * spread * 4, (Math.random() - 0.5) * spread * 4);
    this.raycaster.setFromCamera(ndc, this.cam);
    const boxes = this.enemies.filter(e => e.state !== EnemyState.DEFEATED).flatMap(e => e.hitboxes);
    const hit = this.raycaster.intersectObjects(boxes, false)[0]; // 8
    if (hit && hit.object.userData.enemy) {
      const enemy = hit.object.userData.enemy as Enemy;
      const head = hit.object.userData.zone === 'head';
      if (this.net) {
        // Co-op: report the hit; the server decides damage, defeats and score.
        this.pendingShots.h.push({ e: enemy.netId, z: head ? 'head' : 'body' });
        this.hits++;
        this.streak++;
        this.burst(hit.point, head ? 0xffe066 : 0xc8452c);
        audio.play(head ? 'headshot' : 'hit');
        this.events.hit(head ? 'head' : 'hit');
        if (a.mag === 0) this.reload();
        this.emitHud();
        return;
      }
      const dmg = this.weapon.damage * (head ? this.weapon.headMult : 1);
      const killed = enemy.damage(dmg); // 9
      this.hits++;
      this.streak++;
      const mult = 1 + Math.min(this.streak, 20) * 0.05;
      this.score += Math.round(10 * mult);
      this.burst(hit.point, head ? 0xffe066 : 0xc8452c);
      if (killed) {
        this.kills++;
        if (head) this.headshots++;
        this.score += Math.round((100 + (head ? 50 : 0) + this.wave * 10) * mult);
        audio.play('defeat');
        this.events.hit('kill');
      } else {
        audio.play(head ? 'headshot' : 'hit');
        this.events.hit(head ? 'head' : 'hit');
      }
    } else {
      this.streak = 0; // miss: no points
    }
    if (a.mag === 0) this.reload();
    this.emitHud(); // 10
  }

  private burst(p: THREE.Vector3, color: number) {
    let n = this.settings.quality === 'low' ? 4 : 8;
    for (const pt of this.particles) {
      if (pt.life > 0) continue;
      pt.mesh.position.copy(p);
      pt.vel.set((Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3);
      pt.life = 0.4;
      (pt.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      pt.mesh.visible = true;
      if (--n <= 0) break;
    }
  }

  // ---------- spawning ----------
  private params(scale: number, stationary = false): EnemyParams {
    const d = DIFFICULTY[this.settings.difficulty];
    return {
      hp: Math.round(100 * d.hp * scale),
      speed: 2.2 * d.speed * Math.min(1.6, 0.85 + scale * 0.15),
      damage: Math.round(7 * d.dmg * Math.min(2, scale)),
      attackInterval: (2.4 / Math.min(1.8, scale)) * d.cooldown,
      accuracy: Math.min(0.85, 0.4 * d.accuracy * Math.min(1.6, scale)),
      attackRange: 6 + Math.random() * 4,
      stationary,
      ...(this.mode === 'versus' ? { hp: Math.round(100 * d.hp * scale * 1.3), accuracy: Math.min(0.9, 0.48 * d.accuracy * Math.min(1.6, scale)) } : {}),
    };
  }

  private spawn(stationary = false, yaw?: number, dist?: number) {
    const scale = 1 + Math.max(0, this.wave - 1) * 0.12;
    // Spawn within reach of the current view, avoiding stacking on existing enemies.
    let y = yaw ?? this.yaw + (Math.random() - 0.5) * 1.6;
    for (let i = 0; i < 6 && yaw === undefined; i++) {
      if (this.enemies.every(e => Math.abs(e.yaw - y) > 0.18)) break;
      y = this.yaw + (Math.random() - 0.5) * 1.8;
    }
    const e = new Enemy(this.params(scale, stationary), y, dist ?? 22 + Math.random() * 10);
    this.enemies.push(e);
    this.scene.add(e.root);
  }

  private setupTraining() {
    this.wave = 1;
    const layout = [-0.6, -0.3, 0, 0.3, 0.6];
    layout.forEach((y, i) => this.spawn(true, y, 9 + (i % 3) * 5));
    this.events.banner('TRAINING RANGE', 'Unlimited ammo · Practice your aim');
  }

  private nextWave() {
    this.wave++;
    const n = this.wave;
    this.toSpawn = this.mode === 'versus' ? 3 + n : this.mode === 'mission' && this.mission?.kind !== 'survive' ? 3 + n * 2 : 4 + n * 2;
    this.spawnT = this.mode === 'versus' ? 0.3 : 1;
    const heal = DIFFICULTY[this.settings.difficulty].heal;
    if ((this.mode === 'survival' || this.mode === 'versus') && n > 1) this.health = Math.min(100, this.health + heal);
    audio.play('wave');
    if (this.mode === 'versus') this.events.banner(`ROUND ${n} / 3`, `Enemy fireteam: ${3 + n} elite soldiers`);
    else this.events.banner(`WAVE ${n}`, n > 1 && this.mode === 'survival' ? `+${heal} health restored` : 'Hostiles inbound');
  }

  private maxActive() { return this.mode === 'versus' ? 8 : Math.min(2 + this.wave, 7); }

  // ---------- update ----------
  private update(dt: number) {
    if (this.ended) return;
    this.elapsed += dt;
    // aim
    this.adsT += ((this.aiming ? 1 : 0) - this.adsT) * Math.min(1, dt * 12);
    this.weaponView.ads = this.adsT;
    const zoomFov = this.settings.adsZoom ? this.weapon.zoomFov * (this.baseFov / 62) : this.baseFov;
    this.cam.fov = THREE.MathUtils.lerp(this.baseFov, zoomFov, this.adsT);
    this.cam.updateProjectionMatrix();
    this.cam.rotation.set(this.pitch, -this.yaw, 0, 'YXZ');
    this.cam.updateMatrixWorld();

    // reload complete
    const now = performance.now() / 1000;
    if (this.reloadUntil && now >= this.reloadUntil) {
      this.reloadUntil = 0;
      const a = this.ammo[this.weapon.id];
      const need = this.weapon.magSize - a.mag;
      const take = a.reserve < 0 ? need : Math.min(need, a.reserve);
      a.mag += take;
      if (a.reserve >= 0) a.reserve -= take;
      this.emitHud();
    }
    if (this.trigger && this.auto) this.tryFire();

    // enemies (lightweight per-frame update; no allocations in the hot path beyond the model)
    for (const e of this.enemies) {
      e.update(dt);
      if (e.justFired && this.mode !== 'training' && !this.net) {
        audio.play('enemyFire');
        const closeness = THREE.MathUtils.clamp(1.2 - e.dist / 20, 0.5, 1.2);
        if (Math.random() < e.p.accuracy * closeness) this.hurt(e.p.damage);
      }
    }
    const removed = this.enemies.filter(e => e.dead);
    if (removed.length) {
      for (const e of removed) { this.scene.remove(e.root); e.dispose(); }
      this.enemies = this.enemies.filter(e => !e.dead);
      if (this.mode === 'training') removed.forEach(e => this.spawn(true, e.yaw, 9 + Math.random() * 12));
    }

    // spawning / waves
    if (this.mode !== 'training' && !this.net) {
      const alive = this.enemies.filter(e => e.state !== EnemyState.DEFEATED).length;
      if (this.intermission > 0) {
        this.intermission -= dt;
        if (this.intermission <= 0) this.nextWave();
      } else if (this.toSpawn > 0) {
        this.spawnT -= dt;
        if (this.spawnT <= 0 && alive < this.maxActive()) {
          this.spawn();
          this.toSpawn--;
          this.spawnT = this.mode === 'versus' ? 0.3 : Math.max(0.6, 2.4 - this.wave * 0.15);
        }
      } else if (alive === 0 && this.enemies.length === 0) {
        if (this.mode === 'versus' && this.wave >= 3) { this.finish(true, 'VICTORY'); return; }
        this.intermission = 3;
        this.events.banner(`WAVE ${this.wave} CLEARED`, 'Reload and get ready');
      }
    }

    // particles
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.vel.y -= 9 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life / 0.4);
      if (p.life <= 0) p.mesh.visible = false;
    }

    this.weaponView.update(dt, false);
    if (this.net) this.netT += dt;
    else this.checkEnd();
    this.hudT += dt;
    if (this.hudT > 0.1) { this.hudT = 0; this.emitHud(); }
  }

  private hurt(dmg: number) {
    this.health = Math.max(0, this.health - dmg);
    audio.play('hurt');
    if (this.settings.haptics) navigator.vibrate?.(60);
    this.events.hurt();
  }

  private checkEnd() {
    const m = this.mission;
    if (this.health <= 0) return this.finish(false, this.mode === 'survival' ? 'K.I.A.' : 'MISSION FAILED');
    if (this.timeLimit && this.elapsed >= this.timeLimit) {
      if (this.mode === 'timeattack') return this.finish(true, "TIME'S UP");
      if (m?.kind === 'survive') return this.finish(true, 'MISSION COMPLETE');
    }
    if (m?.kind === 'eliminate' && this.kills >= m.target) return this.finish(true, 'MISSION COMPLETE');
    if (m?.kind === 'headshots' && this.headshots >= m.target) return this.finish(true, 'MISSION COMPLETE');
    if (this.mode === 'mission' || this.mode === 'survival') {
      const out = WEAPONS.every(w => this.ammo[w.id].mag === 0 && this.ammo[w.id].reserve === 0);
      if (out) return this.finish(false, 'OUT OF AMMO');
    }
  }

  private finish(success: boolean, title: string) {
    if (this.ended) return;
    this.ended = true;
    this.trigger = false;
    this.aiming = false;
    audio.play(success ? 'complete' : 'defeat');
    this.emitHud();
    this.events.end({
      mode: this.mode, missionId: this.missionId, success, title, score: this.score,
      accuracy: this.shots ? Math.round((this.hits / this.shots) * 100) : 0,
      shots: this.shots, hits: this.hits, headshots: this.headshots, kills: this.kills,
      wave: this.wave, duration: Math.round(this.elapsed), team: this.net ? this.team : undefined,
    });
  }

  // ---------- co-op networking ----------
  enableNet(myId: string) { this.net = { myId }; }
  get isDown() { return this.netDown; }

  /** Shots fired since the last sync, to send to the server. */
  takeShots(): ShotPayload | null {
    const p = this.pendingShots;
    if (p.n === 0) return null;
    this.pendingShots = { w: this.weapon.id, n: 0, h: [] };
    if (p.n > 40) p.n = 40;
    p.h = p.h.slice(0, p.n);
    return p;
  }
  /** A sync failed: put the shots back so they're sent next time. */
  requeue(p: ShotPayload) {
    this.pendingShots.n = Math.min(40, this.pendingShots.n + p.n);
    this.pendingShots.h = [...p.h, ...this.pendingShots.h].slice(0, 40);
  }

  applySnapshot(snap: Snapshot) {
    if (!this.net || this.ended) return;
    this.netT = snap.t / 1000;
    this.waveTarget = snap.waveTarget;
    this.team = snap.team;
    if (snap.wave !== this.wave && snap.wave > 0) {
      this.wave = snap.wave;
      audio.play('wave');
      // Resupply between waves.
      for (const w of WEAPONS) {
        const a = this.ammo[w.id];
        if (a.reserve >= 0) a.reserve += Math.round(w.magSize * 2 * DIFFICULTY[this.settings.difficulty].resources);
      }
      this.events.banner(`WAVE ${snap.wave} / ${snap.waveTarget}`, snap.wave > 1 ? 'Squad resupplied' : 'Hold the line together');
    }
    // Enemies: mirror server; unknown ids are created, missing ones removed.
    const byId = new Map(this.enemies.map(e => [e.netId, e]));
    const seen = new Set<number>();
    for (const se of snap.enemies) {
      seen.add(se.id);
      const e = byId.get(se.id);
      if (e) e.setNet(se);
      else if (se.st !== 'DEFEATED') {
        const ne = Enemy.remoteFrom(se.id, se);
        this.enemies.push(ne);
        this.scene.add(ne.root);
      }
    }
    for (const e of this.enemies) if (!seen.has(e.netId) && e.state !== EnemyState.DEFEATED) e.dead = true;
    const me = snap.players.find(p => p.id === this.net!.myId);
    if (me) {
      if (me.hp < this.health) this.hurtFx();
      this.health = me.hp;
      if (me.down && !this.netDown) { this.trigger = false; this.aiming = false; this.events.banner('YOU ARE DOWN', snap.waveTarget ? 'Teammates can still win the wave' : ''); }
      if (!me.down && this.netDown) this.events.banner('REVIVED', 'Back in the fight');
      this.netDown = me.down;
      if (me.kills > this.kills) { audio.play('defeat'); this.events.hit('kill'); }
      this.kills = me.kills;
      this.headshots = me.head;
      this.score = me.score;
    }
    if (snap.ended) {
      this.finish(snap.ended.success, snap.ended.reason);
      return;
    }
    this.emitHud();
  }

  private hurtFx() {
    audio.play('hurt');
    if (this.settings.haptics) navigator.vibrate?.(60);
    this.events.hurt();
  }

  /** Ends a training session on request (training has no fail state). */
  endTraining() { this.finish(true, 'TRAINING COMPLETE'); }

  private objective() {
    const m = this.mission;
    if (this.net) {
      if (this.netT < 0) return `Battle starts in ${Math.ceil(-this.netT)}s`;
      return this.netDown ? 'You are down — revive after the wave' : `Wave ${this.wave}/${this.waveTarget} · Team ${this.team}`;
    }
    if (this.mode === 'versus') return `Round ${this.wave}/3`;
    if (this.mode === 'training') return `Targets hit ${this.kills}`;
    if (this.mode === 'timeattack') return 'Score as much as possible';
    if (!m) return `Survive the waves`;
    if (m.kind === 'eliminate') return `Eliminate ${this.kills}/${m.target}`;
    if (m.kind === 'headshots') return `Headshot kills ${this.headshots}/${m.target}`;
    return `Survive ${Math.max(0, Math.ceil(m.target - this.elapsed))}s`;
  }

  private emitHud() {
    const a = this.ammo[this.weapon.id];
    let left = 0, right = 0;
    const half = THREE.MathUtils.degToRad(this.cam.fov * this.cam.aspect) / 2;
    for (const e of this.enemies) {
      if (e.state === EnemyState.DEFEATED) continue;
      const d = Math.atan2(Math.sin(e.yaw - this.yaw), Math.cos(e.yaw - this.yaw));
      if (d < -half) left++;
      else if (d > half) right++;
    }
    this.events.hud({
      health: this.health, mag: a.mag, magSize: this.weapon.magSize, reserve: a.reserve,
      reloading: this.reloadUntil > 0, score: this.score, wave: this.wave,
      enemies: this.enemies.filter(e => e.state !== EnemyState.DEFEATED).length + this.toSpawn,
      time: this.net ? Math.max(0, this.netT) : this.timeLimit ? Math.max(0, this.timeLimit - this.elapsed) : this.elapsed,
      timeDown: !!this.timeLimit,
      accuracy: this.shots ? Math.round((this.hits / this.shots) * 100) : 0,
      aiming: this.aiming, weaponId: this.weapon.id, auto: this.auto, streak: this.streak,
      objective: this.objective(), threatLeft: left, threatRight: right, fps: this.fps,
    });
  }

  private render() {
    this.renderer.clear();
    this.renderer.render(this.scene, this.cam);
    this.renderer.clearDepth();
    this.renderer.render(this.weaponView.scene, this.weaponView.camera);
  }

  dispose() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    for (const e of this.enemies) e.dispose();
    this.scene.traverse(o => {
      if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose();
    });
    this.particles[0]?.mesh.geometry.dispose();
    this.weaponView.dispose();
    this.renderer.dispose();
  }
}
