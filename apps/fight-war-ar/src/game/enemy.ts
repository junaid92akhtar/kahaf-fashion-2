import * as THREE from 'three';

// Enemy soldier: procedural rigged-style model, head/body hitboxes, and a finite state machine.
export enum EnemyState { IDLE = 'IDLE', PATROL = 'PATROL', ALERT = 'ALERT', ATTACK = 'ATTACK', DAMAGED = 'DAMAGED', DEFEATED = 'DEFEATED' }

export interface EnemyParams {
  hp: number;
  speed: number;
  damage: number;
  attackInterval: number;
  accuracy: number; // 0..1 chance per shot
  attackRange: number;
  stationary: boolean;
}

const hitMat = new THREE.MeshBasicMaterial({ visible: false });
const shared = {
  uniform: new THREE.MeshStandardMaterial({ color: 0x5b5a3f, roughness: 0.9 }),
  vest: new THREE.MeshStandardMaterial({ color: 0x2f3226, roughness: 0.85 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xa57d5c, roughness: 0.8 }),
  helmet: new THREE.MeshStandardMaterial({ color: 0x3e4130, roughness: 0.7, metalness: 0.2 }),
  boot: new THREE.MeshStandardMaterial({ color: 0x1a1a17, roughness: 0.9 }),
  gun: new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.5, metalness: 0.7 }),
  target: new THREE.MeshStandardMaterial({ color: 0xd8cba5, roughness: 0.9 }),
  ring: new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.8 }),
};

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const geos = {
  torso: box(0.46, 0.6, 0.26), vest: box(0.5, 0.42, 0.3), pelvis: box(0.4, 0.2, 0.24),
  upperLeg: box(0.17, 0.44, 0.18), lowerLeg: box(0.15, 0.42, 0.16), boot: box(0.16, 0.1, 0.26),
  arm: box(0.13, 0.36, 0.13), head: new THREE.SphereGeometry(0.13, 12, 10),
  helmet: new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.8),
  gun: box(0.06, 0.08, 0.7), hitHead: box(0.32, 0.32, 0.32), hitBody: box(0.56, 1.5, 0.4),
  board: box(0.6, 1.6, 0.05), ring: new THREE.CylinderGeometry(0.15, 0.15, 0.06, 20),
};

function limb(geo: THREE.BufferGeometry, m: THREE.Material, pivotY: number) {
  const pivot = new THREE.Group();
  pivot.position.y = pivotY;
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.y = -(geo as THREE.BoxGeometry).parameters.height / 2;
  pivot.add(mesh);
  return pivot;
}

let nextId = 1;

export class Enemy {
  id = nextId++;
  root = new THREE.Group();
  body = new THREE.Group();
  state = EnemyState.IDLE;
  hp: number;
  maxHp: number;
  hitboxes: THREE.Mesh[] = [];
  private stateT = 0;
  private attackT: number;
  private animT = Math.random() * 10;
  private legs: THREE.Group[] = [];
  private arms: THREE.Group[] = [];
  private patrolDir = Math.random() < 0.5 ? -1 : 1;
  private prevState = EnemyState.IDLE;
  dead = false; // fully removed
  justFired = false;
  flash: THREE.Mesh;
  // Networked (co-op) enemies mirror the server's authoritative state.
  remote = false;
  netId = 0;
  private netYaw = 0;
  private netDist = 0;
  private netFired = 0;

  constructor(public p: EnemyParams, public yaw: number, public dist: number) {
    this.hp = p.hp;
    this.maxHp = p.hp;
    this.attackT = p.attackInterval * (0.6 + Math.random() * 0.6);
    this.root.add(this.body);
    if (p.stationary) this.buildTarget(); else this.buildSoldier();
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffc061, transparent: true, opacity: 0 }));
    this.flash.position.set(0.18, 1.25, 0.6);
    this.body.add(this.flash);
    this.place();
  }

  private buildTarget() {
    const b = new THREE.Mesh(geos.board, shared.target);
    b.position.y = 0.8;
    const r1 = new THREE.Mesh(geos.ring, shared.ring);
    r1.rotation.x = Math.PI / 2;
    r1.position.set(0, 1.45, 0.03);
    const r2 = r1.clone();
    r2.scale.set(1.5, 1, 1.5);
    r2.position.set(0, 0.9, 0.03);
    this.body.add(b, r1, r2);
    this.addHitboxes(1.45, 0.9);
  }

  private buildSoldier() {
    const s = shared;
    const pelvis = new THREE.Mesh(geos.pelvis, s.uniform); pelvis.position.y = 0.95;
    const torso = new THREE.Mesh(geos.torso, s.uniform); torso.position.y = 1.35;
    const vest = new THREE.Mesh(geos.vest, s.vest); vest.position.y = 1.4;
    const head = new THREE.Mesh(geos.head, s.skin); head.position.y = 1.8;
    const helmet = new THREE.Mesh(geos.helmet, s.helmet); helmet.position.y = 1.83;
    this.body.add(pelvis, torso, vest, head, helmet);
    for (const side of [-1, 1]) {
      const up = limb(geos.upperLeg, s.uniform, 0.92);
      up.position.x = side * 0.11;
      const low = limb(geos.lowerLeg, s.uniform, -0.44);
      const boot = new THREE.Mesh(geos.boot, s.boot); boot.position.set(0, -0.46, 0.04);
      low.add(boot);
      up.add(low);
      this.legs.push(up);
      const arm = limb(geos.arm, s.uniform, 1.6);
      arm.position.x = side * 0.3;
      arm.rotation.x = -1.1;
      this.arms.push(arm);
      this.body.add(up, arm);
    }
    const gun = new THREE.Mesh(geos.gun, s.gun);
    gun.position.set(0.12, 1.28, 0.3);
    this.body.add(gun);
    this.addHitboxes(1.82, 1.15);
  }

  private addHitboxes(headY: number, bodyY: number) {
    const h = new THREE.Mesh(geos.hitHead, hitMat);
    h.position.y = headY;
    h.userData = { enemy: this, zone: 'head' };
    const b = new THREE.Mesh(geos.hitBody, hitMat);
    b.position.y = bodyY;
    b.userData = { enemy: this, zone: 'body' };
    this.body.add(h, b);
    this.hitboxes.push(h, b);
  }

  private place() {
    this.root.position.set(Math.sin(this.yaw) * this.dist, -1.6, -Math.cos(this.yaw) * this.dist);
    this.root.rotation.y = -this.yaw; // face the player at origin
  }

  private go(s: EnemyState) {
    if (this.state === EnemyState.DEFEATED) return;
    if (s === EnemyState.DAMAGED) this.prevState = this.state === EnemyState.DAMAGED ? this.prevState : this.state;
    this.state = s;
    this.stateT = 0;
  }

  /** Returns true when this hit defeated the enemy. */
  damage(amount: number) {
    if (this.state === EnemyState.DEFEATED) return false;
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp = 0;
      this.state = EnemyState.DEFEATED;
      this.stateT = 0;
      this.hitboxes.forEach(h => (h.userData.enemy = null));
      return true;
    }
    if (!this.p.stationary) this.go(EnemyState.DAMAGED);
    return false;
  }

  /** Apply an authoritative server snapshot. */
  setNet(s: { yaw: number; dist: number; st: string; hp: number; maxHp: number; fired: number }) {
    if (this.state === EnemyState.DEFEATED) return;
    this.netYaw = s.yaw;
    this.netDist = s.dist;
    this.maxHp = s.maxHp;
    this.hp = s.hp;
    if (s.st === EnemyState.DEFEATED) {
      this.state = EnemyState.DEFEATED;
      this.stateT = 0;
      this.hitboxes.forEach(h => (h.userData.enemy = null));
    } else if (s.st !== this.state) {
      this.state = s.st as EnemyState;
      this.stateT = 0;
    }
    if (s.fired > this.netFired) {
      if (this.netFired > 0 || s.fired === 1) (this.flash.material as THREE.MeshBasicMaterial).opacity = 1;
      this.netFired = s.fired;
    }
  }

  static remoteFrom(id: number, s: { yaw: number; dist: number; st: string; hp: number; maxHp: number; fired: number }) {
    const e: Enemy = new Enemy({ hp: s.maxHp, speed: 0, damage: 0, attackInterval: 99, accuracy: 0, attackRange: 6, stationary: false }, s.yaw, s.dist);
    e.remote = true;
    e.netId = id;
    e.netFired = s.fired;
    e.setNet(s);
    e.place();
    return e;
  }

  private updateRemote(dt: number) {
    const k = Math.min(1, dt * 6);
    this.yaw += (this.netYaw - this.yaw) * k;
    this.dist += (this.netDist - this.dist) * k;
    const fm = this.flash.material as THREE.MeshBasicMaterial;
    fm.opacity = Math.max(0, fm.opacity - dt * 12);
    if (this.state === EnemyState.DEFEATED) {
      this.body.rotation.x = Math.max(-Math.PI / 2, -this.stateT * 4);
      this.body.position.y = -Math.min(0.15, this.stateT * 0.3);
      if (this.stateT > 1.6) this.dead = true;
    }
    const gait = this.state === EnemyState.PATROL ? 1 : this.state === EnemyState.ALERT ? 2 : 0;
    this.animate(gait);
    this.place();
  }

  update(dt: number) {
    if (this.remote) { this.stateT += dt; this.animT += dt; this.justFired = false; this.updateRemote(dt); return; }
    this.stateT += dt;
    this.animT += dt;
    this.justFired = false;
    const fm = this.flash.material as THREE.MeshBasicMaterial;
    fm.opacity = Math.max(0, fm.opacity - dt * 12);
    let gait = 0;
    switch (this.state) {
      case EnemyState.IDLE:
        if (!this.p.stationary && this.stateT > 0.8) this.go(EnemyState.PATROL);
        break;
      case EnemyState.PATROL:
        gait = 1;
        this.yaw += this.patrolDir * dt * this.p.speed * 0.25 / this.dist;
        this.dist -= dt * this.p.speed * 0.3;
        if (Math.abs(this.yaw) > 0.9) this.patrolDir = -Math.sign(this.yaw);
        if (this.stateT > 1.6 + (this.id % 3) * 0.4) this.go(EnemyState.ALERT);
        break;
      case EnemyState.ALERT:
        gait = 2;
        this.dist -= dt * this.p.speed;
        if (this.dist <= this.p.attackRange) { this.dist = this.p.attackRange; this.go(EnemyState.ATTACK); }
        break;
      case EnemyState.ATTACK:
        this.attackT -= dt;
        if (this.attackT <= 0) {
          this.attackT = this.p.attackInterval * (0.85 + Math.random() * 0.3);
          this.justFired = true;
          fm.opacity = 1;
        }
        break;
      case EnemyState.DAMAGED:
        if (this.stateT > 0.35) this.go(this.prevState === EnemyState.ATTACK || this.prevState === EnemyState.ALERT ? this.prevState : EnemyState.ALERT);
        break;
      case EnemyState.DEFEATED:
        this.body.rotation.x = Math.max(-Math.PI / 2, -this.stateT * 4);
        this.body.position.y = -Math.min(0.15, this.stateT * 0.3);
        if (this.stateT > 1.6) this.dead = true;
        break;
    }
    this.dist = Math.max(this.p.attackRange, this.dist);
    this.animate(gait);
    this.place();
  }

  private animate(gait: number) {
    if (this.p.stationary) return;
    const speed = gait === 2 ? 9 : 5;
    const amp = gait === 0 ? 0 : gait === 2 ? 0.7 : 0.4;
    const s = Math.sin(this.animT * speed);
    if (this.legs.length) {
      this.legs[0].rotation.x = s * amp;
      this.legs[1].rotation.x = -s * amp;
      (this.legs[0].children[1] as THREE.Group).rotation.x = Math.max(0, -s) * amp;
      (this.legs[1].children[1] as THREE.Group).rotation.x = Math.max(0, s) * amp;
    }
    const breathe = Math.sin(this.animT * 2) * 0.03;
    if (this.state !== EnemyState.DEFEATED) {
      this.body.rotation.x = this.state === EnemyState.DAMAGED ? -0.35 * Math.sin(Math.min(1, this.stateT / 0.35) * Math.PI) : gait === 2 ? 0.12 : 0;
      this.body.position.y = Math.abs(s) * 0.04 * (gait ? 1 : 0) + breathe;
    }
    const aimUp = this.state === EnemyState.ATTACK ? -1.45 : -1.1;
    this.arms.forEach(a => (a.rotation.x += (aimUp - a.rotation.x) * 0.2));
  }

  dispose() {
    (this.flash.material as THREE.Material).dispose();
    this.flash.geometry.dispose();
  }
}
