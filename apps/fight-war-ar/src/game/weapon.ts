import * as THREE from 'three';
import type { WeaponDef } from './config';

// Procedural first-person rifle rendered in its own scene/camera so it stays locked to the view.
function mat(color: number, rough = 0.55, metal = 0.6) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

function buildRifle(def: WeaponDef) {
  const g = new THREE.Group();
  const body = mat(def.color, 0.5, 0.7);
  const dark = mat(0x151617, 0.4, 0.8);
  const polymer = mat(0x23251f, 0.8, 0.1);
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  const cyl = (r: number, len: number, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 14), m);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  const long = def.id === 'dmr' ? 1.25 : def.id === 'smg' ? 0.75 : 1;
  box(0.075, 0.09, 0.42, body, 0, 0, 0); // receiver
  box(0.07, 0.03, 0.44, dark, 0, 0.06, -0.01); // top rail
  for (let i = 0; i < 8; i++) box(0.074, 0.012, 0.018, dark, 0, 0.08, -0.2 + i * 0.05);
  box(0.085, 0.085, 0.3 * long, polymer, 0, -0.005, -0.34 * long); // handguard
  cyl(0.013, 0.32 * long, dark, 0, 0.005, -0.62 * long); // barrel
  cyl(0.022, 0.07, dark, 0, 0.005, -0.8 * long); // muzzle brake
  box(0.05, def.id === 'dmr' ? 0.1 : 0.18, 0.07, dark, 0, -0.12, -0.03).rotation.x = 0.18; // magazine
  box(0.045, 0.13, 0.06, polymer, 0, -0.1, 0.14).rotation.x = -0.35; // grip
  box(0.06, 0.08, 0.26, polymer, 0, -0.02, 0.33); // stock
  box(0.065, 0.12, 0.04, polymer, 0, -0.03, 0.47);
  // optic
  cyl(0.024, 0.14, dark, 0, 0.115, -0.02);
  box(0.03, 0.03, 0.05, dark, 0, 0.085, -0.02);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), new THREE.MeshBasicMaterial({ color: 0x5a1010 }));
  lens.position.set(0, 0.115, 0.051);
  g.add(lens);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.003, 8), new THREE.MeshBasicMaterial({ color: 0xff3030 }));
  dot.position.set(0, 0.115, 0.052);
  g.add(dot);
  // gloved hands
  const glove = mat(0x3a3527, 0.9, 0.05);
  const hand1 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), glove);
  hand1.scale.set(1, 0.8, 1.4);
  hand1.position.set(0.01, -0.07, 0.15);
  g.add(hand1);
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.4, 10), mat(0x4b4a36, 0.9, 0));
  arm1.rotation.x = Math.PI / 2.4;
  arm1.position.set(0.06, -0.15, 0.32);
  g.add(arm1);
  const hand2 = hand1.clone();
  hand2.position.set(-0.02, -0.06, -0.33 * long);
  g.add(hand2);
  const arm2 = arm1.clone();
  arm2.rotation.set(Math.PI / 2.6, 0, -0.5);
  arm2.position.set(-0.12, -0.17, -0.18 * long);
  g.add(arm2);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.005, -0.85 * long);
  g.add(muzzle);
  return { group: g, muzzle, mag: g.children[8] as THREE.Mesh };
}

export class WeaponView {
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  private rig = new THREE.Group();
  private model: THREE.Group | null = null;
  private muzzle: THREE.Object3D | null = null;
  private flash: THREE.Mesh;
  private flashLight: THREE.PointLight;
  private recoil = 0;
  private flashT = 0;
  private t = 0;
  private reloadT = -1;
  private reloadDur = 1;
  private switchT = -1;
  private pendingDef: WeaponDef | null = null;
  ads = 0; // 0..1
  swayX = 0;
  swayY = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.01, 10);
    this.scene.add(new THREE.HemisphereLight(0xdfe7ff, 0x2a2418, 1.4));
    const key = new THREE.DirectionalLight(0xfff1d6, 2.2);
    key.position.set(1, 2, 1);
    this.scene.add(key);
    this.scene.add(this.rig);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), flashMat);
    this.flashLight = new THREE.PointLight(0xffb24a, 0, 2);
    this.scene.add(this.flash, this.flashLight);
  }

  setWeapon(def: WeaponDef, animate: boolean) {
    if (animate && this.model) {
      this.switchT = 0;
      this.pendingDef = def;
      return;
    }
    this.mount(def);
  }

  private mount(def: WeaponDef) {
    if (this.model) {
      this.rig.remove(this.model);
      this.model.traverse(o => {
        if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
      });
    }
    const { group, muzzle } = buildRifle(def);
    this.model = group;
    this.muzzle = muzzle;
    this.rig.add(group);
  }

  fire(strength: number) {
    this.recoil = Math.min(1.5, this.recoil + 0.6 * strength);
    this.flashT = 0.06;
    this.flash.rotation.z = Math.random() * Math.PI;
  }
  reload(dur: number) { this.reloadT = 0; this.reloadDur = dur; }
  get busy() { return this.reloadT >= 0 || this.switchT >= 0; }

  resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(dt: number, moving: boolean) {
    this.t += dt;
    this.recoil = Math.max(0, this.recoil - dt * 6);
    this.swayX *= Math.pow(0.02, dt);
    this.swayY *= Math.pow(0.02, dt);
    // Keep the rifle in the lower-right regardless of aspect: anchor by horizontal half-width at depth.
    const aspect = this.camera.aspect;
    const halfH = Math.tan(THREE.MathUtils.degToRad(30)) * 0.6;
    const halfW = halfH * aspect;
    const hipX = Math.min(0.2, halfW * 0.42);
    const hip = new THREE.Vector3(hipX, -0.2, -0.45);
    const adsPos = new THREE.Vector3(0, -0.115, -0.3);
    const pos = hip.lerp(adsPos, this.ads);
    const idleAmp = (1 - this.ads * 0.85) * (moving ? 2 : 1);
    pos.x += Math.sin(this.t * 1.1) * 0.004 * idleAmp + this.swayX * 0.02;
    pos.y += Math.sin(this.t * 2.2) * 0.003 * idleAmp + this.swayY * 0.02;
    pos.z += this.recoil * 0.05;
    let rotX = this.recoil * 0.12;
    let rotZ = 0;
    let rotY = (1 - this.ads) * 0.06;
    if (this.reloadT >= 0) {
      this.reloadT += dt;
      const p = Math.min(1, this.reloadT / this.reloadDur);
      const dip = Math.sin(p * Math.PI);
      pos.y -= dip * 0.12;
      rotX -= dip * 0.5;
      rotZ += dip * 0.6;
      if (p >= 1) this.reloadT = -1;
    }
    if (this.switchT >= 0) {
      this.switchT += dt;
      const p = Math.min(1, this.switchT / 0.5);
      if (p >= 0.5 && this.pendingDef) { this.mount(this.pendingDef); this.pendingDef = null; }
      pos.y -= Math.sin(p * Math.PI) * 0.35;
      if (p >= 1) this.switchT = -1;
    }
    this.rig.position.copy(pos);
    this.rig.rotation.set(rotX, rotY, rotZ);
    // Muzzle flash
    this.flashT -= dt;
    const fm = this.flash.material as THREE.MeshBasicMaterial;
    if (this.muzzle) {
      this.muzzle.getWorldPosition(this.flash.position);
      this.flashLight.position.copy(this.flash.position);
    }
    const on = this.flashT > 0;
    fm.opacity = on ? 1 : 0;
    this.flash.scale.setScalar(on ? 0.8 + Math.random() * 0.6 : 1);
    this.flashLight.intensity = on ? 3 : 0;
  }

  dispose() {
    this.scene.traverse(o => {
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    });
  }
}
