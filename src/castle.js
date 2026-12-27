// ==========================================
// THE STAR CASTLE (fourth world): a castle on a floating cloud island in eternal golden dusk.
// Once Morvanta is beaten, a star portal opens in the middle of the enchanted forest.
// In the throne yard waits UMBRA, the star eater, behind a shadow shield. Four seals surround
// her - one per sister: the seal lights up when its sister casts a spell next to it (alone you
// switch sisters with 1-4). When all four shine at the same time, the shield breaks for a while.
// Attacks: Sternenregen (marked circles), Schattenkugeln (homing orbs - shoot them down) and the
// Finsterring (a dark ring wave - jump over it). Host-authoritative in co-op, like Morvanta.
// ==========================================
import * as THREE from 'three';
import { sfx } from './game/shared.js';
import { simplex2, smoothstep } from './landscape.js';
import { CASTLE_PORTAL, forestHeight } from './forest.js';
import { createShieldMaterial } from './magicfx.js';
import { createSoftSpriteTexture } from './water.js';
import { bakeStaticGroup } from './bake.js';

export const CASTLE = { x: -600, z: 0, r: 52, y: 30 };
const STORAGE_KEY = 'gs-castle-v1';
const ARENA_R = 20;
const SEAL_R = 14;
const SEAL_TIME = 20;
const STUN_TIME = 12;
const MAX_HP = 600;
const ZONE_R = 3;
const ZONE_FUSE = 1.5;
const ZONE_LIFE = 2.0;
const ZONE_DMG = 15;
const ORB_DMG = 12;
const ORB_SPEED = 3.6;
const ORB_LIFE = 11;
const RING_SPEED = 9;
const RING_DMG = 14;
const SEAL_COLORS = [[0.8, 1.5, 2.6], [2.6, 2.2, 0.6], [2.8, 1.2, 0.3], [1.8, 0.8, 2.8]];
const SEAL_ICONS = ['🌙', '⭐', '☀️', '🪐'];
const SEAL_NAMES = ['Mondsiegel (Luna)', 'Sternensiegel (Stella)', 'Sonnensiegel (Sol)', 'Planetensiegel (Planeta)'];
const r2 = (v) => Math.round(v * 100) / 100;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function inCastleArea(x) {
  return x < -300;
}

export function castleHeight(x, z) {
  const lx = x - CASTLE.x;
  const lz = z - CASTLE.z;
  const r = Math.hypot(lx, lz);
  let h = CASTLE.y;
  // gentle meadow outside the castle walls, flat inside
  h += smoothstep(30, 40, r) * simplex2(lx * 0.06, lz * 0.06) * 0.6;
  // the island ends in a cliff of clouds
  h -= smoothstep(CASTLE.r - 1, CASTLE.r + 6, r) * 30;
  return h;
}

function emojiTex(text, size = 64, font = 48) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.font = `${font}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, size / 2, size / 2 + 3);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function labelTex(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(90, 50, 20, 0.92)';
  ctx.beginPath();
  ctx.roundRect(4, 6, 248, 52, 14);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.font = '800 28px "Segoe UI", "Segoe UI Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function mosaicTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.translate(256, 256);
  const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, 256);
  grad.addColorStop(0, '#fff2c4');
  grad.addColorStop(0.6, '#f2c6ff');
  grad.addColorStop(1, '#b48cff');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 256, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 6;
  [240, 190, 120].forEach(r => { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); });
  ctx.fillStyle = 'rgba(255, 215, 110, 0.9)';
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? 110 : 45;
    const a = -Math.PI / 2 + (i * Math.PI) / 8;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class StarCastle {
  constructor(game) {
    this.game = game;
    this.state = this.load();
    this.inCastle = false;
    this.arrival = { x: CASTLE.x, z: CASTLE.z + 44 };
    this.d = {
      st: 'sleep', hp: MAX_HP, maxHp: MAX_HP, alive: !this.state.defeated, awake: false, timer: 0,
      seals: [0, 0, 0, 0], zones: [], orbs: [], zid: 0, ringR: -1, attackIdx: 0
    };
    this.pos = new THREE.Vector3(CASTLE.x, CASTLE.y + 4.5, CASTLE.z);
    this.hitPoint = new THREE.Vector3();
    this.zoneHits = new Set();
    this.orbHits = new Set();
    this.ringHit = false;
    this.msg = null;
    this.root = new THREE.Group();
    this.buildIsland();
    this.buildCastle();
    this.buildArena();
    this.buildBoss();
    this.buildPortals();
    this.buildBanner();
    game.scene.add(this.root);
    this.overlay = document.getElementById('travel-overlay');
    if (this.state.defeated) this.showFreed();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { defeated: !!JSON.parse(raw).defeated };
    } catch (e) { /* storage unavailable */ }
    return { defeated: false };
  }

  save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); } catch (e) { /* ignore */ }
  }

  get unlocked() {
    const q = this.game.quests;
    const morvantaBeaten = !!(this.game.morvanta && !this.game.morvanta.d.alive);
    return morvantaBeaten || !!(q && q.state.done.morvanta) || this.forceUnlock === true;
  }

  get puppet() { return this.game.coop.puppetBoss; }
  get myId() { return this.game.coop.active ? this.game.coop.net.id : 0; }
  get hittable() { return this.d.alive && this.d.awake && this.d.st === 'stunned'; }
  get wantsBossMusic() { return this.inCastle && this.d.alive && this.d.awake; }

  groundAt(x, z) {
    return castleHeight(x, z);
  }

  // ---------- The island ----------
  buildIsland() {
    const size = 140;
    const geo = new THREE.PlaneGeometry(size, size, 90, 90);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const grass = new THREE.Color(0x9fd86a);
    const gold = new THREE.Color(0xffe39a);
    const stone = new THREE.Color(0xe8dcff);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + CASTLE.x;
      const z = pos.getZ(i) + CASTLE.z;
      pos.setY(i, castleHeight(x, z));
      const r = Math.hypot(x - CASTLE.x, z - CASTLE.z);
      tmp.copy(grass).lerp(gold, smoothstep(-0.3, 0.7, simplex2(x * 0.05, z * 0.05)) * 0.5);
      if (r < 33) tmp.copy(stone);
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    ground.position.set(CASTLE.x, 0, CASTLE.z);
    ground.receiveShadow = true;
    this.root.add(ground);
    // the rocky underside of the floating island
    const under = new THREE.Mesh(new THREE.ConeGeometry(CASTLE.r + 2, 60, 18, 3), new THREE.MeshLambertMaterial({ color: 0x9c8cc8, flatShading: true }));
    under.rotation.x = Math.PI;
    under.position.set(CASTLE.x, CASTLE.y - 34, CASTLE.z);
    this.root.add(under);
    // soft clouds around the island
    const cloudTex = createSoftSpriteTexture();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const r = CASTLE.r + 6 + (i % 3) * 7;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0xffe6f4, transparent: true, opacity: 0.9, depthWrite: false }));
      s.scale.set(24 + (i % 4) * 6, 10 + (i % 3) * 3, 1);
      s.position.set(CASTLE.x + Math.cos(a) * r, CASTLE.y - 6 - (i % 4) * 3, CASTLE.z + Math.sin(a) * r);
      this.root.add(s);
    }
  }

  // ---------- Walls, towers, keep, rainbow path ----------
  buildCastle() {
    const g = this.game;
    const statics = new THREE.Group();
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xf6efff, flatShading: true });
    const trim = new THREE.MeshLambertMaterial({ color: 0xffd36e, flatShading: true });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x9b6bff, flatShading: true });
    const roofPink = new THREE.MeshLambertMaterial({ color: 0xff8fc8, flatShading: true });
    const add = (geo, mat, x, y, z, ry = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(CASTLE.x + x, y, CASTLE.z + z);
      m.rotation.y = ry;
      statics.add(m);
      return m;
    };
    // the outer wall: taller, grander ring with golden battlements and a gate in the south
    const WALL_R = 34;
    const segs = 28;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      if (Math.abs(wrap(a - Math.PI / 2)) < 0.17) continue; // gate
      const x = Math.cos(a) * WALL_R;
      const z = Math.sin(a) * WALL_R;
      const len = (2 * Math.PI * WALL_R) / segs + 0.25;
      add(new THREE.BoxGeometry(len, 6.4, 1.6), wallMat, x, CASTLE.y + 3.2, z, -a + Math.PI / 2);
      add(new THREE.BoxGeometry(len + 0.1, 0.35, 1.85), trim, x, CASTLE.y + 6.4, z, -a + Math.PI / 2);
      for (let k = -1; k <= 1; k += 2) add(new THREE.BoxGeometry(0.95, 1.0, 1.7), trim, x + Math.cos(a + Math.PI / 2) * k * len * 0.25, CASTLE.y + 7.0, z + Math.sin(a + Math.PI / 2) * k * len * 0.25, -a + Math.PI / 2);
      g.colliders.push({ type: 'cylinder', x: CASTLE.x + x, z: CASTLE.z + z, radius: len / 2 + 0.2, minY: CASTLE.y - 2, maxY: CASTLE.y + 7 });
    }
    // Soaring ornate towers along the outer wall with golden rings & star finials
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = Math.cos(a) * WALL_R;
      const z = Math.sin(a) * WALL_R;
      add(new THREE.CylinderGeometry(2.6, 3.0, 14, 14), wallMat, x, CASTLE.y + 7, z);
      add(new THREE.CylinderGeometry(3.15, 3.15, 0.7, 14), trim, x, CASTLE.y + 14.2, z);
      add(new THREE.ConeGeometry(3.4, 6.8, 14), i % 2 ? roofPink : roofMat, x, CASTLE.y + 17.8, z);
      add(new THREE.OctahedronGeometry(0.65, 0), trim, x, CASTLE.y + 21.6, z);
      g.colliders.push({ type: 'cylinder', x: CASTLE.x + x, z: CASTLE.z + z, radius: 3.0, minY: CASTLE.y - 2, maxY: CASTLE.y + 15 });
    }
    // Majestic twin gate towers + royal star arch
    [-1, 1].forEach(s => {
      add(new THREE.CylinderGeometry(2.4, 2.8, 16, 14), wallMat, s * 5.6, CASTLE.y + 8, WALL_R);
      add(new THREE.CylinderGeometry(3.0, 3.0, 0.65, 14), trim, s * 5.6, CASTLE.y + 16.1, WALL_R);
      add(new THREE.ConeGeometry(3.1, 6.5, 14), roofMat, s * 5.6, CASTLE.y + 19.6, WALL_R);
      add(new THREE.OctahedronGeometry(0.6, 0), trim, s * 5.6, CASTLE.y + 23.2, WALL_R);
      g.colliders.push({ type: 'cylinder', x: CASTLE.x + s * 5.6, z: CASTLE.z + WALL_R, radius: 2.8, minY: CASTLE.y - 2, maxY: CASTLE.y + 16 });
    });
    add(new THREE.BoxGeometry(13.2, 2.0, 2.2), trim, 0, CASTLE.y + 10.5, WALL_R);
    add(new THREE.OctahedronGeometry(1.1, 0), trim, 0, CASTLE.y + 13.0, WALL_R);

    // Grand Enlarged Royal Keep behind the throne yard with 5 soaring fairy-tale spires!
    add(new THREE.BoxGeometry(28, 19, 11), wallMat, 0, CASTLE.y + 9.5, -27);
    add(new THREE.BoxGeometry(29.2, 1.2, 12), trim, 0, CASTLE.y + 19.3, -27);
    add(new THREE.BoxGeometry(10, 0.7, 3.5), trim, 0, CASTLE.y + 10.2, -21.2); // royal balcony
    [[-13, 22, 7.5], [-6.5, 25, 8.5], [0, 30, 10.5], [6.5, 25, 8.5], [13, 22, 7.5]].forEach(([x, th, sh], i) => {
      const rad = i === 2 ? 4.0 : (i === 1 || i === 3 ? 3.0 : 2.5);
      add(new THREE.CylinderGeometry(rad * 0.9, rad, th, 14), wallMat, x, CASTLE.y + th / 2, -29);
      add(new THREE.CylinderGeometry(rad * 1.12, rad * 1.12, 0.7, 14), trim, x, CASTLE.y + th + 0.2, -29);
      add(new THREE.ConeGeometry(rad * 1.25, sh, 14), i % 2 === 0 ? roofMat : roofPink, x, CASTLE.y + th + sh / 2 + 0.4, -29);
      add(new THREE.OctahedronGeometry(i === 2 ? 1.25 : 0.7, 0), trim, x, CASTLE.y + th + sh + 1.1, -29);
    });
    add(new THREE.BoxGeometry(5.2, 7.5, 0.5), new THREE.MeshLambertMaterial({ color: 0x7b4c2a }), 0, CASTLE.y + 3.75, -21.4);
    g.colliders.push({ type: 'box', minX: CASTLE.x - 14.5, maxX: CASTLE.x + 14.5, minZ: CASTLE.z - 33, maxZ: CASTLE.z - 21.4, minY: CASTLE.y - 2, maxY: CASTLE.y + 19 });
    // Two rows of tall glowing golden-framed crystal windows on the keep
    const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 0.9) });
    winMat.userData.noNightGlow = true;
    [7.5, 14.2].forEach(wy => {
      for (let k = 0; k < 7; k++) {
        const wx = -10.5 + k * 3.5;
        add(new THREE.BoxGeometry(1.7, 2.6, 0.16), trim, wx, CASTLE.y + wy, -21.42);
        add(new THREE.PlaneGeometry(1.35, 2.2), winMat, wx, CASTLE.y + wy, -21.32);
      }
    });

    // Lush Blooming Rose Gardens & Climbing Rose Vines blanketing the castle exterior!
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x2d6a4f, flatShading: true });
    const vineMat = new THREE.MeshLambertMaterial({ color: 0x40916c, flatShading: true });
    const roseMats = [0xe63946, 0xff4d94, 0xff85c0, 0xfff0f7, 0xffd166].map(c => new THREE.MeshLambertMaterial({
      color: c,
      emissive: c,
      emissiveIntensity: 0.25,
      flatShading: true
    }));
    const addRoseBush = (bx, by, bz, sc = 1) => {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85 * sc, 0), leafMat);
      bush.position.set(CASTLE.x + bx, by + 0.55 * sc, CASTLE.z + bz);
      bush.scale.set(1.2, 0.85, 1.2);
      statics.add(bush);
      for (let r = 0; r < 5; r++) {
        const ra = (r / 5) * Math.PI * 2 + bx;
        const rose = new THREE.Mesh(new THREE.SphereGeometry(0.22 * sc, 7, 6), roseMats[Math.abs(Math.round(bx + bz + r)) % roseMats.length]);
        rose.position.set(
          CASTLE.x + bx + Math.cos(ra) * 0.62 * sc,
          by + (0.68 + (r % 2) * 0.26) * sc,
          CASTLE.z + bz + Math.sin(ra) * 0.62 * sc
        );
        statics.add(rose);
      }
    };
    // 44 dense rose bushes encircling the entire outer castle wall & entrance
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      if (Math.abs(wrap(a - Math.PI / 2)) < 0.19) continue;
      const rad = WALL_R + 2.4 + (i % 2) * 1.4;
      const rx = Math.cos(a) * rad;
      const rz = Math.sin(a) * rad;
      addRoseBush(rx, castleHeight(CASTLE.x + rx, CASTLE.z + rz), rz, 1.0 + (i % 3) * 0.25);
    }
    // 16 lush rose bushes flanking the grand arrival Starlight Path!
    for (let i = 0; i < 8; i++) {
      const pz = 20 + i * 2.8;
      [-5.6, 5.6].forEach(px => {
        addRoseBush(px, castleHeight(CASTLE.x + px, CASTLE.z + pz), pz, 0.95 + (i % 2) * 0.2);
      });
    }
    // Climbing rose vines scaling the outer castle walls & gate towers!
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      if (Math.abs(wrap(a - Math.PI / 2)) < 0.16) continue;
      const vx = Math.cos(a) * (WALL_R + 0.9);
      const vz = Math.sin(a) * (WALL_R + 0.9);
      for (let h = 1; h <= 5; h++) {
        const seg = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), vineMat);
        seg.position.set(CASTLE.x + vx + Math.sin(h + i) * 0.25, CASTLE.y + h * 1.15, CASTLE.z + vz + Math.cos(h + i) * 0.25);
        statics.add(seg);
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), roseMats[(i + h) % roseMats.length]);
        fl.position.set(CASTLE.x + vx + Math.sin(h + i) * 0.35, CASTLE.y + h * 1.15 + 0.18, CASTLE.z + vz + Math.cos(h + i) * 0.35);
        statics.add(fl);
      }
    }
    // rainbow path from the arrival to the gate
    const bands = [0xff8fa3, 0xffc46b, 0xfff07a, 0x8fe6a0, 0x8fc8ff, 0xc29bff];
    bands.forEach((c, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 14), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.25 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(CASTLE.x - 2.25 + i * 0.9, CASTLE.y + 0.05, CASTLE.z + 41);
      statics.add(m);
    });
    // rainbow arch over the gate
    bands.forEach((c, i) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(7.5 - i * 0.35, 0.17, 6, 40, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.3) }));
      arch.material.userData.noNightGlow = true;
      arch.position.set(CASTLE.x, CASTLE.y + 9, CASTLE.z + 38);
      statics.add(arch);
    });
    this.root.add(bakeStaticGroup(statics));
    // waving banners and floating star lanterns
    this.banners = [];
    const bannerMat = new THREE.MeshLambertMaterial({ color: 0xff8fc8, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6, 4, 1), bannerMat);
      b.position.set(CASTLE.x + Math.cos(a) * (WALL_R - 2.6), CASTLE.y + 7.5, CASTLE.z + Math.sin(a) * (WALL_R - 2.6));
      b.rotation.y = -a - Math.PI / 2;
      this.root.add(b);
      this.banners.push(b);
    }
    this.lanterns = [];
    const lanternTex = emojiTex('⭐');
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 24 + (i % 2) * 5;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: lanternTex, transparent: true, depthWrite: false }));
      s.material.userData.noNightGlow = true;
      s.scale.setScalar(1.1);
      s.userData = { a, r, h: 7 + (i % 3) * 2 };
      this.root.add(s);
      this.lanterns.push(s);
    }
    this.light = new THREE.PointLight(0xffc27a, 2.2, 70, 1.5);
    this.light.position.set(CASTLE.x, CASTLE.y + 18, CASTLE.z);
    this.root.add(this.light);
  }

  // ---------- Throne yard: mosaic floor and the four seals ----------
  buildArena() {
    // Long grand paved Starlight Path leading from the arrival portal right into the Throne Yard!
    const pathSlabA = new THREE.MeshLambertMaterial({ color: 0xf4ebff, flatShading: true });
    const pathSlabB = new THREE.MeshLambertMaterial({ color: 0xe2d0ff, flatShading: true });
    const pathGold = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x7a5600, emissiveIntensity: 0.35, flatShading: true });
    const pathFlower = new THREE.MeshLambertMaterial({ color: 0xff85c0, emissive: 0x8a1c58, emissiveIntensity: 0.25 });
    const pathStartZ = CASTLE.z + 39;
    const pathEndZ = CASTLE.z + 18;
    for (let z = pathStartZ; z >= pathEndZ; z -= 2.1) {
      const py = castleHeight(CASTLE.x, z);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 1.85), Math.round(z) % 2 === 0 ? pathSlabA : pathSlabB);
      slab.position.set(CASTLE.x, py + 0.06, z);
      slab.receiveShadow = true;
      this.root.add(slab);
      // Golden border curb stones along both sides of the path
      [-3.05, 3.05].forEach(ox => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 1.9), pathGold);
        curb.position.set(CASTLE.x + ox, py + 0.1, z);
        this.root.add(curb);
      });
    }
    // Ornate star pillars, lanterns & glowing flowerbeds lining both sides of the grand path
    for (let z = pathStartZ - 1.5; z >= pathEndZ + 1; z -= 5.2) {
      const py = castleHeight(CASTLE.x, z);
      [-4.2, 4.2].forEach(ox => {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 3.4, 8), pathSlabA);
        pil.position.set(CASTLE.x + ox, py + 1.7, z);
        this.root.add(pil);
        const cap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 6, 12), pathGold);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(CASTLE.x + ox, py + 3.45, z);
        this.root.add(cap);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial({ color: 0xffe999 }));
        orb.position.set(CASTLE.x + ox, py + 3.9, z);
        this.root.add(orb);
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), pathFlower);
        bush.position.set(CASTLE.x + ox * 1.25, py + 0.45, z + 1.4);
        this.root.add(bush);
      });
    }

    const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R, 64), new THREE.MeshLambertMaterial({ map: mosaicTexture(), emissive: 0x3a2050, emissiveIntensity: 0.4 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(CASTLE.x, CASTLE.y + 0.04, CASTLE.z);
    floor.receiveShadow = true;
    this.root.add(floor);
    this.seals = [0, 1, 2, 3].map(i => {
      const a = Math.PI / 4 + i * Math.PI / 2;
      const x = CASTLE.x + Math.cos(a) * SEAL_R;
      const z = CASTLE.z + Math.sin(a) * SEAL_R;
      const grp = new THREE.Group();
      grp.position.set(x, CASTLE.y, z);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.1, 1.4, 8), new THREE.MeshLambertMaterial({ color: 0xf2e8ff, flatShading: true }));
      ped.position.y = 0.7;
      grp.add(ped);
      const c = new THREE.Color(...SEAL_COLORS[i]);
      const gemMat = new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(0.25) });
      gemMat.userData.noNightGlow = true;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), gemMat);
      gem.position.y = 2.1;
      gem.scale.y = 1.5;
      grp.add(gem);
      const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(SEAL_ICONS[i]), transparent: true, depthWrite: false }));
      icon.material.userData.noNightGlow = true;
      icon.position.y = 3.4;
      icon.scale.setScalar(1.2);
      grp.add(icon);
      const beamMat = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      beamMat.userData.noNightGlow = true;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 14, 10, 1, true), beamMat);
      beam.position.y = 9;
      grp.add(beam);
      this.root.add(grp);
      this.game.colliders.push({ type: 'cylinder', x, z, radius: 1.0, minY: CASTLE.y - 1, maxY: CASTLE.y + 1.6 });
      return { x, z, gem, gemMat, beam, color: c };
    });
    // telegraph discs (pooled)
    this.zoneMeshes = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.2, 0.45), transparent: true, opacity: 0.4, depthWrite: false });
      m.userData.noNightGlow = true;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(ZONE_R, 32), m);
      disc.rotation.x = -Math.PI / 2;
      disc.visible = false;
      this.root.add(disc);
      this.zoneMeshes.push(disc);
    }
    this.orbMeshes = [];
    const orbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.2, 1.4) });
    orbMat.userData.noNightGlow = true;
    for (let i = 0; i < 6; i++) {
      const o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), orbMat);
      o.visible = false;
      this.root.add(o);
      this.orbMeshes.push(o);
    }
    const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.3, 1.8), transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
    ringMat.userData.noNightGlow = true;
    this.ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 64), ringMat);
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.visible = false;
    this.root.add(this.ringMesh);
  }

  // ---------- Umbra (taller, majestic, with realistic flowing animated hair & star-eater staff!) ----------
  buildBoss() {
    const grp = new THREE.Group();
    grp.scale.setScalar(1.32); // Taller & more majestic!
    const robe = new THREE.MeshLambertMaterial({ color: 0x261244, emissive: 0x160730, flatShading: true });
    const robeTrim = new THREE.MeshLambertMaterial({ color: 0x5a189a, emissive: 0x2a0845, flatShading: true });
    const skin = new THREE.MeshLambertMaterial({ color: 0xe6daff, emissive: 0x3a2a60, emissiveIntensity: 0.3 });
    const hairMat = new THREE.MeshLambertMaterial({ color: 0x180a33, emissive: 0x2d0e5e, emissiveIntensity: 0.4, flatShading: true });
    const hairHighlight = new THREE.MeshLambertMaterial({ color: 0x5c2b9e, emissive: 0x3a136b, emissiveIntensity: 0.45, flatShading: true });
    const gold = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 0.6) });
    gold.userData.noNightGlow = true;
    const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.5, 1.8) });
    eye.userData.noNightGlow = true;
    this.bossEyeMat = eye;
    this.umbraBaseMats = [robe, robeTrim, skin, hairMat, hairHighlight].map(m => ({
      m,
      color: m.color.clone(),
      emissive: m.emissive.clone(),
      ei: m.emissiveIntensity
    }));

    // Regal sweeping layered gown + golden sash
    const dress = new THREE.Mesh(new THREE.ConeGeometry(1.9, 4.4, 16, 1, true), robe);
    dress.position.y = 0.2;
    grp.add(dress);
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.09, 8, 22), gold);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 2.05;
    grp.add(sash);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.92, 1.7, 12), robeTrim);
    body.position.y = 2.7;
    grp.add(body);

    // Ornate golden shoulder pauldrons, glowing chest star-crystal & royal collar!
    [-1, 1].forEach(s => {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), gold);
      pauldron.scale.set(1.25, 0.72, 1.0);
      pauldron.position.set(s * 0.85, 3.38, 0);
      grp.add(pauldron);
    });
    const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), eye);
    chestGem.position.set(0, 3.05, 0.62);
    grp.add(chestGem);

    // Floating spinning golden-violet Star-Empress Halo behind her head!
    const halo = new THREE.Group();
    halo.position.set(0, 4.35, -0.55);
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.06, 8, 32), gold);
    halo.add(haloRing);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 4), gold);
      sp.position.set(Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0);
      sp.rotation.z = a - Math.PI / 2;
      halo.add(sp);
    }
    grp.add(halo);
    this.umbraHalo = halo;

    // 24 Orbiting Dark-Star & Golden Aura Particles floating continuously around Umbra!
    this.umbraOrbs = [];
    const orbCols = [0xc77dff, 0xffd166, 0xff4d94, 0x9d4edd];
    for (let i = 0; i < 24; i++) {
      const o = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.09 + (i % 3) * 0.04, 0),
        new THREE.MeshBasicMaterial({ color: orbCols[i % 4] })
      );
      grp.add(o);
      this.umbraOrbs.push({
        mesh: o,
        r: 1.45 + (i % 4) * 0.48,
        y: 0.6 + (i / 24) * 4.5,
        sp: (i % 2 === 0 ? 1 : -1) * (0.9 + (i % 5) * 0.25),
        ph: i * 0.9
      });
    }

    // Majestic Head + Layered Anime Bangs + 10 Flowing Animated Hair Strands!
    const headGrp = new THREE.Group();
    headGrp.position.y = 4.15;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 16), skin);
    headGrp.add(head);
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.83, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
    hairCap.position.y = 0.08;
    headGrp.add(hairCap);
    // Layered front bangs framing her face
    for (let i = 0; i < 7; i++) {
      const t = (i / 6) * 2 - 1;
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 5), i % 2 === 0 ? hairMat : hairHighlight);
      bang.position.set(t * 0.46, 0.28 - Math.abs(t) * 0.1, 0.68 - Math.abs(t) * 0.18);
      bang.rotation.set(0.2, 0, t * -0.22 + Math.PI);
      headGrp.add(bang);
    }
    // 10 Long flowing animated hair strands cascading down her back & shoulders
    this.hairStrands = [];
    for (let i = 0; i < 10; i++) {
      const a = Math.PI * 0.35 + (i / 9) * (Math.PI * 1.3);
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(a) * 0.65, 0.12, Math.sin(a) * -0.58 - 0.1);
      const len = 2.3 + (i % 3) * 0.55;
      const strand = new THREE.Mesh(new THREE.ConeGeometry(0.22, len, 6), i % 3 === 0 ? hairHighlight : hairMat);
      strand.position.y = -len / 2;
      strand.rotation.z = Math.PI;
      pivot.add(strand);
      headGrp.add(pivot);
      this.hairStrands.push({ pivot, ph: i * 0.7 });
    }
    [-1, 1].forEach(s => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), eye);
      e.position.set(s * 0.27, 0.05, 0.66);
      headGrp.add(e);
    });
    // Tall golden star-empress crown
    for (let i = 0; i < 7; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, i === 3 ? 0.95 : 0.62, 5), gold);
      const a = (i / 6) * Math.PI - Math.PI / 2;
      spike.position.set(Math.sin(a) * 0.58, 0.92 + (i === 3 ? 0.12 : 0), Math.cos(a) * 0.32 - 0.08);
      headGrp.add(spike);
    }
    grp.add(headGrp);
    this.bossHead = headGrp;

    // Articulated arms + Majestic Star-Eater Staff in her right hand!
    this.bossArms = [-1, 1].map(side => {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.78, 3.25, 0);
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 1.0, 5, 8), robe);
      sleeve.position.set(side * 0.12, -0.52, 0.1);
      sleeve.rotation.z = side * -0.2;
      armPivot.add(sleeve);
      grp.add(armPivot);
      return armPivot;
    });

    // Grand Star-Eater Staff (materializes with a burst of light in her right hand during her intro!)
    const staff = new THREE.Group();
    staff.position.set(0.22, -1.0, 0.35);
    staff.rotation.x = Math.PI / 2 - 0.35;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 4.8, 8), new THREE.MeshLambertMaterial({ color: 0x1a0b33, flatShading: true }));
    pole.position.y = 0.6;
    staff.add(pole);
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.1, 8, 20, Math.PI * 1.45), gold);
    crescent.position.y = 3.25;
    crescent.rotation.z = 0.75;
    staff.add(crescent);
    const sGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), eye);
    sGem.position.y = 3.25;
    staff.add(sGem);
    this.bossArms[1].add(staff);
    this.staff = staff;

    // Cape wings of night sky
    this.wings = [-1, 1].map(s => {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.4), new THREE.MeshBasicMaterial({ color: 0x1a0b33, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }));
      w.position.set(s * 1.9, 2.8, -0.45);
      w.rotation.y = s * 0.4;
      grp.add(w);
      return w;
    });
    const shield = new THREE.Mesh(new THREE.SphereGeometry(3.6, 32, 20), createShieldMaterial());
    shield.material.color.setRGB(1.6, 0.6, 2.4);
    shield.material.opacity = 0.7;
    shield.position.y = 2.6;
    grp.add(shield);
    this.shield = shield;
    this.bossLight = new THREE.PointLight(0xb46bff, 2.4, 24, 2);
    this.bossLight.position.y = 3.4;
    grp.add(this.bossLight);
    grp.visible = !this.state.defeated;
    this.root.add(grp);
    this.boss = grp;
  }

  // ---------- Portals: forest -> castle and back ----------
  makePortal(x, y, z, parent) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.0, 0.8) });
    ringMat.userData.noNightGlow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.22, 10, 40), ringMat);
    ring.position.y = 2.4;
    grp.add(ring);
    const swirl = new THREE.Mesh(new THREE.CircleGeometry(1.85, 40), new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uOn: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime; uniform float uOn; varying vec2 vUv;
        void main() {
          vec2 p = vUv - 0.5; float r = length(p) * 2.0; if (r > 1.0) discard;
          float a = atan(p.y, p.x);
          float s = sin(a * 6.0 - r * 10.0 + uTime * 2.5) * 0.5 + 0.5;
          vec3 c = mix(vec3(2.2, 1.7, 0.6), vec3(1.8, 1.0, 2.2), s);
          gl_FragColor = vec4(c, (0.9 - r * 0.4) * uOn);
        }`
    }));
    swirl.position.y = 2.4;
    grp.add(swirl);
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex('🏰 Sternenschloss'), transparent: true, depthWrite: false }));
    sign.scale.set(2.8, 0.7, 1);
    sign.position.y = 5.2;
    grp.add(sign);
    parent.add(grp);
    return { grp, swirl, x, z };
  }

  buildPortals() {
    const g = this.game;
    const fy = forestHeight(CASTLE_PORTAL.x, CASTLE_PORTAL.z) + 0.7;
    this.forestPortal = this.makePortal(CASTLE_PORTAL.x, fy, CASTLE_PORTAL.z, g.scene);
    this.returnPortal = this.makePortal(this.arrival.x, castleHeight(this.arrival.x, this.arrival.z + 4), this.arrival.z + 4, this.root);
  }

  buildBanner() {
    const b = document.createElement('div');
    b.id = 'boss4-banner';
    b.className = 'boss-banner boss2-banner';
    b.innerHTML = '<div class="boss-title">🏰 UMBRA – DIE STERNENFRESSERIN 🏰</div>' +
      '<div class="boss-bar-wrap"><div class="boss-bar-fill boss2-fill" id="boss4-hp-bar"></div></div>' +
      '<div class="boss-subtitle" id="boss4-state-text"></div>';
    (document.getElementById('ui-overlay') || document.body).appendChild(b);
    this.banner = b;
    this.bannerFill = b.querySelector('#boss4-hp-bar');
    this.bannerText = b.querySelector('#boss4-state-text');
  }

  // ---------- Travel ----------
  circleEyeTex() {
    if (this._circleTex) return this._circleTex;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.fill();
    // Crisp concentric anime dizzy circles ("Kreisaugen") + golden shimmer
    ctx.strokeStyle = '#3c1361';
    ctx.lineWidth = 7;
    [14, 30, 46].forEach(r => {
      ctx.beginPath();
      ctx.arc(64, 64, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.fillStyle = '#3c1361';
    ctx.beginPath();
    ctx.arc(64, 64, 5, 0, Math.PI * 2);
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this._circleTex = tex;
    return tex;
  }

  setCircleEyes(on) {
    const rig = this.game.playerRig;
    if (!rig || !rig.eyes) return;
    if (on) {
      if (this._circleEyes) return;
      const mat = new THREE.MeshBasicMaterial({ map: this.circleEyeTex(), transparent: true, depthWrite: false });
      this._circleEyes = rig.eyes.map((eye, idx) => {
        if (eye.userData.plane) eye.userData.plane.visible = false;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.21), mat);
        m.position.z = 0.018;
        eye.add(m);
        return { eye, mesh: m, dir: idx === 0 ? 1 : -1 };
      });
    } else if (this._circleEyes) {
      this._circleEyes.forEach(({ eye, mesh }) => {
        eye.remove(mesh);
        if (eye.userData.plane) eye.userData.plane.visible = true;
      });
      this._circleEyes = null;
    }
  }

  travel(toCastle) {
    const g = this.game;
    if (this.travelling) return;
    this.travelling = true;

    if (!toCastle) {
      if (this.overlay) this.overlay.classList.add('visible');
      sfx.magicSkill(1);
      setTimeout(() => {
        const target = { x: CASTLE_PORTAL.x, z: CASTLE_PORTAL.z + 3.5 };
        const y = g.getTerrainHeight(target.x, target.z);
        const offset = g.camera.position.clone().sub(g.playerGroup.position);
        g.playerGroup.position.set(target.x, y, target.z);
        g.playerVelY = 0;
        if (g.moveVel) g.moveVel.set(0, 0, 0);
        g.camera.position.copy(g.playerGroup.position).add(offset);
        if (g.cameraDesired) g.cameraDesired.copy(g.camera.position);
        if (g.prevPlayerPos) g.prevPlayerPos.copy(g.playerGroup.position);
        g.controls.target.set(target.x, y + 1.6, target.z);
        setTimeout(() => {
          if (this.overlay) this.overlay.classList.remove('visible');
          this.travelling = false;
          g.showToast('🌲 Zurück im Zauberwald', 4000);
        }, 450);
      }, 650);
      return;
    }

    // Start the bright yellow Star-Fall portal cutscene with circle eyes -> Star Castle arrival -> Umbra boss reveal!
    sfx.magicSkill(1);
    const landX = this.arrival.x;
    const landZ = this.arrival.z;
    const landY = castleHeight(landX, landZ);

    // Bright golden-yellow surrounding sky dome for the portal fall!
    const yellowDome = new THREE.Mesh(
      new THREE.SphereGeometry(26, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0xffe45e, side: THREE.BackSide, fog: false })
    );
    g.scene.add(yellowDome);

    // Golden-white rushing star streaks & tiny floating stars around the falling sister
    const fxGrp = new THREE.Group();
    const sMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false });
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffb703, fog: false });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = 1.6 + (i % 3) * 1.1;
      const ln = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 5), sMat);
      ln.position.set(Math.cos(a) * r, (i % 5) * 1.8 - 4, Math.sin(a) * r);
      fxGrp.add(ln);
      if (i % 2 === 0) {
        const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), starMat);
        st.position.set(Math.cos(a + 0.3) * (r + 0.5), (i % 4) * 2.0 - 3, Math.sin(a + 0.3) * (r + 0.5));
        fxGrp.add(st);
      }
    }
    g.scene.add(fxGrp);

    g.playerGroup.position.set(landX, landY + 28, landZ);
    g.playerGroup.rotation.set(0.65, Math.PI, 0);
    g.playerVelY = 0;
    if (g.moveVel) g.moveVel.set(0, 0, 0);
    this.setCircleEyes(true);

    this.cutscene = {
      t: 0,
      phase: 'fall',
      yellowDome,
      fxGrp,
      landX,
      landZ,
      landY
    };
  }

  updateCastleCutscene(delta) {
    const cs = this.cutscene;
    if (!cs) return;
    const g = this.game;
    const pp = g.playerGroup.position;
    const rig = g.playerRig;
    cs.t += delta;
    g.playerVelY = 0;
    if (g.moveVel) g.moveVel.set(0, 0, 0);
    this.cutsceneWalking = false;
    const ease = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };

    if (cs.phase === 'fall') {
      const dur = 3.2;
      const u = Math.min(1, cs.t / dur);
      const y = cs.landY + 28 * (1 - u * u);
      pp.set(
        cs.landX + Math.sin(cs.t * 3.2) * 0.35 * (1 - u),
        y,
        cs.landZ + Math.cos(cs.t * 2.8) * 0.35 * (1 - u)
      );
      g.playerGroup.rotation.x = 0.72 * (1 - u * 0.85);
      g.playerGroup.rotation.z = Math.sin(cs.t * 4.5) * 0.22 * (1 - u);
      g.playerGroup.rotation.y = Math.PI + Math.sin(cs.t * 2.4) * 0.3;

      if (this._circleEyes) {
        this._circleEyes.forEach(c => {
          const pulse = 1 + Math.sin(cs.t * 10) * 0.08;
          c.mesh.scale.setScalar(pulse);
          c.mesh.rotation.z += delta * 6 * c.dir;
        });
      }

      cs.yellowDome.position.copy(pp);
      cs.fxGrp.position.copy(pp);
      cs.fxGrp.children.forEach((ch, i) => {
        ch.position.y = ((cs.t * 15 + i * 1.1) % 9) - 4.5;
      });

      g.camera.position.set(pp.x + 1.6, pp.y + 2.1, pp.z - 4.2);
      g.controls.target.set(pp.x, pp.y + 1.2, pp.z);
      g.controls.update();

      if (u >= 1) {
        g.scene.remove(cs.yellowDome);
        g.scene.remove(cs.fxGrp);
        this.setCircleEyes(false);
        pp.set(cs.landX, cs.landY + 0.05, cs.landZ);
        g.playerGroup.rotation.set(0, Math.PI, 0);
        g.fx.burst(pp.clone().add(new THREE.Vector3(0, 0.7, 0)), [new THREE.Color(2.8, 2.2, 0.8), new THREE.Color(2.6, 2.4, 2.8)], 75, { speed: 6, up: 4, size: 0.45, gravity: 3 });
        sfx.collect();
        cs.phase = 'arrive';
        cs.t = 0;
        cs.walkStart = pp.clone();
        cs.walkEnd = new THREE.Vector3(cs.landX, castleHeight(cs.landX, cs.landZ - 5.5), cs.landZ - 5.5);
        g.camera.position.set(pp.x + 3.0, pp.y + 2.5, pp.z + 5.2);
        g.controls.target.set(pp.x, pp.y + 1.4, pp.z - 1.0);
        g.showToast('🏰 Willkommen im Sternenschloss!', 3000);
      }
      return;
    }

    if (cs.phase === 'arrive') {
      // Multi-angle cinematic arrival along the rose-lined Starlight Path:
      //  Angle 1 (0.0..2.2s): Wide scenic avenue shot — sister strolls casually forward
      //  Angle 2 (2.2..5.2s): Face & hand close-up — she bends to pick a glowing rose, holds it up, looks around & spots the grand Castle!
      //  Angle 3 (5.2..8.0s): Dynamic low side/shoulder tracking shot — she eagerly RUNS straight toward the Star Castle!
      const t1 = 2.2;
      const t2 = 5.2;
      const t3 = 8.0;

      if (cs.t < t1) {
        const wu = cs.t / t1;
        this.cutsceneWalking = true;
        pp.lerpVectors(cs.walkStart, cs.walkEnd, wu * 0.45);
        pp.y = castleHeight(pp.x, pp.z) + 0.05;
        g.playerGroup.rotation.set(0, Math.PI, 0);
        // Angle 1: Wide majestic avenue perspective
        g.camera.position.lerp(new THREE.Vector3(pp.x + 5.8, pp.y + 4.0, pp.z + 6.5), Math.min(1, delta * 2.5));
        g.controls.target.lerp(new THREE.Vector3(pp.x, pp.y + 2.2, pp.z - 8.0), Math.min(1, delta * 3.0));
        g.controls.update();
      } else if (cs.t < t2) {
        this.cutsceneWalking = false;
        const pu = (cs.t - t1) / (t2 - t1);
        g.playerGroup.rotation.set(0, Math.PI, 0);

        // Attach a picked glowing pink rose to her right hand!
        if (pu > 0.25 && !cs.roseMesh && rig && rig.arms && rig.arms[1]) {
          const rose = new THREE.Group();
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 5), new THREE.MeshLambertMaterial({ color: 0x2d6a4f }));
          stem.position.y = 0.2; rose.add(stem);
          const bud = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshLambertMaterial({ color: 0xff4d94, emissive: 0xff4d94, emissiveIntensity: 0.45 }));
          bud.position.y = 0.42; rose.add(bud);
          rose.position.set(0.05, -0.4, 0.12);
          rose.rotation.x = Math.PI / 2 - 0.3;
          rig.arms[1].add(rose);
          cs.roseMesh = rose;
          sfx.collect();
          g.showToast('🌹 Sie pflückt eine leuchtende Sternenrose …', 2600);
        }

        if (pu < 0.35) {
          // Bend down slightly to pick the rose
          const bu = Math.sin((pu / 0.35) * Math.PI);
          if (rig && rig.torso) rig.torso.rotation.x = bu * 0.45;
          if (rig && rig.arms) rig.arms[1].rotation.set(-0.9 * bu, 0, -0.2);
        } else {
          // Hold rose up gently, look around left -> right -> spot the towering Star Castle!
          if (rig && rig.torso) rig.torso.rotation.x *= 0.85;
          if (rig && rig.arms) rig.arms[1].rotation.set(-1.05, 0.25, -0.25);
          const lu = (pu - 0.35) / 0.65;
          if (rig && rig.head) {
            if (lu < 0.35) rig.head.rotation.y = Math.sin(ease(lu / 0.35) * Math.PI) * 0.58;
            else if (lu < 0.7) rig.head.rotation.y = -Math.sin(ease((lu - 0.35) / 0.35) * Math.PI) * 0.58;
            else {
              rig.head.rotation.y = 0;
              rig.head.rotation.x = -ease((lu - 0.7) / 0.3) * 0.22; // gazes up in awe at the Castle!
            }
          }
        }
        // Angle 2: Close-up front-side shot of her face & picked rose!
        g.camera.position.lerp(new THREE.Vector3(pp.x - 1.5, pp.y + 1.8, pp.z - 2.4), Math.min(1, delta * 3.2));
        g.controls.target.lerp(new THREE.Vector3(pp.x, pp.y + 1.4, pp.z), Math.min(1, delta * 4.0));
        g.controls.update();
        cs.runStart = pp.clone();
        cs.runEnd = new THREE.Vector3(CASTLE.x, castleHeight(CASTLE.x, CASTLE.z + 21), CASTLE.z + 21);
      } else {
        // Angle 3: Excitedly RUNNING straight down the Starlight Path toward the Star Castle!
        const ru = Math.min(1, (cs.t - t2) / (t3 - t2));
        if (!cs.runToast) {
          cs.runToast = true;
          g.showToast('✨ Das Sternenschloss! Sie rennt begeistert darauf zu!', 2800);
        }
        this.cutsceneWalking = true;
        if (rig && rig.head) rig.head.rotation.set(0, 0, 0);
        if (rig && rig.torso) rig.torso.rotation.x = 0.22; // leaning forward in a joyful sprint!
        pp.lerpVectors(cs.runStart, cs.runEnd, ease(ru));
        pp.y = castleHeight(pp.x, pp.z) + 0.05;
        g.playerGroup.rotation.set(0, Math.PI, 0);
        if (Math.random() < delta * 22) {
          g.fx.emit(pp.clone().add(new THREE.Vector3(0, 0.2, 0.4)), new THREE.Vector3(0, 0.8, 0.5), new THREE.Color(2.8, 2.2, 0.8), { size: 0.28, life: 0.45 });
        }
        // Dynamic low heroic side-shoulder tracking camera!
        g.camera.position.lerp(new THREE.Vector3(pp.x - 4.2, pp.y + 2.2, pp.z + 3.2), Math.min(1, delta * 4.0));
        g.controls.target.lerp(new THREE.Vector3(CASTLE.x, CASTLE.y + 6.5, CASTLE.z - 6), Math.min(1, delta * 3.0));
        g.controls.update();
      }

      if (cs.t >= t3) {
        if (cs.roseMesh && rig && rig.arms && rig.arms[1]) rig.arms[1].remove(cs.roseMesh);
        if (rig && rig.head) rig.head.rotation.set(0, 0, 0);
        if (rig && rig.torso) rig.torso.rotation.x = 0;
        this.cutsceneWalking = false;
        cs.phase = 'boss_reveal';
        cs.t = 0;
        cs.camFrom = g.camera.position.clone();
        cs.targetFrom = g.controls.target.clone();
        sfx.magicSkill(3);
        g.showToast('🌑 Umbra – Die Sternenfresserin wartet vor dir im Thronhof!', 4500);
      }
      return;
    }

    if (cs.phase === 'boss_reveal') {
      const dur = 4.2;
      const u = Math.min(1, cs.t / dur);
      const bossFocus = new THREE.Vector3(CASTLE.x, CASTLE.y + 4.2, CASTLE.z);
      const bossCam = new THREE.Vector3(CASTLE.x + 6.5, CASTLE.y + 7.5, CASTLE.z + 15.5);
      const returnCam = new THREE.Vector3(pp.x, pp.y + 5.5, pp.z + 10);
      const returnTarget = new THREE.Vector3(pp.x, pp.y + 1.6, pp.z);

      if (u < 0.72) {
        const su = ease(u / 0.72);
        g.camera.position.lerpVectors(cs.camFrom, bossCam, su);
        g.controls.target.lerpVectors(cs.targetFrom, bossFocus, su);
        cs.holdCam = g.camera.position.clone();
        cs.holdTarget = g.controls.target.clone();
      } else {
        const ru = ease((u - 0.72) / 0.28);
        g.camera.position.lerpVectors(cs.holdCam || cs.camFrom, returnCam, ru);
        g.controls.target.lerpVectors(cs.holdTarget || cs.targetFrom, returnTarget, ru);
      }
      g.controls.update();

      if (u >= 1) {
        g.camera.position.copy(returnCam);
        if (g.cameraDesired) g.cameraDesired.copy(returnCam);
        g.prevPlayerPos = pp.clone();
        g.controls.target.copy(returnTarget);
        g.controls.update();
        this.cutsceneWalking = false;
        this.cutscene = null;
        this.travelling = false;
      }
    }
  }

  // ---------- Interact key ----------
  getInteraction() {
    const pp = this.game.playerGroup.position;
    if (!this.inCastle) {
      if (pp.x < 300) return null;
      const d = Math.hypot(pp.x - this.forestPortal.x, pp.z - this.forestPortal.z);
      if (d > 4) return null;
      return this.unlocked
        ? { dist: d, label: '🏰 Zum Sternenschloss reisen', action: () => this.travel(true) }
        : { dist: d, label: '🔒 Sternenportal', action: () => this.game.showToast('🔒 Das Sternenportal erwacht, wenn Morvanta besiegt ist.', 4000) };
    }
    const d = Math.hypot(pp.x - this.returnPortal.x, pp.z - this.returnPortal.z);
    if (d < 4) return { dist: d, label: '🌀 Zurück in den Zauberwald', action: () => this.travel(false) };
    return null;
  }

  getTargets() {
    const out = [];
    if (this.d.alive) out.push({ id: 'umbra', icon: '🏰', label: 'Umbra', x: CASTLE.x, z: CASTLE.z });
    if (this.d.alive && this.d.awake) {
      this.seals.forEach((s, i) => { if (this.d.seals[i] <= 0) out.push({ id: `seal:${i}`, icon: SEAL_ICONS[i], label: SEAL_NAMES[i], x: s.x, z: s.z, noLabel: true }); });
    }
    out.push({ id: 'castleback', icon: '🌀', label: 'Rückweg', x: this.returnPortal.x, z: this.returnPortal.z, noLabel: true });
    return out;
  }

  getPortalTargets() {
    if (!this.unlocked || this.state.defeated) return [];
    return [{ id: 'castleportal', icon: '🏰', label: 'Sternenportal', x: this.forestPortal.x, z: this.forestPortal.z }];
  }

  // ---------- Seals: a sister casts next to her seal ----------
  onCast(si, pos) {
    if (!this.inCastle && !inCastleArea(pos.x)) return;
    const d = this.d;
    if (!d.alive || !d.awake || si < 0 || si > 3) return;
    const s = this.seals[si];
    if (Math.hypot(pos.x - s.x, pos.z - s.z) > 6.5) return;
    if (this.puppet) this.game.coop.send({ t: 'boss4Hit', seal: si });
    else this.lightSeal(si);
  }

  lightSeal(si) {
    const d = this.d;
    if (d.st === 'stunned') return;
    const wasOff = d.seals[si] <= 0;
    d.seals[si] = SEAL_TIME;
    if (wasOff) {
      const s = this.seals[si];
      this.game.fx.burst(new THREE.Vector3(s.x, CASTLE.y + 2.2, s.z), [s.color], 30, { speed: 3, up: 3, size: 0.4, gravity: 1 });
      sfx.playTone(523 + si * 120, 'sine', 0.3, 0.08);
      const lit = d.seals.filter(v => v > 0).length;
      this.game.showToast(`${SEAL_ICONS[si]} ${SEAL_NAMES[si]} leuchtet! (${lit}/4)`, 2500);
    }
    if (d.seals.every(v => v > 0)) this.setState('stunned');
  }

  // ---------- Hits ----------
  hit(dmg) {
    if (!this.d.alive || !this.d.awake) return;
    if (this.puppet) {
      this.game.coop.send({ t: 'boss4Hit', dmg });
      sfx.hit();
      return;
    }
    this.applyHit(dmg);
  }

  applyHit(dmg) {
    const d = this.d;
    if (!d.alive || !d.awake) return;
    if (d.st !== 'stunned') {
      this.game.showFloatingText('🛡️ Schattenschild! Entzündet die vier Siegel!', this.pos, '#c9a8ff');
      return;
    }
    d.hp = Math.max(0, d.hp - dmg);
    sfx.hit();
    this.game.showFloatingText(`-${dmg}`, this.pos, '#ffd166');
    if (d.hp <= 0) this.die();
    else if (d.hp <= d.maxHp * 0.5 && !d.phase2Done) {
      d.phase2Done = true;
      this.setState('phase2');
    }
  }

  destroyOrb(id) {
    const d = this.d;
    const i = d.orbs.findIndex(o => o[0] === id);
    if (i < 0) return;
    const o = d.orbs[i];
    this.game.fx.burst(new THREE.Vector3(o[1], CASTLE.y + 1.4, o[2]), [new THREE.Color(1.0, 0.4, 2.2)], 20, { speed: 3, up: 1, size: 0.35 });
    d.orbs.splice(i, 1);
  }

  hitOrb(id) {
    if (this.puppet) {
      this.game.coop.send({ t: 'boss4Hit', orb: id });
      this.orbHits.add(id);
    } else this.destroyOrb(id);
  }

  // Spells that hit an area (Sol's nova ...)
  areaHit(pos, radius, dmg) {
    if (!this.d.alive || !this.d.awake || !inCastleArea(pos.x)) return;
    if (pos.distanceTo(this.hitPoint) < radius + 3) this.hit(dmg);
    this.d.orbs.slice().forEach(o => { if (Math.hypot(o[1] - pos.x, o[2] - pos.z) < radius + 0.6) this.hitOrb(o[0]); });
  }

  // Arrows and rings; returns true when something was hit
  tryHit(p, dmg) {
    if (!this.d.alive || !this.d.awake || !inCastleArea(p.x)) return false;
    const orb = this.d.orbs.find(o => Math.hypot(o[1] - p.x, o[2] - p.z) < 1.3 && Math.abs(p.y - (CASTLE.y + 1.4)) < 2);
    if (orb) { this.hitOrb(orb[0]); return true; }
    if (p.distanceTo(this.hitPoint) < 3.4) { this.hit(dmg); return true; }
    return false;
  }

  onRemoteHit(m) {
    if (this.puppet) return;
    if (m.seal !== undefined) this.lightSeal(m.seal | 0);
    if (m.orb !== undefined) this.destroyOrb(m.orb | 0);
    if (m.dmg) this.applyHit(Math.min(200, m.dmg));
  }

  die() {
    const d = this.d;
    if (!d.alive) return;
    d.alive = false;
    d.hp = 0;
    this.finishDeath();
  }

  // Runs on every client when she falls
  finishDeath() {
    const g = this.game;
    this.d.alive = false;
    this.d.hp = 0;
    this.d.zones = [];
    this.d.orbs = [];
    this.d.ringR = -1;
    this.banner.classList.remove('visible');
    this.state.defeated = true;
    this.save();
    g.progression.addXp(400, 'Umbra besiegt');
    g.inventory.addCoins(250, 'Sternenschloss');
    try { if (g.quests) g.quests.mark('umbra', 0, 'Das Sternenschloss ist befreit'); } catch (e) { /* ignore */ }
    for (let i = 0; i < 5; i++) g.dropLoot(new THREE.Vector3(CASTLE.x, CASTLE.y, CASTLE.z), { dust: 1, heart: 1 });
    if (g.saveGame) g.saveGame.save();
    if (this._supernovaFinished) {
      this._supernovaFinished = false;
      this.showFreed();
      return;
    }
    this.startFinisherCutscene();
  }

  // Outfit-matched Galaxy Sword for whichever sister deals the final blow to Umbra!
  buildSisterSword(sisterIdx) {
    const themes = [
      { blade: 0x90e0ef, glow: 0x7b6cf6, hilt: 0xe0c3fc }, // 0: Luna (Moonlight Silver-Sapphire)
      { blade: 0xffe066, glow: 0xffd166, hilt: 0xffffff }, // 1: Stella (Radiant Star Gold)
      { blade: 0xff8c00, glow: 0xff4d00, hilt: 0xffd166 }, // 2: Sol (Solar Flame Gold)
      { blade: 0xd896ff, glow: 0xff6fae, hilt: 0xffd166 }  // 3: Planeta (Galaxy Crystal Violet-Pink)
    ];
    const th = themes[sisterIdx] || themes[0];
    const sw = new THREE.Group();
    const bladeMat = new THREE.MeshLambertMaterial({ color: th.blade, emissive: th.glow, emissiveIntensity: 0.9, flatShading: true });
    const hiltMat = new THREE.MeshLambertMaterial({ color: th.hilt, emissive: th.hilt, emissiveIntensity: 0.4, flatShading: true });

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.34, 6), hiltMat);
    grip.position.y = 0.05; sw.add(grip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.1), hiltMat);
    guard.position.y = 0.24; sw.add(guard);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    gem.position.set(0, 0.24, 0.06); sw.add(gem);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.35, 0.035), bladeMat);
    blade.position.y = 0.94; sw.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 4), bladeMat);
    tip.position.y = 1.76; sw.add(tip);

    sw.position.set(0.06, -0.4, 0.12);
    sw.rotation.x = Math.PI / 2 - 0.25;
    return { mesh: sw, color: new THREE.Color(th.blade) };
  }

  // Radiant white flash transformation when switching sisters mid-battle during the Umbra movie fight!
  triggerSisterSwap(sisterIdx, toastMsg) {
    const g = this.game;
    const pp = g.playerGroup.position;
    if (g.switchSister) g.switchSister(sisterIdx);
    // Brief pure-white glowing flash on the sister's rig + starlight burst!
    const rig = g.playerRig;
    if (rig && rig.mats) {
      const saved = [];
      Object.values(rig.mats).forEach(m => {
        if (m && m.emissive) {
          saved.push({ m, em: m.emissive.clone(), ei: m.emissiveIntensity });
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = 1.6;
        }
      });
      setTimeout(() => {
        saved.forEach(({ m, em, ei }) => { m.emissive.copy(em); m.emissiveIntensity = ei; });
      }, 340);
    }
    g.fx.flash(pp.clone().add(new THREE.Vector3(0, 1.4, 0)), new THREE.Color(3.2, 3.2, 3.2), 9, 0.45);
    g.fx.burst(pp.clone().add(new THREE.Vector3(0, 1.3, 0)), [new THREE.Color(3, 3, 3), new THREE.Color(2.8, 2.2, 0.9)], 45, { speed: 6, up: 3, size: 0.4, gravity: 1 });
    sfx.magicSkill(sisterIdx);
    if (toastMsg) g.showToast(toastMsg, 2600);
  }

  // Launch glowing visual star arrows from the sister toward Umbra (used in Stella's 360° leap!)
  spawnMovieArrow(fromPos, toPos, colorHex = 0xffe066) {
    const g = this.game;
    const grp = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.25, 6),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    shaft.rotation.x = Math.PI / 2;
    grp.add(shaft);
    grp.position.copy(fromPos);
    grp.lookAt(toPos);
    g.scene.add(grp);
    if (!this._movieProjectiles) this._movieProjectiles = [];
    this._movieProjectiles.push({ mesh: grp, from: fromPos.clone(), to: toPos.clone(), t: 0, dur: 0.36 });
  }

  // Turn Umbra stony-gray during Sol's Petrification, or restore her regal colors on reset!
  setUmbraPetrified(on) {
    if (!this.umbraBaseMats) return;
    this.umbraBaseMats.forEach(({ m, color, emissive, ei }) => {
      if (on) {
        m.color.setHex(0x8a8d96);
        m.emissive.setHex(0x2a2c32);
        m.emissiveIntensity = 0.25;
      } else {
        m.color.copy(color);
        m.emissive.copy(emissive);
        m.emissiveIntensity = ei;
      }
    });
    if (this.wings) {
      this.wings.forEach(w => { w.material.color.setHex(on ? 0x7a7d86 : 0x1a0b33); });
    }
    if (this.bossEyeMat && on) {
      this.bossEyeMat.color.setRGB(0.65, 0.67, 0.72);
    }
  }

  // Launch glowing spinning Planet Rings from Planeta toward Umbra!
  spawnMovieRing(fromPos, toPos) {
    const g = this.game;
    const grp = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.12, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xd896ff })
    );
    ring.rotation.x = Math.PI / 2;
    grp.add(ring);
    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.07, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    inner.rotation.x = Math.PI / 2;
    grp.add(inner);
    grp.position.copy(fromPos);
    g.scene.add(grp);
    if (!this._movieProjectiles) this._movieProjectiles = [];
    this._movieProjectiles.push({ mesh: grp, from: fromPos.clone(), to: toPos.clone(), t: 0, dur: 0.48, spin: true });
  }

  // Launch an expanding ring of 3D stones around Umbra for Sol's Petrification!
  spawnMovieStoneRing(center) {
    const g = this.game;
    const grp = new THREE.Group();
    const sMat = new THREE.MeshLambertMaterial({ color: 0x8e919a, flatShading: true });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 + (i % 3) * 0.14, 0), sMat);
      rock.position.set(Math.cos(a) * 1.6, 0.5 + (i % 2) * 0.35, Math.sin(a) * 1.6);
      grp.add(rock);
    }
    grp.position.set(center.x, CASTLE.y + 0.2, center.z);
    g.scene.add(grp);
    if (!this._movieStoneRings) this._movieStoneRings = [];
    this._movieStoneRings.push({ mesh: grp, t: 0, dur: 1.4 });
  }

  updateMovieProjectiles(delta) {
    const g = this.game;
    if (this._movieProjectiles && this._movieProjectiles.length) {
      for (let i = this._movieProjectiles.length - 1; i >= 0; i--) {
        const p = this._movieProjectiles[i];
        p.t += delta;
        const u = Math.min(1, p.t / p.dur);
        p.mesh.position.lerpVectors(p.from, p.to, u);
        if (p.spin) {
          p.mesh.rotation.y += delta * 12;
          p.mesh.rotation.z += delta * 6;
        }
        if (u >= 1) {
          g.fx.burst(p.to, [new THREE.Color(2.8, 2.2, 0.8), new THREE.Color(2.2, 1.0, 2.8)], 18, { speed: 5.5, up: 2, size: 0.38, gravity: 2 });
          g.scene.remove(p.mesh);
          this._movieProjectiles.splice(i, 1);
        }
      }
    }
    if (this._movieStoneRings && this._movieStoneRings.length) {
      for (let i = this._movieStoneRings.length - 1; i >= 0; i--) {
        const sr = this._movieStoneRings[i];
        sr.t += delta;
        const u = Math.min(1, sr.t / sr.dur);
        sr.mesh.scale.setScalar(0.5 + u * 2.8);
        sr.mesh.rotation.y += delta * 2.4;
        if (u >= 1) {
          g.scene.remove(sr.mesh);
          this._movieStoneRings.splice(i, 1);
        }
      }
    }
  }

  // Cleanly reload & replay the entire animated Umbra boss battle from the start!
  reloadBossFight() {
    const g = this.game;
    // Clean up any active finisher cutscene meshes
    if (this.finisherCutscene) {
      const fc = this.finisherCutscene;
      if (fc.rArm && fc.sword) fc.rArm.remove(fc.sword);
      if (fc.chargeBeam) g.scene.remove(fc.chargeBeam);
      if (fc.slashArc) g.scene.remove(fc.slashArc);
      this.finisherCutscene = null;
      this.finisherWalking = false;
    }
    this.cutscene = null;
    this.cutsceneWalking = false;
    this.travelling = false;
    this.state.defeated = false;
    this.save();

    const d = this.d;
    d.alive = true;
    d.awake = true;
    d.hp = d.maxHp;
    d.st = 'awaken';
    d.timer = 0;
    d.seals = [0, 0, 0, 0];
    d.zones = [];
    d.orbs = [];
    d.ringR = -1;
    d.phase2Done = false;

    this._uIntro1 = this._uIntro2 = this._uStaffFx = this._uChargeBurst = false;
    this._p2Start = this._p2RedFlash = false;
    this._p2StepCount = 0;
    this._duelStage = -1;
    this._arrowCooldown = 0;
    this._movieFlags = {};
    this._supernovaFinished = false;
    this.setUmbraPetrified(false);
    if (g.shieldMesh && g.shieldMesh.material) g.shieldMesh.material.opacity = 0;

    if (this.bossEyeMat) this.bossEyeMat.color.setRGB(2.6, 0.5, 1.8);
    if (this.boss) {
      this.boss.visible = true;
      this.boss.rotation.set(0, 0, 0);
      this.pos.set(CASTLE.x, CASTLE.y + 4.5, CASTLE.z - 8);
      this.boss.position.copy(this.pos);
    }
    if (this.shield) this.shield.material.opacity = 0.7;
    if (this.staff) { this.staff.visible = false; this.staff.scale.setScalar(0.1); }
    this.seals.forEach(s => { s.gemMat.color.copy(s.color).multiplyScalar(0.25); s.beam.material.opacity = 0; });

    // Place sister in the Throne Yard facing Umbra
    const pp = g.playerGroup.position;
    pp.set(CASTLE.x, CASTLE.y + 0.05, CASTLE.z + 13);
    g.playerGroup.rotation.set(0, Math.PI, 0);
    g.playerVelY = 0;
    if (g.moveVel) g.moveVel.set(0, 0, 0);
    if (g.playerRig && g.playerRig.torso) g.playerRig.torso.rotation.set(0, 0, 0);
    if (g.playerRig && g.playerRig.head) g.playerRig.head.rotation.set(0, 0, 0);
    this.inCastle = true;
    this.root.visible = true;
    this.setBannerText();
    g.showToast('🔄 Umbra-Bosskampf neu gestartet!', 3000);
  }

  startFinisherCutscene() {
    const g = this.game;
    const pp = g.playerGroup.position;
    const bossPos = new THREE.Vector3(CASTLE.x, CASTLE.y + 1.35, CASTLE.z - 3.5);
    this.pos.copy(bossPos);
    this.boss.visible = true;
    this.boss.position.copy(bossPos);
    this.boss.rotation.set(0, 0, 0);
    if (g.playerRig && g.playerRig.torso) g.playerRig.torso.rotation.set(0, 0, 0);
    if (g.playerRig && g.playerRig.head) g.playerRig.head.rotation.set(0, 0, 0);

    const swordInfo = this.buildSisterSword(g.activeSisterIdx || 0);
    const rArm = g.playerRig && g.playerRig.arms ? g.playerRig.arms[1] : null;
    if (rArm) {
      swordInfo.mesh.scale.setScalar(0.01);
      swordInfo.mesh.visible = false;
      rArm.add(swordInfo.mesh);
    }

    // Dramatic sky beam that charges the raised sword in Act 4
    const chargeBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.4, 24, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: swordInfo.color,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    chargeBeam.visible = false;
    g.scene.add(chargeBeam);

    // Glowing 3D crescent slash arc for the final blow in Act 5!
    const slashArc = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.24, 8, 28, Math.PI * 0.9),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    slashArc.visible = false;
    g.scene.add(slashArc);

    const dir = new THREE.Vector3(bossPos.x - pp.x, 0, bossPos.z - pp.z);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, -1);
    dir.normalize();
    const walkStart = bossPos.clone().addScaledVector(dir, -12.5);
    walkStart.y = CASTLE.y + 0.05;
    pp.copy(walkStart);
    const approachPos = bossPos.clone().addScaledVector(dir, -4.6);
    approachPos.y = CASTLE.y + 0.05;
    const strikePos = bossPos.clone().addScaledVector(dir, -2.5);
    strikePos.y = CASTLE.y + 0.05;

    this.finisherCutscene = {
      t: 0,
      sword: swordInfo.mesh,
      color: swordInfo.color,
      chargeBeam,
      slashArc,
      rArm,
      walkStart,
      approachPos,
      strikePos,
      bossPos,
      dir,
      flags: {}
    };
    sfx.magicSkill(3);
    g.showToast('🌑 Umbras Schattenschild zerbricht … der finale Moment naht!', 4200);
  }

  updateFinisherCutscene(delta) {
    const fc = this.finisherCutscene;
    if (!fc) return;
    const g = this.game;
    const pp = g.playerGroup.position;
    const rig = g.playerRig;
    fc.t += delta;
    const t = fc.t;
    const ease = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
    this.finisherWalking = false;

    const side = new THREE.Vector3(-fc.dir.z, 0, fc.dir.x);
    g.playerGroup.rotation.y = Math.atan2(fc.dir.x, fc.dir.z);
    this.boss.visible = !fc.flags.slashed;
    this.boss.position.copy(fc.bossPos);
    this.boss.rotation.y = Math.atan2(pp.x - fc.bossPos.x, pp.z - fc.bossPos.z);

    if (t < 4.5) {
      // ACT 1 (0..4.5s): Umbra collapses weakly to her knees as her shadow shield shatters
      const u = ease(t / 4.5);
      this.boss.rotation.x = u * 0.55;
      this.shield.material.opacity = Math.max(0, 0.7 * (1 - u * 1.4));
      if (!fc.flags.act1 && t > 0.4) {
        fc.flags.act1 = true;
        g.fx.burst(fc.bossPos.clone().add(new THREE.Vector3(0, 3.0, 0)), [new THREE.Color(2.0, 0.6, 2.8), new THREE.Color(2.6, 2.0, 0.8)], 60, { speed: 6, up: 2, size: 0.4, gravity: 3 });
      }
      const camGoal = fc.bossPos.clone().addScaledVector(fc.dir, -10.5).addScaledVector(side, 3.5).add(new THREE.Vector3(0, 3.4, 0));
      g.camera.position.lerp(camGoal, Math.min(1, delta * 2.2));
      g.controls.target.lerp(fc.bossPos.clone().add(new THREE.Vector3(0, 2.6, 0)), Math.min(1, delta * 3.0));
      g.controls.update();
    } else if (t < 10.0) {
      // ACT 2 (4.5..10.0s): Sister walks slowly & resolutely toward kneeling Umbra (side tracking -> behind head!)
      const u = ease((t - 4.5) / 5.5);
      this.finisherWalking = true;
      pp.lerpVectors(fc.walkStart, fc.approachPos, u);
      pp.y = CASTLE.y + 0.05;
      const sideCam = pp.clone().addScaledVector(side, 4.2 * (1 - u * 0.65)).addScaledVector(fc.dir, -3.4).add(new THREE.Vector3(0, 2.1, 0));
      const lookGoal = u < 0.55
        ? pp.clone().add(new THREE.Vector3(0, 1.4, 0))
        : fc.bossPos.clone().add(new THREE.Vector3(0, 2.2, 0));
      g.camera.position.lerp(sideCam, Math.min(1, delta * 2.5));
      g.controls.target.lerp(lookGoal, Math.min(1, delta * 2.8));
      g.controls.update();
    } else if (t < 15.0) {
      // ACT 3 (10.0..15.0s): Heroic close-up orbit as she draws her glowing outfit-matched Galaxy Sword!
      const u = ease((t - 10.0) / 5.0);
      if (!fc.flags.draw) {
        fc.flags.draw = true;
        fc.sword.visible = true;
        sfx.magicSkill(g.activeSisterIdx || 0);
        g.showToast('⚔️ Ein leuchtendes Galaxie-Schwert erscheint in ihrer Hand …', 4600);
      }
      fc.sword.scale.setScalar(0.05 + u * 1.25);
      if (rig && rig.arms) {
        rig.arms[1].rotation.set(-1.35 * u, -0.45 * u, -0.35 * u);
        rig.arms[0].rotation.set(-0.4 * u, 0.25, 0.35);
      }
      if (Math.random() < delta * 26) {
        g.fx.emit(pp.clone().add(new THREE.Vector3(0.35, 1.35, 0)), new THREE.Vector3(0, 1.1, 0), fc.color, { size: 0.35, life: 0.65 });
      }
      const orbAng = -0.6 + u * 1.6;
      const closeCam = pp.clone().add(new THREE.Vector3(Math.sin(orbAng) * 3.8, 1.75 + u * 0.35, Math.cos(orbAng) * 3.8));
      g.camera.position.lerp(closeCam, Math.min(1, delta * 2.6));
      g.controls.target.lerp(pp.clone().add(new THREE.Vector3(0, 1.45, 0)), Math.min(1, delta * 3.5));
      g.controls.update();
    } else if (t < 19.5) {
      // ACT 4 (15.0..19.5s): She raises the Galaxy Sword high to the sky as a radiant beam charges the blade!
      const u = ease((t - 15.0) / 4.5);
      if (!fc.flags.raise) {
        fc.flags.raise = true;
        fc.chargeBeam.visible = true;
        sfx.collect();
        g.showToast('✨ Sie hebt das Schwert gen Himmel und bündelt die Kraft der Sterne!', 4200);
      }
      if (rig && rig.arms) {
        rig.arms[1].rotation.set(-1.35 - u * 1.45, -0.2, -0.15);
        rig.arms[0].rotation.set(-0.6 - u * 0.9, 0.35, 0.25);
      }
      fc.chargeBeam.position.set(pp.x, CASTLE.y + 12, pp.z);
      fc.chargeBeam.rotation.y += delta * 2.5;
      fc.chargeBeam.material.opacity = Math.sin(u * Math.PI) * 0.55;
      if (u > 0.5 && Math.random() < delta * 8) g.camShakeTimer = 0.14;
      if (Math.random() < delta * 36) {
        const a = t * 6 + Math.random() * 2;
        const r = 2.4 - u * 1.4;
        g.fx.emit(new THREE.Vector3(pp.x + Math.cos(a) * r, CASTLE.y + 0.5 + u * 2.5, pp.z + Math.sin(a) * r), new THREE.Vector3(0, 2.2, 0), fc.color, { size: 0.4, life: 0.6 });
      }
      // Low dramatic hero-angle looking upward at the raised glowing blade!
      const heroCam = pp.clone().addScaledVector(fc.dir, 3.6).addScaledVector(side, -1.8).add(new THREE.Vector3(0, 1.15, 0));
      g.camera.position.lerp(heroCam, Math.min(1, delta * 2.2));
      g.controls.target.lerp(pp.clone().add(new THREE.Vector3(0, 2.2, 0)), Math.min(1, delta * 3.0));
      g.controls.update();
    } else if (t < 22.5) {
      // ACT 5 (19.5..22.5s): Heroic leap & dazzling final downward sword strike!
      fc.chargeBeam.visible = false;
      const u = (t - 19.5) / 3.0;
      const leap = ease(Math.min(1, u / 0.58));
      pp.lerpVectors(fc.approachPos, fc.strikePos, leap);
      pp.y = CASTLE.y + Math.sin(leap * Math.PI) * 3.8 + 0.05;
      if (rig && rig.arms) {
        const swing = u < 0.55 ? -2.8 : -2.8 + ease((u - 0.55) / 0.25) * 3.9;
        rig.arms[1].rotation.set(swing, 0.3, -0.35);
      }
      if (u >= 0.58 && !fc.flags.slashed) {
        fc.flags.slashed = true;
        fc.slashArc.visible = true;
        fc.slashArc.position.copy(fc.bossPos).add(new THREE.Vector3(0, 2.2, 0));
        fc.slashArc.rotation.set(0.4, Math.atan2(fc.dir.x, fc.dir.z), -0.6);
        fc.slashArc.material.opacity = 0.95;
        g.camShakeTimer = 0.7;
        g.fx.flash(fc.bossPos.clone().add(new THREE.Vector3(0, 2.5, 0)), new THREE.Color(3.2, 2.6, 1.5), 22, 1.6);
        g.fx.ringWave(new THREE.Vector3(CASTLE.x, CASTLE.y + 0.2, CASTLE.z), new THREE.Color(2.8, 2.2, 0.9), 34, 1.8);
        g.fx.burst(fc.bossPos.clone().add(new THREE.Vector3(0, 2.5, 0)), SEAL_COLORS.map(c => new THREE.Color(...c)), 260, { speed: 13, up: 6.5, size: 0.6, life: 2.2, gravity: 2 });
        sfx.victory();
        this.boss.visible = false;
        this.showFreed();
        g.showFloatingText('⚔️ FINALER STREICH! UMBRA BESIEGT! 🏰', pp, '#ffe066');
        g.showToast('🎉 Umbra ist besiegt – das Sternenschloss leuchtet wieder! Die Galaxy Sisters haben alle vier Welten gerettet! 💜', 12000);
      }
      if (fc.slashArc.visible) {
        fc.slashArc.scale.addScalar(delta * 2.8);
        fc.slashArc.material.opacity = Math.max(0, fc.slashArc.material.opacity - delta * 1.1);
      }
      const slashCam = fc.bossPos.clone().addScaledVector(side, 7.5).addScaledVector(fc.dir, -5.5).add(new THREE.Vector3(0, 4.6, 0));
      g.camera.position.lerp(slashCam, Math.min(1, delta * 3.0));
      g.controls.target.lerp(fc.bossPos.clone().add(new THREE.Vector3(0, 2.0, 0)), Math.min(1, delta * 4.0));
      g.controls.update();
    } else if (t < 26.5) {
      // ACT 6 (22.5..26.5s): Triumphant victory panorama as starlight floods the Throne Yard
      fc.slashArc.visible = false;
      pp.y = CASTLE.y + 0.05;
      const u = ease((t - 22.5) / 4.0);
      fc.sword.scale.setScalar(Math.max(0.01, 1.3 * (1 - u)));
      const returnCam = new THREE.Vector3(pp.x, pp.y + 6.0, pp.z + 11.5);
      g.camera.position.lerp(returnCam, Math.min(1, delta * 1.6));
      g.controls.target.lerp(new THREE.Vector3(pp.x, pp.y + 1.6, pp.z), Math.min(1, delta * 2.2));
      g.controls.update();
    } else {
      // Clean up & hand control back to the player
      if (fc.rArm && fc.sword) fc.rArm.remove(fc.sword);
      g.scene.remove(fc.chargeBeam);
      g.scene.remove(fc.slashArc);
      this.finisherWalking = false;
      this.finisherCutscene = null;
      const returnCam = new THREE.Vector3(pp.x, pp.y + 5.5, pp.z + 10);
      g.camera.position.copy(returnCam);
      if (g.cameraDesired) g.cameraDesired.copy(returnCam);
      g.prevPlayerPos = pp.clone();
      g.controls.target.set(pp.x, pp.y + 1.6, pp.z);
      g.controls.update();
    }
  }

  showFreed() {
    this.boss.visible = false;
    this.d.alive = false;
    this.seals.forEach(s => { s.gemMat.color.copy(s.color); s.beam.material.opacity = 0.35; });
    this.light.intensity = 3.2;
  }

  // ---------- Who can be attacked ----------
  candidates(range = ARENA_R + 8) {
    const g = this.game;
    const out = [];
    const close = (p) => inCastleArea(p.x) && Math.hypot(p.x - CASTLE.x, p.z - CASTLE.z) < range;
    if (!g.isPlayerInvisible && !g.isDowned && close(g.playerGroup.position)) out.push({ id: this.myId, pos: g.playerGroup.position });
    g.remotes.list.forEach(r => {
      if (r.hasState && !r.invisible && !r.downed && close(r.group.position)) out.push({ id: r.id, pos: r.group.position });
    });
    return out;
  }

  setState(st) {
    const d = this.d;
    d.st = st;
    d.timer = 0;
    if (st === 'stunned') {
      d.seals = [0, 0, 0, 0];
      d.zones = [];
      d.ringR = -1;
    }
    if (st === 'ring') d.ringR = 1.5;
    if (st === 'orbs') d.orbsSpawned = false;
    this.onStateEntered();
  }

  onStateEntered() {
    const st = this.d.st;
    const g = this.game;
    if (st === 'awaken') { sfx.bossSpin(); g.showToast('🏰 Umbra erhebt sich vom Thron … Entzündet die vier Siegel, um ihren Schild zu brechen!', 6000); }
    if (st === 'stunned') {
      g.fx.flash(this.pos.clone(), new THREE.Color(2.6, 2.2, 1.2), 9, 0.6);
      sfx.victory();
      g.showToast('💥 Alle vier Siegel leuchten – der Schattenschild ist zerbrochen! Jetzt angreifen!', 4500);
    }
    if (st === 'ring') sfx.playTone(140, 'sawtooth', 0.6, 0.06);
    if (st === 'rain') sfx.playTone(400, 'triangle', 0.3, 0.05);
    if (st === 'orbs') sfx.playTone(220, 'square', 0.25, 0.04);
    this.ringHit = false;
    this.setBannerText();
  }

  // ---------- Host brain ----------
  stepHost(delta) {
    const d = this.d;
    d.timer += delta;
    d.seals = d.seals.map(v => Math.max(0, v - delta));
    d.zones.forEach(z => { z[3] += delta; });
    d.zones = d.zones.filter(z => z[3] < ZONE_LIFE);
    // orbs drift towards the nearest sister
    const cands = this.candidates();
    d.orbs.forEach(o => {
      o[3] += delta;
      let best = null;
      let bd = Infinity;
      cands.forEach(c => { const dd = Math.hypot(c.pos.x - o[1], c.pos.z - o[2]); if (dd < bd) { bd = dd; best = c; } });
      if (best && bd > 0.1) {
        o[1] += ((best.pos.x - o[1]) / bd) * ORB_SPEED * delta;
        o[2] += ((best.pos.z - o[2]) / bd) * ORB_SPEED * delta;
      }
    });
    d.orbs = d.orbs.filter(o => o[3] < ORB_LIFE);
    if (d.ringR >= 0) {
      d.ringR += RING_SPEED * delta;
      if (d.ringR > ARENA_R + 2) d.ringR = -1;
    }
    const floorY = CASTLE.y;
    if (d.st === 'sleep') {
      this.pos.set(CASTLE.x, floorY + 4.5, CASTLE.z - 8);
      if (this.unlocked && this.candidates(ARENA_R - 1).length) this.setState('awaken');
      return;
    }
    if (d.st === 'awaken') {
      // FULL 6-ACT CHOREOGRAPHED SISTER TAG-TEAM BOSS BATTLE AGAINST UMBRA (26.5s):
      //  0.0..3.4s: Arena entry -> immediate white-flash swap to ⭐ Stella + Umbra summons her Staff
      //  3.4..7.2s: ⭐ Stella leaps, 360° spin & fires Star Bow arrows -> Umbra falls to the ground!
      //  7.2..10.4s: White flash -> 🌙 Luna heals herself while Umbra is down
      // 10.4..13.8s: White flash -> 🪐 Planeta fires Planet Rings at Umbra
      // 13.8..18.4s: Umbra rises with blazing RED eyes & attacks -> White flash -> 🌙 Luna blocks with epic Moon Shield!
      // 18.4..22.0s: White flash -> ☀️ Sol petrifies Umbra (3D stone ring + Umbra turns stone-gray!)
      // 22.0..26.5s: ☀️ Sol leaps & finishes petrified Umbra with a colossal golden Supernova explosion!
      d.awake = true;
      const t = d.timer;
      if (t < 3.4) {
        this.pos.set(CASTLE.x, floorY + 4.5 + Math.min(1, t / 2.6) * 1.4, CASTLE.z - 6);
        d.hp = d.maxHp;
      } else if (t < 7.2) {
        // Stella's 360° arrow volley knocks Umbra down to the floor!
        const u = (t - 3.4) / 3.8;
        const drop = u > 0.55 ? (u - 0.55) / 0.45 : 0;
        this.pos.set(CASTLE.x, floorY + 5.9 * (1 - drop) + 0.55 * drop, CASTLE.z - 6);
        d.hp = Math.round(d.maxHp * (1 - u * 0.28));
      } else if (t < 10.4) {
        // Umbra lies fallen on the ground while Luna heals
        this.pos.set(CASTLE.x, floorY + 0.55, CASTLE.z - 6);
      } else if (t < 13.8) {
        // Planeta blasts fallen/staggered Umbra with Planet Rings
        const u = (t - 10.4) / 3.4;
        this.pos.set(CASTLE.x + Math.sin(u * 18) * 0.25, floorY + 0.75 + u * 0.8, CASTLE.z - 6);
        d.hp = Math.round(d.maxHp * (0.72 - u * 0.22));
      } else if (t < 18.4) {
        // Umbra rises menacingly with ground quakes & RED eyes, then strikes at Luna's Moon Shield!
        const u = Math.min(1, (t - 13.8) / 2.2);
        const ease = u * u * (3 - 2 * u);
        this.pos.set(CASTLE.x, floorY + 1.55 + ease * 4.2, CASTLE.z - 6);
      } else if (t < 22.0) {
        // Sol petrifies Umbra — frozen gray in mid-air/low stance
        const u = Math.min(1, (t - 18.4) / 1.4);
        this.pos.set(CASTLE.x, floorY + 5.75 - u * 3.2, CASTLE.z - 5);
        d.hp = Math.round(d.maxHp * (0.5 - u * 0.15));
      } else if (t < 26.2) {
        // Sol's Supernova finishes petrified Umbra!
        const u = (t - 22.0) / 4.2;
        this.pos.set(CASTLE.x, floorY + 2.55, CASTLE.z - 5);
        d.hp = Math.max(1, Math.round(d.maxHp * 0.35 * (1 - u)));
      } else {
        this._supernovaFinished = true;
        this.die();
      }
      return;
    }
    if (d.st === 'phase2') {
      // Mid-fight 50% HP movie phase: collapses to floor -> rises with ground quakes -> glowing RED eyes -> final clash -> 26s Sword Finisher!
      if (d.timer < 1.5) {
        const u = d.timer / 1.5;
        this.pos.y = floorY + 4.5 * (1 - u) + 0.55;
      } else if (d.timer < 4.1) {
        const u = (d.timer - 1.5) / 2.6;
        const ease = u * u * (3 - 2 * u);
        this.pos.y = floorY + 0.55 + ease * 5.0;
      } else if (d.timer < 8.4) {
        // Final animated magical clash before the 26-second Galaxy Sword Finisher!
        const cu = (d.timer - 4.1) / 4.3;
        this.pos.y = floorY + 5.55 - cu * 2.5;
        d.hp = Math.max(1, Math.round(d.maxHp * 0.5 * (1 - cu)));
      } else {
        this.die();
      }
      return;
    }
    const target = cands[0];
    if (d.st === 'stunned') {
      this.pos.y += (floorY + 1.2 - this.pos.y) * Math.min(1, delta * 2);
      if (d.timer > STUN_TIME) this.setState('idle');
      return;
    }
    // hover in a slow circle above the yard
    const ang = d.timer * 0.35 + d.attackIdx;
    const wantX = CASTLE.x + Math.cos(ang) * 6;
    const wantZ = CASTLE.z + Math.sin(ang) * 6;
    this.pos.x += (wantX - this.pos.x) * Math.min(1, delta * 1.5);
    this.pos.z += (wantZ - this.pos.z) * Math.min(1, delta * 1.5);
    this.pos.y += (floorY + 5.5 + Math.sin(d.timer * 2) * 0.4 - this.pos.y) * Math.min(1, delta * 2);
    if (target) this.boss.rotation.y += wrap(Math.atan2(target.pos.x - this.pos.x, target.pos.z - this.pos.z) - this.boss.rotation.y) * 0.06;
    const phase2 = d.hp < d.maxHp * 0.5;
    if (d.st === 'idle') {
      if (d.timer > (phase2 ? 3.2 : 4.2) && target) {
        const attacks = ['rain', 'orbs', 'ring'];
        this.setState(attacks[d.attackIdx % 3]);
        d.attackIdx++;
      }
    } else if (d.st === 'rain') {
      d.zoneClock = (d.zoneClock || 0) + delta;
      if (d.zoneClock > (phase2 ? 0.35 : 0.5) && d.timer < 3.2 && cands.length) {
        d.zoneClock = 0;
        const c = cands[Math.floor(Math.random() * cands.length)];
        const jitter = Math.random() < 0.5 ? 0 : 3;
        const a = Math.random() * Math.PI * 2;
        if (d.zones.length >= 8) d.zones.shift();
        d.zones.push([++d.zid, r2(c.pos.x + Math.cos(a) * jitter), r2(c.pos.z + Math.sin(a) * jitter), 0]);
      }
      if (d.timer > 4.5) this.setState('idle');
    } else if (d.st === 'orbs') {
      if (!d.orbsSpawned) {
        d.orbsSpawned = true;
        for (let k = 0; k < (phase2 ? 4 : 3); k++) {
          const a = (k / 3) * Math.PI * 2;
          if (d.orbs.length < 6) d.orbs.push([++d.zid, r2(this.pos.x + Math.cos(a) * 2.5), r2(this.pos.z + Math.sin(a) * 2.5), 0]);
        }
      }
      if (d.timer > 1.5) this.setState('idle');
    } else if (d.st === 'ring') {
      if (d.ringR < 0 && d.timer > 0.5) this.setState('idle');
    }
  }

  // ---------- Puppet: follow the host ----------
  onNetState(m) {
    this.msg = m;
  }

  stepPuppet(delta) {
    const m = this.msg;
    const d = this.d;
    if (!m) return;
    if (!m.al) {
      if (d.alive) this.finishDeath();
      return;
    }
    const changed = m.st !== d.st;
    d.awake = !!m.aw;
    d.hp = m.hp;
    d.seals = Array.isArray(m.sl) ? m.sl.slice(0, 4).map(Number) : d.seals;
    d.zones = (m.zs || []).map(z => [z[0], z[1], z[2], z[3]]);
    d.orbs = (m.ob || []).filter(o => !this.orbHits.has(o[0])).map(o => [o[0], o[1], o[2], 0]);
    d.ringR = m.rr;
    if (changed) {
      d.st = m.st;
      d.timer = 0;
      this.onStateEntered();
    }
    const k = 1 - Math.exp(-10 * delta);
    this.pos.x += (m.x - this.pos.x) * k;
    this.pos.y += (m.y - this.pos.y) * k;
    this.pos.z += (m.z - this.pos.z) * k;
    d.timer += delta;
  }

  netState() {
    const d = this.d;
    return {
      t: 'boss4', x: r2(this.pos.x), y: r2(this.pos.y), z: r2(this.pos.z), st: d.st, hp: d.hp, al: d.alive ? 1 : 0, aw: d.awake ? 1 : 0,
      sl: d.seals.map(r2), zs: d.zones.map(z => [z[0], z[1], z[2], r2(z[3])]), ob: d.orbs.slice(0, 6).map(o => [o[0], r2(o[1]), r2(o[2])]), rr: r2(d.ringR)
    };
  }

  // ---------- What hurts me (every client checks itself) ----------
  localEffects() {
    const g = this.game;
    const d = this.d;
    const pp = g.playerGroup.position;
    if (g.isDowned || !inCastleArea(pp.x)) return;
    d.zones.forEach(z => {
      if (z[3] >= ZONE_FUSE && !this.zoneHits.has(z[0])) {
        this.zoneHits.add(z[0]);
        const zp = new THREE.Vector3(z[1], CASTLE.y + 0.1, z[2]);
        g.fx.ringWave(zp, new THREE.Color(1.5, 1.1, 0.4), ZONE_R * 1.2, 0.5);
        g.fx.burst(zp.clone().setY(zp.y + 0.5), [new THREE.Color(1.6, 1.3, 0.5), new THREE.Color(1.2, 0.7, 1.6)], 16, { speed: 4, up: 4, size: 0.32, gravity: 4 });
        g.playSpatial(zp, () => sfx.hit());
        if (Math.hypot(pp.x - z[1], pp.z - z[2]) < ZONE_R && pp.y - zp.y < 2.2) g.damagePlayer(ZONE_DMG);
      }
    });
    if (this.zoneHits.size > 80) this.zoneHits.clear();
    d.orbs.slice().forEach(o => {
      if (Math.hypot(pp.x - o[1], pp.z - o[2]) < 1.2 && Math.abs(pp.y + 1 - (CASTLE.y + 1.4)) < 1.8) {
        g.damagePlayer(ORB_DMG);
        this.hitOrb(o[0]);
      }
    });
    if (d.ringR > 0 && !this.ringHit) {
      const dist = Math.hypot(pp.x - this.pos.x, pp.z - this.pos.z);
      const grounded = pp.y - this.groundAt(pp.x, pp.z) < 0.45;
      if (Math.abs(dist - d.ringR) < 0.8 && grounded) {
        this.ringHit = true;
        g.damagePlayer(RING_DMG);
      }
    }
  }

  // ---------- Atmosphere (runs after day/night and weather) ----------
  applyAtmosphere() {
    if (!this.inCastle) return;
    const g = this.game;
    g.scene.fog.color.setRGB(1.0, 0.82, 0.86);
    g.scene.fog.density = 0.006;
    g.scene.background.setRGB(1.0, 0.78, 0.7);
    const sky = g.skyDome.material.uniforms;
    sky.uZenith.value.setRGB(0.42, 0.36, 0.78);
    sky.uHorizon.value.setRGB(1.0, 0.72, 0.62);
    sky.uNight.value = 0.15;
    g.sunLight.intensity = 1.3;
    g.sunLight.color.setRGB(1.0, 0.85, 0.65);
    g.hemiLight.intensity = 0.9;
    g.hemiLight.color.setRGB(1.0, 0.9, 1.0);
  }

  // ---------- Banner ----------
  setBannerText() {
    const texts = {
      sleep: 'Sie schlummert auf ihrem Thron …',
      awaken: '🏰 Umbra erwacht!',
      idle: '🛡️ Schattenschild – entzündet alle vier Siegel!',
      rain: '🌠 STERNENREGEN! Weicht den Kreisen aus!',
      orbs: '🔮 SCHATTENKUGELN! Schießt sie ab!',
      ring: '⭕ FINSTERRING! Springt darüber!',
      stunned: '💥 Schild zerbrochen – jetzt angreifen!'
    };
    this.bannerText.textContent = texts[this.d.st] || '';
  }

  // ---------- Per frame ----------
  update(delta) {
    const g = this.game;
    const t = g.clock.elapsedTime;
    this.inCastle = inCastleArea(g.camera.position.x) || !!this.cutscene || !!this.finisherCutscene;
    this.root.visible = this.inCastle;
    if (this.cutscene) this.updateCastleCutscene(delta);
    // the forest portal opens big & grand inside the Crystal Pavilion once Morvanta's crystal sinks in!
    const inForest = g.camera.position.x > 300;
    const dc = g.morvanta ? g.morvanta.defeatCutscene : null;
    const portalReady = this.unlocked && (!dc || dc.portalOpened);
    this.forestPortal.grp.visible = inForest && portalReady;
    if (this.forestPortal.grp.visible) {
      this.forestPortal.grp.scale.setScalar(dc ? dc.portalScale : 1.55);
      this.forestPortal.swirl.material.uniforms.uTime.value = t;
    }
    if (!this.inCastle) {
      this.banner.classList.remove('visible');
      return;
    }
    if (g.forest) sfx.zone = 'forest';
    this.returnPortal.swirl.material.uniforms.uTime.value = t;
    this.banners.forEach((b, i) => { b.rotation.z = Math.sin(t * 2 + i) * 0.06; });
    this.lanterns.forEach((s, i) => {
      const u = s.userData;
      const a = u.a + t * 0.08;
      s.position.set(CASTLE.x + Math.cos(a) * u.r, CASTLE.y + u.h + Math.sin(t + i) * 0.4, CASTLE.z + Math.sin(a) * u.r);
    });

    const d = this.d;
    if (d.alive) {
      if (this.puppet) this.stepPuppet(delta);
      else this.stepHost(delta);
      this.localEffects();
    }
    // presentation (do NOT overwrite Umbra's visibility/position/rotation while the 26s Finisher Cutscene owns her!)
    if (!this.finisherCutscene) {
      this.boss.visible = d.alive && !(this._movieFlags && this._movieFlags.supernovaBoom);
      this.boss.position.copy(this.pos);
    }
    this.hitPoint.copy(this.pos).y += 2.6;
    const shieldOn = d.alive && d.st !== 'stunned' && !this.finisherCutscene;
    if (!this.finisherCutscene) {
      this.shield.material.opacity += ((shieldOn ? 0.7 : 0) - this.shield.material.opacity) * Math.min(1, delta * 4);
    }
    this.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (0.15 + Math.sin(t * 2.5) * 0.12); });
    // Flowing animated hair strands, spinning halo & orbiting dark-star particles around Umbra!
    if (this.hairStrands) {
      this.hairStrands.forEach(h => {
        h.pivot.rotation.x = 0.18 + Math.sin(t * 2.4 + h.ph) * 0.16;
        h.pivot.rotation.z = Math.cos(t * 1.8 + h.ph) * 0.1;
      });
    }
    if (this.umbraHalo) {
      this.umbraHalo.rotation.z = t * 0.55;
    }
    if (this.umbraOrbs) {
      this.umbraOrbs.forEach(o => {
        const a = t * o.sp + o.ph;
        o.mesh.position.set(Math.cos(a) * o.r, o.y + Math.sin(t * 2.1 + o.ph) * 0.25, Math.sin(a) * o.r);
        o.mesh.rotation.y = t * 2.5;
      });
    }

    // Full 6-Act Choreographed Movie Boss Battle against Umbra (d.st === 'awaken')!
    if (d.alive && d.st === 'awaken' && !this.cutscene) {
      const awT = d.timer;
      const pp = g.playerGroup.position;
      const rig = g.playerRig;
      if (!this._movieFlags) this._movieFlags = {};
      const fl = this._movieFlags;
      this._arrowCooldown = Math.max(0, (this._arrowCooldown || 0) - delta);
      this.boss.rotation.y = Math.atan2(pp.x - this.pos.x, pp.z - this.pos.z);

      if (awT < 3.4) {
        // ACT 0 (0.0..3.4s): Immediate white-flash swap to ⭐ STELLA on entering arena + Umbra summons her Staff!
        this.cutsceneWalking = false;
        if (!fl.act0) {
          fl.act0 = true;
          this.setUmbraPetrified(false);
          if (this.bossEyeMat) this.bossEyeMat.color.setRGB(2.6, 0.5, 1.8);
          this.triggerSisterSwap(1, '⭐ STELLA tritt vor – Umbra erwacht im Sternenschloss!');
        }
        if (this.staff) {
          const sShow = awT >= 1.1;
          this.staff.visible = sShow;
          if (sShow) {
            const su = Math.min(1, (awT - 1.1) / 0.7);
            this.staff.scale.setScalar(0.1 + su * 0.9);
            if (!fl.staffFx) {
              fl.staffFx = true;
              g.fx.flash(this.pos.clone().add(new THREE.Vector3(1.5, 4.2, 0)), new THREE.Color(2.8, 2.0, 0.9), 10, 0.8);
              g.fx.burst(this.pos.clone().add(new THREE.Vector3(1.5, 4.2, 0)), [new THREE.Color(2.8, 2.1, 0.8), new THREE.Color(2.4, 0.8, 2.8)], 60, { speed: 6, up: 2, size: 0.4, gravity: 1 });
              sfx.collect();
            }
          }
        }
        if (this.bossArms) {
          const raise = Math.min(1, awT / 2.0);
          this.bossArms[1].rotation.set(-1.45 * raise, 0, -0.35 * raise);
          this.bossArms[0].rotation.set(-0.4 * raise, 0, 0.45 * raise);
        }
        this.boss.rotation.x = 0;
        const uCam = this.pos.clone().add(new THREE.Vector3(2.8, 4.6, 12.2));
        g.camera.position.lerp(uCam, Math.min(1, delta * 3.0));
        g.controls.target.lerp(this.pos.clone().add(new THREE.Vector3(0, 4.2, 0)), Math.min(1, delta * 4.0));
        g.controls.update();
      } else if (awT < 7.2) {
        // ACT 1 (3.4..7.2s): ⭐ STELLA jumps high, does a crisp 360° spin & fires Star Bow arrows -> Umbra falls to the ground!
        if (this.staff) { this.staff.visible = true; this.staff.scale.setScalar(1); }
        const u = (awT - 3.4) / 3.8;
        if (!fl.act1) {
          fl.act1 = true;
          g.showToast('⭐ STELLA springt hoch – 360°-Drehung & Sternenbogen!', 3400);
          sfx.magicSkill(1);
        }
        this.cutsceneWalking = false;
        const jumpY = CASTLE.y + Math.sin(u * Math.PI) * 5.2 + 0.05;
        const goalPos = new THREE.Vector3(CASTLE.x + Math.sin(u * Math.PI) * 3.8, jumpY, CASTLE.z + 9.2 - u * 2.5);
        pp.lerp(goalPos, Math.min(1, delta * 7.5));
        const baseFace = Math.atan2(this.pos.x - pp.x, this.pos.z - pp.z);
        g.playerGroup.rotation.y = baseFace + u * Math.PI * 2; // full 360° mid-air spin!
        if (rig && rig.arms) {
          rig.arms[0].rotation.set(-1.4, 0.35, 0.3);
          rig.arms[1].rotation.set(-1.5, -0.2, -0.2);
        }
        if (u > 0.18 && u < 0.78 && this._arrowCooldown <= 0) {
          this._arrowCooldown = 0.2;
          const spread = new THREE.Vector3((Math.random() - 0.5) * 1.4, 2.0 + Math.random() * 1.4, (Math.random() - 0.5) * 1.2);
          this.spawnMovieArrow(pp.clone().add(new THREE.Vector3(0, 1.3, 0)), this.pos.clone().add(spread), 0xffe066);
          sfx.arrowShoot();
        }
        // Umbra gets hit & falls to the ground!
        if (u > 0.55) {
          const fu = (u - 0.55) / 0.45;
          this.boss.rotation.x = fu * 0.72;
          if (!fl.umbraFall) {
            fl.umbraFall = true;
            g.camShakeTimer = 0.35;
            g.fx.ringWave(new THREE.Vector3(this.pos.x, CASTLE.y + 0.1, this.pos.z), new THREE.Color(2.6, 2.0, 0.8), 11, 0.7);
            sfx.hit();
          }
        }
        const cam1 = new THREE.Vector3(CASTLE.x - 9.5, CASTLE.y + 6.2, CASTLE.z + 11.5);
        g.camera.position.lerp(cam1, Math.min(1, delta * 3.0));
        g.controls.target.lerp(pp.clone().lerp(this.pos, 0.45).add(new THREE.Vector3(0, 1.8, 0)), Math.min(1, delta * 3.8));
        g.controls.update();
      } else if (awT < 10.4) {
        // ACT 2 (7.2..10.4s): Umbra is down on the ground -> White flash swap to 🌙 LUNA, who heals herself!
        const u = (awT - 7.2) / 3.2;
        this.boss.rotation.x = 0.72;
        this.cutsceneWalking = false;
        if (!fl.act2) {
          fl.act2 = true;
          this.triggerSisterSwap(0, '🌙 LUNA erscheint im weißen Licht und setzt Heilung ein!');
          if (g.playerHP < g.maxPlayerHP) { g.playerHP = g.maxPlayerHP; if (g.updateHPBar) g.updateHPBar(); }
        }
        pp.lerp(new THREE.Vector3(CASTLE.x, CASTLE.y + Math.sin(u * Math.PI) * 1.2 + 0.05, CASTLE.z + 7.2), Math.min(1, delta * 5.0));
        g.playerGroup.rotation.y = Math.atan2(this.pos.x - pp.x, this.pos.z - pp.z) + u * Math.PI * 2;
        if (rig && rig.arms) {
          rig.arms[0].rotation.set(-1.1, 0.3, 0.5);
          rig.arms[1].rotation.set(-1.5, -0.2, -0.4);
        }
        if (Math.random() < delta * 28) {
          const ang = awT * 6 + Math.random() * 2;
          g.fx.emit(new THREE.Vector3(pp.x + Math.cos(ang) * 1.4, pp.y + 0.3 + Math.random() * 1.5, pp.z + Math.sin(ang) * 1.4), new THREE.Vector3(0, 1.8, 0), new THREE.Color(0.5, 2.8, 1.4), { size: 0.38, life: 0.65 });
        }
        if (u > 0.45 && !fl.healRing) {
          fl.healRing = true;
          g.fx.ringWave(pp.clone(), new THREE.Color(0.5, 2.8, 1.4), 6.5, 0.8);
          sfx.collect();
        }
        const cam2 = pp.clone().add(new THREE.Vector3(3.4, 2.4, 4.6));
        g.camera.position.lerp(cam2, Math.min(1, delta * 3.2));
        g.controls.target.lerp(pp.clone().add(new THREE.Vector3(0, 1.4, 0)), Math.min(1, delta * 4.0));
        g.controls.update();
      } else if (awT < 13.8) {
        // ACT 3 (10.4..13.8s): White flash swap to 🪐 PLANETA -> launches spinning Planet Rings at Umbra!
        const u = (awT - 10.4) / 3.4;
        this.boss.rotation.x = 0.72 * (1 - u * 0.4);
        this.cutsceneWalking = true;
        if (!fl.act3) {
          fl.act3 = true;
          this.triggerSisterSwap(3, '🪐 PLANETA erscheint im weißen Licht – Planetenringe!');
        }
        const ang = -0.5 + u * 1.2;
        const goalPos = new THREE.Vector3(CASTLE.x + Math.sin(ang) * 8.0, CASTLE.y + 0.05, CASTLE.z + Math.cos(ang) * 8.0);
        pp.lerp(goalPos, Math.min(1, delta * 6.0));
        g.playerGroup.rotation.y = Math.atan2(this.pos.x - pp.x, this.pos.z - pp.z);
        if (rig && rig.arms) {
          rig.arms[0].rotation.set(-1.2, 0.4, 0.45);
          rig.arms[1].rotation.set(-1.2, -0.4, -0.45);
        }
        if (this._arrowCooldown <= 0) {
          this._arrowCooldown = 0.34;
          this.spawnMovieRing(pp.clone().add(new THREE.Vector3(0, 1.35, 0)), this.pos.clone().add(new THREE.Vector3(0, 2.0, 0)));
          sfx.magicSkill(3);
        }
        const cam3 = new THREE.Vector3(CASTLE.x + 10.5, CASTLE.y + 5.8, CASTLE.z + 10.5);
        g.camera.position.lerp(cam3, Math.min(1, delta * 3.0));
        g.controls.target.lerp(this.pos.clone().add(new THREE.Vector3(0, 2.0, 0)), Math.min(1, delta * 3.8));
        g.controls.update();
      } else if (awT < 18.4) {
        // ACT 4 (13.8..18.4s): Umbra rises with RED eyes & attacks -> White flash swap to 🌙 LUNA -> epic Moon Shield blocks the attack!
        const u = (awT - 13.8) / 4.6;
        this.cutsceneWalking = false;
        if (u < 0.48) {
          // Umbra rises with ground quakes & blazing RED eyes!
          const ru = u / 0.48;
          this.boss.rotation.x = 0.43 * (1 - ru);
          if (this.bossEyeMat) this.bossEyeMat.color.setRGB(2.6 + ru * 1.6, 0.5 * (1 - ru) + 0.06, 1.8 * (1 - ru) + 0.06);
          if (!fl.umbraRise) {
            fl.umbraRise = true;
            g.camShakeTimer = 0.45;
            g.fx.flash(this.pos.clone().add(new THREE.Vector3(0, 4.5, 0)), new THREE.Color(3.2, 0.25, 0.2), 12, 0.8);
            g.showToast('🔥 UMBRA steht wütend auf und greift an!', 3200);
            sfx.bossSpin();
          }
          const camRise = this.pos.clone().add(new THREE.Vector3(2.4, 4.2, 10.5));
          g.camera.position.lerp(camRise, Math.min(1, delta * 3.0));
          g.controls.target.lerp(this.pos.clone().add(new THREE.Vector3(0, 4.2, 0)), Math.min(1, delta * 4.0));
          g.controls.update();
        } else {
          // Umbra launches a dark-red shadow attack -> White flash swap to 🌙 LUNA -> EPIC MOON SHIELD!
          const su = (u - 0.48) / 0.52;
          this.boss.rotation.x = 0;
          if (!fl.lunaShield) {
            fl.lunaShield = true;
            this.triggerSisterSwap(0, '🌙 LUNA blockt Umbras Angriff mit dem Mondschild!');
            g.fx.ringWave(pp.clone().add(new THREE.Vector3(0, 1.2, 0)), new THREE.Color(0.8, 1.8, 3.0), 6.5, 0.9);
            sfx.magicSkill(0);
          }
          pp.lerp(new THREE.Vector3(CASTLE.x, CASTLE.y + 0.05, CASTLE.z + 7.5), Math.min(1, delta * 6.0));
          g.playerGroup.rotation.y = Math.atan2(this.pos.x - pp.x, this.pos.z - pp.z);
          // Dramatic arm-spread Moon Shield pose!
          if (rig && rig.arms) {
            const open = Math.min(1, su * 2.2);
            rig.arms[0].rotation.set(-1.35, -0.35 + open * 0.9, 0.25 + open * 0.65);
            rig.arms[1].rotation.set(-1.35, 0.35 - open * 0.9, -0.25 - open * 0.65);
          }
          if (g.shieldMesh && g.shieldMesh.material) {
            g.shieldMesh.material.opacity = 0.88;
            g.shieldMesh.scale.setScalar(1.25 + Math.sin(awT * 12) * 0.06);
          }
          // Umbra's crimson shadow bolts deflect off Luna's Moon Shield!
          if (this._arrowCooldown <= 0) {
            this._arrowCooldown = 0.24;
            this.spawnMovieArrow(this.pos.clone().add(new THREE.Vector3(0, 3.4, 0)), pp.clone().add(new THREE.Vector3(0, 1.5, -1.2)), 0xff2a55);
            g.camShakeTimer = 0.14;
            sfx.hit();
          }
          const camShield = pp.clone().add(new THREE.Vector3(-4.2, 2.3, 4.8));
          g.camera.position.lerp(camShield, Math.min(1, delta * 3.5));
          g.controls.target.lerp(pp.clone().add(new THREE.Vector3(0, 1.5, -1.5)), Math.min(1, delta * 4.0));
          g.controls.update();
        }
      } else if (awT < 22.0) {
        // ACT 5 (18.4..22.0s): White flash swap to ☀️ SOL -> PETRIFICATION (3D stone ring turns Umbra stone-GRAY!)
        if (g.shieldMesh && g.shieldMesh.material) { g.shieldMesh.material.opacity = 0; g.shieldMesh.scale.setScalar(1); }
        const u = (awT - 18.4) / 3.6;
        this.cutsceneWalking = false;
        if (!fl.act5) {
          fl.act5 = true;
          this.triggerSisterSwap(2, '☀️ SOL erscheint im weißen Licht – VERSTEINERUNG!');
        }
        pp.lerp(new THREE.Vector3(CASTLE.x, CASTLE.y + 0.05, CASTLE.z + 6.5), Math.min(1, delta * 5.0));
        g.playerGroup.rotation.y = Math.atan2(this.pos.x - pp.x, this.pos.z - pp.z);
        // Fold hands together, then thrust outward with force!
        if (rig && rig.arms) {
          if (u < 0.35) {
            rig.arms[0].rotation.set(-1.35, -0.55, 0.1);
            rig.arms[1].rotation.set(-1.35, 0.55, -0.1);
          } else {
            const pu = Math.min(1, (u - 0.35) / 0.3);
            rig.arms[0].rotation.set(-1.35, -0.55 + pu * 1.45, 0.1 + pu * 0.9);
            rig.arms[1].rotation.set(-1.35, 0.55 - pu * 1.45, -0.1 - pu * 0.9);
          }
        }
        if (u >= 0.38 && !fl.petrified) {
          fl.petrified = true;
          this.setUmbraPetrified(true);
          this.shield.material.opacity = 0;
          this.spawnMovieStoneRing(this.pos);
          g.fx.ringWave(new THREE.Vector3(this.pos.x, CASTLE.y + 0.2, this.pos.z), new THREE.Color(1.4, 1.4, 1.5), 14, 0.9);
          g.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 2.5, 0)), [new THREE.Color(1.3, 1.35, 1.4), new THREE.Color(2.4, 1.8, 0.6)], 70, { speed: 6, up: 3, size: 0.42, gravity: 3 });
          g.camShakeTimer = 0.35;
          sfx.magicSkill(2);
          g.showToast('🪨 Umbra ist komplett versteinert!', 2800);
        }
        const cam5 = new THREE.Vector3(CASTLE.x + 8.5, CASTLE.y + 4.8, CASTLE.z + 8.5);
        g.camera.position.lerp(cam5, Math.min(1, delta * 3.0));
        g.controls.target.lerp(this.pos.clone().add(new THREE.Vector3(0, 2.6, 0)), Math.min(1, delta * 3.8));
        g.controls.update();
      } else {
        // ACT 6 (22.0..26.2s): ☀️ SOL leaps sky-high & slams down with a COLOSSAL SUPERNOVA to finish Umbra!
        const u = Math.min(1, (awT - 22.0) / 4.2);
        this.cutsceneWalking = false;
        if (!fl.act6) {
          fl.act6 = true;
          g.showToast('☀️ SUPERNOVA! Sol beendet den Kampf!', 4200);
          sfx.magicSkill(2);
        }
        const leap = Math.min(1, u / 0.52);
        const goalPos = new THREE.Vector3(CASTLE.x, CASTLE.y + Math.sin(leap * Math.PI) * 6.5 + 0.05, CASTLE.z + 6.5 - leap * 6.5);
        pp.lerp(goalPos, Math.min(1, delta * 9.0));
        g.playerGroup.rotation.y = Math.atan2(this.pos.x - pp.x, this.pos.z - pp.z);
        if (rig && rig.arms) {
          rig.arms[0].rotation.set(-2.4, 0.3, 0.6);
          rig.arms[1].rotation.set(-2.4, -0.3, -0.6);
        }
        if (u >= 0.52 && !fl.supernovaBoom) {
          fl.supernovaBoom = true;
          g.camShakeTimer = 0.85;
          g.fx.flash(this.pos.clone().add(new THREE.Vector3(0, 2.5, 0)), new THREE.Color(3.4, 2.4, 0.8), 26, 1.8);
          g.fx.ringWave(new THREE.Vector3(CASTLE.x, CASTLE.y + 0.2, CASTLE.z - 2), new THREE.Color(3.0, 1.6, 0.3), 36, 1.8);
          g.fx.ringWave(new THREE.Vector3(CASTLE.x, CASTLE.y + 0.6, CASTLE.z - 2), new THREE.Color(2.8, 2.4, 0.9), 26, 1.4);
          g.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 2.5, 0)), [new THREE.Color(3.0, 1.8, 0.3), new THREE.Color(3.2, 0.8, 0.2), new THREE.Color(2.8, 2.6, 1.2)], 280, { speed: 14, up: 7, size: 0.65, life: 2.2, gravity: 2.2 });
          sfx.victory();
          this.boss.visible = false;
          g.showFloatingText('☀️ SUPERNOVA! UMBRA BESIEGT! 🏰', pp, '#ffe066');
          g.showToast('🎉 Sols Supernova hat Umbra besiegt – das Sternenschloss leuchtet wieder! 💜', 10000);
        }
        const cam6 = new THREE.Vector3(CASTLE.x - 10.5, CASTLE.y + 7.5, CASTLE.z + 12.0);
        g.camera.position.lerp(cam6, Math.min(1, delta * 2.8));
        g.controls.target.lerp(new THREE.Vector3(CASTLE.x, CASTLE.y + 2.8, CASTLE.z - 3), Math.min(1, delta * 3.5));
        g.controls.update();
      }
    } else if (d.alive && d.st === 'phase2' && !this.cutscene) {
      // Mid-fight 50% HP animation: lying on the ground -> slowly rising with ground trembles -> glowing RED eyes!
      const pT = d.timer;
      const pp = g.playerGroup.position;
      this.boss.rotation.y = Math.atan2(pp.x - this.pos.x, pp.z - this.pos.z);
      if (g.playerRig && g.playerRig.torso) g.playerRig.torso.rotation.x = 0;
      if (!this._p2Start) {
        this._p2Start = true;
        this._p2StepCount = 0;
        this.cutsceneWalking = false;
        g.showToast('🔥 UMBRA fällt zu Boden … doch sie erhebt sich voller Zorn!', 5000);
        sfx.magicSkill(2);
      }
      if (pT < 1.5) {
        // Lying / kneeling low on the ground
        this.cutsceneWalking = false;
        const u = pT / 1.5;
        this.boss.rotation.x = u * 0.65;
      } else if (pT < 4.1) {
        // Slowly rising back up; ground shakes on heavy step pulses!
        this.cutsceneWalking = false;
        const u = (pT - 1.5) / 2.6;
        this.boss.rotation.x = 0.65 * (1 - u);
        const stepIdx = Math.floor(u * 4);
        if (stepIdx > this._p2StepCount) {
          this._p2StepCount = stepIdx;
          g.camShakeTimer = 0.28;
          g.fx.ringWave(new THREE.Vector3(this.pos.x, CASTLE.y + 0.1, this.pos.z), new THREE.Color(2.6, 0.35, 0.3), 10 + stepIdx * 2, 0.7);
          sfx.hit();
        }
      } else {
        this.boss.rotation.x = 0;
        this.cutsceneWalking = true;
        // Final animated magical clash (4.1..8.4s): red shadow ring vs leaping sister galaxy blast!
        const cu = Math.min(1, (pT - 4.1) / 4.3);
        const clashGoal = new THREE.Vector3(
          CASTLE.x + Math.sin(cu * Math.PI * 2) * 7.5,
          CASTLE.y + Math.abs(Math.sin(cu * Math.PI * 4)) * 2.8 + 0.05,
          CASTLE.z + 7.5 - cu * 3.0
        );
        pp.lerp(clashGoal, Math.min(1, delta * 6.0));
        g.playerGroup.rotation.y = Math.atan2(this.pos.x - pp.x, this.pos.z - pp.z);
        if (Math.random() < delta * 14) {
          g.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 3.0, 0)), [new THREE.Color(3.2, 0.25, 0.2), new THREE.Color(2.8, 2.2, 0.8)], 18, { speed: 7, up: 2, size: 0.42, gravity: 2 });
          sfx.hit();
        }
      }
      // Eyes glow blazing CRIMSON RED from t = 2.8s onward!
      if (pT >= 2.8 && this.bossEyeMat) {
        const ru = Math.min(1, (pT - 2.8) / 0.8);
        this.bossEyeMat.color.setRGB(2.6 + ru * 1.4, 0.5 * (1 - ru) + 0.08, 1.8 * (1 - ru) + 0.08);
        if (!this._p2RedFlash) {
          this._p2RedFlash = true;
          g.camShakeTimer = 0.45;
          g.fx.flash(this.pos.clone().add(new THREE.Vector3(0, 5.2, 0)), new THREE.Color(3.2, 0.25, 0.2), 12, 0.8);
          g.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 4.5, 0)), [new THREE.Color(3.2, 0.2, 0.2), new THREE.Color(2.4, 0.5, 2.4)], 80, { speed: 7, up: 3, size: 0.45, gravity: 1 });
          sfx.magicSkill(3);
        }
      }
      // Dramatic close-up camera on Umbra rising & her red eyes flaring!
      const pCam = this.pos.clone().add(new THREE.Vector3(2.2, 4.4, 10.5));
      g.camera.position.lerp(pCam, Math.min(1, delta * 3.0));
      g.controls.target.lerp(this.pos.clone().add(new THREE.Vector3(0, 4.6, 0)), Math.min(1, delta * 4.0));
      g.controls.update();
    } else if (!this.finisherCutscene) {
      this._uIntro1 = this._uIntro2 = this._uStaffFx = this._uChargeBurst = false;
      this._p2Start = this._p2RedFlash = false;
      if (!this.cutscene) this.cutsceneWalking = false;
      this.boss.rotation.x = 0;
      if (this.staff) { this.staff.visible = true; this.staff.scale.setScalar(1); }
      if (this.bossArms) {
        this.bossArms[0].rotation.set(-0.2 + Math.sin(t * 2) * 0.1, 0, 0.2);
        this.bossArms[1].rotation.set(-0.6 + Math.cos(t * 2) * 0.1, 0, -0.2);
      }
    }
    if (this.finisherCutscene) {
      this.updateFinisherCutscene(delta);
    }
    this.updateMovieProjectiles(delta);
    this.boss.rotation.z = d.st === 'stunned' ? Math.sin(t * 5) * 0.12 : 0;
    if (d.alive) {
      this.seals.forEach((s, i) => {
        const lit = d.seals[i] > 0;
        const blink = lit && d.seals[i] < 5 ? (Math.sin(t * 12) > 0 ? 1 : 0.4) : 1;
        s.gemMat.color.copy(s.color).multiplyScalar(lit ? 1.1 * blink : 0.25);
        s.beam.material.opacity = lit ? 0.45 * blink : 0;
        s.gem.rotation.y += delta * (lit ? 3 : 0.6);
      });
    }
    this.zoneMeshes.forEach((m, i) => {
      const z = d.zones[i];
      m.visible = !!z && d.alive;
      if (!z) return;
      m.position.set(z[1], CASTLE.y + 0.12, z[2]);
      const fuse = Math.min(1, z[3] / ZONE_FUSE);
      m.material.opacity = z[3] < ZONE_FUSE ? 0.2 + fuse * 0.35 : Math.max(0, 0.6 - (z[3] - ZONE_FUSE) * 1.2);
      m.scale.setScalar(0.5 + fuse * 0.5);
    });
    this.orbMeshes.forEach((m, i) => {
      const o = d.orbs[i];
      m.visible = !!o && d.alive;
      if (!o) return;
      m.position.set(o[1], CASTLE.y + 1.4 + Math.sin(t * 4 + i) * 0.2, o[2]);
      m.rotation.y += delta * 3;
    });
    this.ringMesh.visible = d.alive && d.ringR > 0;
    if (this.ringMesh.visible) {
      this.ringMesh.scale.setScalar(d.ringR);
      this.ringMesh.position.set(this.pos.x, CASTLE.y + 0.25, this.pos.z);
    }
    const near = d.alive && d.awake && this.pos.distanceTo(g.playerGroup.position) < 40;
    this.banner.classList.toggle('visible', near);
    this.bannerFill.style.width = `${(d.hp / d.maxHp) * 100}%`;
    if (near && d.st !== 'stunned') {
      const lit = d.seals.filter(v => v > 0).length;
      const base = { idle: '🛡️ Schattenschild', rain: '🌠 Sternenregen!', orbs: '🔮 Schattenkugeln!', ring: '⭕ Finsterring – springen!' }[d.st];
      if (base) this.bannerText.textContent = `${base} · Siegel ${lit}/4 ${d.seals.map((v, i) => (v > 0 ? SEAL_ICONS[i] : '◌')).join(' ')}`;
    }
  }
}
