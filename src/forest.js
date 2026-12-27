// ==========================================
// THE ENCHANTED FOREST (third world): unlocked when every quest is done. A portal near the start
// leads there. Purple, pink and blue trees glow in an eternal twilight full of floating lights;
// three moonstones sleep somewhere in the forest - bring them home and the Heart of the Forest awakens.
// The forest lies far east of the valley (x around 600) and has its own gentle ground.
// ==========================================
import * as THREE from 'three';
import { sfx } from './game/shared.js';
import { simplex2, smoothstep } from './landscape.js';
import { QUEST_DEFS } from './quests.js';
import { findFlatSpot } from './spots.js';
import { createCritterLite as createCritter, animateCritter } from './critters.js';
import { blinkFace } from './characters.js';
import { createSoftSpriteTexture } from './water.js';
import { bakeStaticGroup } from './bake.js';

export const FOREST = { x: 600, z: 0, r: 94 };
// Morvanta's clearing: a big, flat, magical arena in the west of the forest
export const FOREST_ARENA = { x: FOREST.x - 24, z: FOREST.z - 22, r: 22 };
// a quiet clearing next to the arena where Lilli the bunny waits
export const LILLI_SPOT = { x: FOREST_ARENA.x + 4, z: FOREST_ARENA.z + FOREST_ARENA.r + 5 };
// Pink-gold enchanted river winding through the eastern side of the forest
export const FOREST_RIVER_WATER_Y = 21.35;
export const FOREST_BRIDGE = { z: 14 };
// Grand Crystal Pavilion sits directly at the east end of the Pink-Gold Bridge!
export const FOREST_PAVILION = { x: FOREST.x + 48, z: FOREST_BRIDGE.z };
// The Star Castle Portal opens right in the center of the Crystal Pavilion when Morvanta's crystal sinks in!
export const CASTLE_PORTAL = { x: FOREST_PAVILION.x, z: FOREST_PAVILION.z };
export const FOREST_FAIRY_RING = { x: FOREST.x + 56, z: 46 };
export function forestRiverX(z) {
  return FOREST.x + 22 + Math.sin(z * 0.045) * 11;
}
// the original quests of the valley and the snow (Glaciel) open the portal; Morvanta lives in the forest
export const FOREST_QUESTS = QUEST_DEFS.filter(d => d.core && d.world < 3);
const STORAGE_KEY = 'gs-forest-v1';
const STONES = 3;

function forestNoise(lx, lz) {
  return simplex2(lx * 0.03, lz * 0.03) * 2.2 + simplex2(lx * 0.09 + 5, lz * 0.09 - 3) * 0.6;
}
const ARENA_FLOOR = 22 + forestNoise(FOREST_ARENA.x - FOREST.x, FOREST_ARENA.z - FOREST.z);

export function forestHeight(x, z) {
  const lx = x - FOREST.x;
  const lz = z - FOREST.z;
  const r = Math.hypot(lx, lz);
  // the forest floats high above the cloud sea that surrounds the valley
  let h = 22 + forestNoise(lx, lz);
  // Carve the gentle winding pink-gold river channel through the forest
  if (Math.abs(lz) < FOREST.r - 4) {
    const rd = Math.abs(x - forestRiverX(z));
    if (rd < 9.5) {
      const bankBlend = 1 - smoothstep(3.4, 9.5, rd);
      const bankY = FOREST_RIVER_WATER_Y + 0.55;
      h += (bankY - h) * bankBlend;
      if (rd < 3.5) {
        const bedBlend = 1 - smoothstep(1.2, 3.5, rd);
        h -= bedBlend * 1.65;
      }
    }
  }
  // Morvanta's arena is levelled flat
  const ad = Math.hypot(x - FOREST_ARENA.x, z - FOREST_ARENA.z);
  if (ad < FOREST_ARENA.r + 7) h += (ARENA_FLOOR - h) * (1 - smoothstep(FOREST_ARENA.r + 1, FOREST_ARENA.r + 7, ad));
  // Fairy ring & grand Crystal Pavilion clearings are gently levelled
  const fd = Math.hypot(x - FOREST_FAIRY_RING.x, z - FOREST_FAIRY_RING.z);
  if (fd < 12) h += (22.6 - h) * (1 - smoothstep(6, 12, fd));
  const pd = Math.hypot(x - FOREST_PAVILION.x, z - FOREST_PAVILION.z);
  if (pd < 18) h += (22.2 - h) * (1 - smoothstep(11.5, 18, pd));
  h += smoothstep(FOREST.r - 8, FOREST.r + 12, r) * 18; // the forest sits in a bowl of mossy hills
  return h;
}

// keeps trees and mushrooms out of the arena, river, bridge, and special clearings
function inClearing(x, z, pad = 0) {
  return Math.hypot(x - FOREST_ARENA.x, z - FOREST_ARENA.z) < FOREST_ARENA.r + 3 + pad ||
    Math.hypot(x - LILLI_SPOT.x, z - LILLI_SPOT.z) < 4 + pad ||
    Math.hypot(x - CASTLE_PORTAL.x, z - CASTLE_PORTAL.z) < 13.5 + pad ||
    Math.hypot(x - FOREST_FAIRY_RING.x, z - FOREST_FAIRY_RING.z) < 9.5 + pad ||
    Math.hypot(x - FOREST_PAVILION.x, z - FOREST_PAVILION.z) < 14 + pad ||
    (Math.abs(z - FOREST_BRIDGE.z) < 5.2 + pad && x > FOREST.x + 14 && x < FOREST_PAVILION.x + 2) ||
    Math.abs(x - forestRiverX(z)) < 4.8 + pad;
}

export function inForestArea(x) {
  return x > 300;
}

export class EnchantedForest {
  constructor(game, avoid = []) {
    this.game = game;
    this.state = this.load();
    this.inForest = false;
    this.unlocked = false;
    this.portal = findFlatSpot(game, { target: { x: 12, z: 18 }, radius: 4, avoid, pull: 0.2 });
    this.buildPortal();
    this.buildForest();
    this.overlay = document.getElementById('travel-overlay');
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return { stones: Array.isArray(p.stones) ? p.stones.filter(i => i >= 0 && i < STONES).slice(0, STONES) : [], heart: !!p.heart };
      }
    } catch (e) { /* storage unavailable */ }
    return { stones: [], heart: false };
  }

  save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); } catch (e) { /* ignore */ }
  }

  // ---------- Unlock (only requires the Snowman's Forest Key!) ----------
  hasForestKey() {
    return !!(this.game.inventory && this.game.inventory.count('forest_key') > 0);
  }

  checkUnlock() {
    const was = this.unlocked;
    this.unlocked = this.hasForestKey();
    if (this.unlocked && !was && this.announce) {
      this.game.showToast('🌀 Mit dem 🗝️ Zauberwald-Schlüssel hat sich das Portal zum Zauberwald geöffnet!', 6500);
      sfx.victory();
    }
    this.announce = true;
  }

  // ---------- Portal (in the valley) and return gate (in the forest) ----------
  makeGate(x, z, y) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const stone = new THREE.MeshLambertMaterial({ color: 0x6a5a8a, flatShading: true });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.32, 10, 32), stone);
    ring.position.y = 2.4;
    ring.castShadow = true;
    group.add(ring);
    [-1, 1].forEach(s => {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.9), stone);
      foot.position.set(s * 1.6, 0.3, 0);
      group.add(foot);
    });
    const swirlMat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform float uTime; uniform float uOn; varying vec2 vUv;
        void main() {
          vec2 p = vUv - 0.5;
          float r = length(p) * 2.0;
          if (r > 1.0) discard;
          float a = atan(p.y, p.x);
          float swirl = sin(a * 5.0 + r * 12.0 - uTime * 3.0) * 0.5 + 0.5;
          vec3 c = mix(vec3(0.6, 0.3, 1.6), vec3(1.6, 0.5, 1.2), swirl);
          c = mix(c, vec3(0.4, 1.0, 1.8), smoothstep(0.6, 1.0, r));
          gl_FragColor = vec4(c, (0.9 - r * 0.4) * uOn);
        }`
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40), swirlMat);
    disc.position.y = 2.4;
    group.add(disc);
    const light = new THREE.PointLight(0xc58bff, 0, 10, 2);
    light.position.y = 2.4;
    group.add(light);
    this.game.scene.add(group);
    [-1, 1].forEach(s => this.game.colliders.push({ type: 'cylinder', x: x + s * 1.6, z, radius: 0.5, minY: y - 1, maxY: y + 1 }));
    return { group, swirlMat, light, x, z, y };
  }

  buildPortal() {
    const g = this.game;
    const { x, z } = this.portal;
    this.gate = this.makeGate(x, z, g.getTerrainHeight(x, z));
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex('🌀 Zauberwald'), transparent: true, depthWrite: false }));
    sign.scale.set(2.8, 0.7, 1);
    sign.position.set(x, this.gate.y + 5.1, z);
    g.scene.add(sign);
  }

  // ---------- The forest itself ----------
  buildForest() {
    const g = this.game;
    const root = new THREE.Group();
    this.root = root;
    // ground
    const size = 250;
    const geo = new THREE.PlaneGeometry(size, size, 144, 144);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const moss = new THREE.Color(0x365949);
    const violet = new THREE.Color(0x4c3575);
    const roseBank = new THREE.Color(0x8a5280);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + FOREST.x;
      const z = pos.getZ(i) + FOREST.z;
      pos.setY(i, forestHeight(x, z));
      tmp.copy(moss).lerp(violet, smoothstep(-0.4, 0.6, simplex2(x * 0.045, z * 0.045)));
      // Soft rose-gold tint along the banks of the pink-gold river
      const rd = Math.abs(x - forestRiverX(z));
      if (rd < 6.5 && Math.abs(z - FOREST.z) < FOREST.r - 4) {
        tmp.lerp(roseBank, (1 - smoothstep(2.5, 6.5, rd)) * 0.75);
      }
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    ground.position.set(FOREST.x, 0, FOREST.z);
    ground.receiveShadow = true;
    root.add(ground);

    // trees: purple, pink, blue & pink-gold, softly glowing with roots and hanging glow-vines
    const palettes = [
      [0x9d4edd, 0xb565d8, 0xc77dff],
      [0xff7eb6, 0xff9ecf, 0xf72585],
      [0x4cc9f0, 0x4895ef, 0x7fd8ff],
      [0xff85c0, 0xffd166, 0xffaad1]
    ];
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x3a2350, flatShading: true });
    const vineMat = new THREE.MeshBasicMaterial({ color: 0xffc8e8, transparent: true, opacity: 0.72 });
    const rng = mulberry(77);
    this.treeSpots = [];
    for (let i = 0; i < 900 && this.treeSpots.length < 120; i++) {
      const a = rng() * Math.PI * 2;
      const r = 8 + rng() * (FOREST.r - 11);
      const x = FOREST.x + Math.cos(a) * r;
      const z = FOREST.z + Math.sin(a) * r;
      if (this.treeSpots.some(t => Math.hypot(t.x - x, t.z - z) < 5.4)) continue;
      if (Math.hypot(x - FOREST.x, z - (FOREST.z + 38)) < 9.5) continue; // keep the arrival clearing & walk path open
      if (inClearing(x, z, 2.5)) continue;
      this.treeSpots.push({ x, z, p: palettes[i % 4], h: 4.4 + rng() * 3.8, s: 0.85 + rng() * 0.65 });
    }
    const forestGroup = new THREE.Group();
    this.treeSpots.forEach((t, ti) => {
      const y = forestHeight(t.x, t.z);
      const tree = new THREE.Group();
      tree.position.set(t.x, y, t.z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * t.s, 0.62 * t.s, t.h, 7), trunkMat);
      trunk.position.y = t.h / 2;
      tree.add(trunk);
      const mats = t.p.map(c => {
        const m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.3, flatShading: true });
        m.userData.noNightGlow = true;
        return m;
      });
      const cr = 2.7 * t.s;
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(cr, 1), mats[0]);
      core.position.y = t.h + cr * 0.6;
      tree.add(core);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(cr * 0.58, 1), mats[1 + (k % 2)]);
        puff.position.set(Math.cos(a) * cr * 0.78, t.h + cr * 0.5 + (k % 2) * 0.5, Math.sin(a) * cr * 0.78);
        tree.add(puff);
        // Hanging luminous vines on every 2nd tree
        if (ti % 2 === 0 && k % 2 === 0) {
          const vLen = 1.6 + (k % 3) * 0.7;
          const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, vLen, 4), vineMat);
          vine.position.set(Math.cos(a) * cr * 0.82, t.h + cr * 0.1 - vLen / 2, Math.sin(a) * cr * 0.82);
          tree.add(vine);
        }
      }
      forestGroup.add(tree);
      g.colliders.push({ type: 'cylinder', x: t.x, z: t.z, radius: 0.6 * t.s, minY: y - 1, maxY: y + t.h });
    });
    // trees, mushrooms, crystals and flowers are static: merge them into a few draw calls
    const statics = forestGroup;

    // glowing mushrooms (small + 16 giant fairy mushrooms!)
    const mushMat = [0x7dffb0, 0xff9ecf, 0x9fd8ff, 0xffd166].map(c => {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.45) });
      m.userData.noNightGlow = true;
      return m;
    });
    const spotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 115; i++) {
      const a = rng() * Math.PI * 2;
      const r = 4 + rng() * (FOREST.r - 10);
      const x = FOREST.x + Math.cos(a) * r;
      const z = FOREST.z + Math.sin(a) * r;
      if (inClearing(x, z)) continue;
      const y = forestHeight(x, z);
      const giant = i < 16;
      const sc = giant ? (2.2 + rng() * 1.1) : (0.85 + rng() * 0.55);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28 * sc, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), mushMat[i % 4]);
      cap.position.set(x, y + 0.36 * sc, z);
      statics.add(cap);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * sc, 0.1 * sc, 0.38 * sc, 6), trunkMat);
      stem.position.set(x, y + 0.19 * sc, z);
      statics.add(stem);
      if (giant) {
        for (let s = 0; s < 4; s++) {
          const sa = (s / 4) * Math.PI * 2;
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.07 * sc, 5, 5), spotMat);
          dot.position.set(x + Math.cos(sa) * 0.16 * sc, y + 0.52 * sc, z + Math.sin(sa) * 0.16 * sc);
          statics.add(dot);
        }
      }
    }

    // 28 Glowing Pink, Violet & Gold Crystal Clusters along riverbanks & glades
    const crysCols = [0xff70a6, 0xc77dff, 0xffd166, 0x72efdd];
    const crysMats = crysCols.map(c => {
      const m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.65, flatShading: true });
      m.userData.noNightGlow = true;
      return m;
    });
    for (let i = 0; i < 28; i++) {
      let x, z;
      if (i < 14) {
        // Along both sides of the pink-gold river!
        z = FOREST.z - 68 + i * 10.5;
        x = forestRiverX(z) + (i % 2 === 0 ? -5.0 : 5.0);
      } else {
        const a = rng() * Math.PI * 2;
        const r = 12 + rng() * (FOREST.r - 16);
        x = FOREST.x + Math.cos(a) * r;
        z = FOREST.z + Math.sin(a) * r;
        if (inClearing(x, z)) continue;
      }
      const y = forestHeight(x, z);
      const mat = crysMats[i % 4];
      for (let k = 0; k < 3; k++) {
        const h = (1.1 + k * 0.45) * (0.8 + rng() * 0.45);
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mat);
        shard.scale.set(0.8, h / 0.55, 0.8);
        shard.position.set(x + (k - 1) * 0.35, y + h * 0.38, z + ((k % 2) - 0.5) * 0.3);
        shard.rotation.z = (k - 1) * 0.22;
        statics.add(shard);
      }
    }

    // 180 Luminous Enchanted Flowers (pink, gold, lavender, sky-blue) carpeting the forest floor
    const flCols = [0xff85c0, 0xffd166, 0xd896ff, 0x99e2ff];
    const flMats = flCols.map(c => new THREE.MeshBasicMaterial({ color: c }));
    const flStemMat = new THREE.MeshLambertMaterial({ color: 0x3b8c5a });
    for (let i = 0; i < 180; i++) {
      const a = rng() * Math.PI * 2;
      const r = 5 + rng() * (FOREST.r - 10);
      const x = FOREST.x + Math.cos(a) * r;
      const z = FOREST.z + Math.sin(a) * r;
      if (inClearing(x, z, -0.5)) continue;
      const y = forestHeight(x, z);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.35, 4), flStemMat);
      st.position.set(x, y + 0.17, z);
      statics.add(st);
      const bl = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), flMats[i % 4]);
      bl.position.set(x, y + 0.38, z);
      statics.add(bl);
    }

    // Enchanted Stone Lanterns lining the scenic path from arrival -> Heart -> Pink-Gold Bridge
    const lanternStone = new THREE.MeshLambertMaterial({ color: 0x6a558c, flatShading: true });
    const lanternGlow = new THREE.MeshBasicMaterial({ color: 0xffe49e });
    const lanternSpots = [
      [FOREST.x - 3.5, 30], [FOREST.x + 3.5, 30],
      [FOREST.x - 3.5, 18], [FOREST.x + 3.5, 18],
      [FOREST.x + 10, 14], [FOREST.x + 17, 14],
      [FOREST.x + 39, 14], [FOREST.x + 46, 12]
    ];
    lanternSpots.forEach(([lx, lz]) => {
      const ly = forestHeight(lx, lz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.55, 6), lanternStone);
      post.position.set(lx, ly + 0.77, lz); statics.add(post);
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lanternGlow);
      bulb.position.set(lx, ly + 1.72, lz); statics.add(bulb);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 6), lanternStone);
      cap.position.set(lx, ly + 2.02, lz); statics.add(cap);
    });

    // Special Landmark 1: Eastern Fairy Mushroom Ring (behind the Pink-Gold River!)
    const fRingY = forestHeight(FOREST_FAIRY_RING.x, FOREST_FAIRY_RING.z);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const mx = FOREST_FAIRY_RING.x + Math.cos(a) * 6.5;
      const mz = FOREST_FAIRY_RING.z + Math.sin(a) * 6.5;
      const my = forestHeight(mx, mz);
      const sc = 1.6 + (i % 2) * 0.5;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.35 * sc, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), mushMat[i % 4]);
      cap.position.set(mx, my + 0.45 * sc, mz); statics.add(cap);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * sc, 0.12 * sc, 0.48 * sc, 6), trunkMat);
      st.position.set(mx, my + 0.24 * sc, mz); statics.add(st);
    }
    const fairyGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), crysMats[2]);
    fairyGem.position.set(FOREST_FAIRY_RING.x, fRingY + 2.2, FOREST_FAIRY_RING.z);
    root.add(fairyGem);
    this.fairyGem = fairyGem;

    // Special Landmark 2: Grand Enlarged Crystal Pavilion directly at the east end of the Pink-Gold Bridge!
    const pavY = forestHeight(FOREST_PAVILION.x, FOREST_PAVILION.z);
    const pavGold = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x8a6000, emissiveIntensity: 0.42, flatShading: true });
    const pavMarble = new THREE.MeshLambertMaterial({ color: 0xede0ff, flatShading: true });
    const pavPink = new THREE.MeshLambertMaterial({ color: 0xff85c0, emissive: 0x8a1c58, emissiveIntensity: 0.3, flatShading: true });

    // Glowing pink-gold mosaic stone pathway connecting the east end of the bridge straight onto the Pavilion!
    const bridgeEastX = forestRiverX(FOREST_BRIDGE.z) + 6.0;
    for (let px = bridgeEastX + 0.8; px <= FOREST_PAVILION.x - 10.2; px += 1.75) {
      const py = forestHeight(px, FOREST_BRIDGE.z);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.16, 4.4), Math.round(px) % 2 === 0 ? pavMarble : pavPink);
      slab.position.set(px, py + 0.06, FOREST_BRIDGE.z);
      statics.add(slab);
    }

    // Two-tiered grand octagonal platform (r = 10.8 m)
    const pavStep1 = new THREE.Mesh(new THREE.CylinderGeometry(11.2, 11.7, 0.45, 16), lanternStone);
    pavStep1.position.set(FOREST_PAVILION.x, pavY + 0.2, FOREST_PAVILION.z); statics.add(pavStep1);
    const pavStep2 = new THREE.Mesh(new THREE.CylinderGeometry(10.2, 10.6, 0.35, 16), pavMarble);
    pavStep2.position.set(FOREST_PAVILION.x, pavY + 0.52, FOREST_PAVILION.z); statics.add(pavStep2);

    // Center crystal rune socket where Morvanta's crystal sinks into the floor!
    const socketOuter = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.18, 8, 32), pavGold);
    socketOuter.rotation.x = Math.PI / 2;
    socketOuter.position.set(FOREST_PAVILION.x, pavY + 0.72, FOREST_PAVILION.z); statics.add(socketOuter);
    const socketCore = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24), new THREE.MeshBasicMaterial({ color: 0xd896ff }));
    socketCore.rotation.x = -Math.PI / 2;
    socketCore.position.set(FOREST_PAVILION.x, pavY + 0.71, FOREST_PAVILION.z); statics.add(socketCore);

    // 8 tall carved marble-violet columns with golden rings, crystal orbs & sweeping dome arches!
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2 + Math.PI / 8;
      const px = FOREST_PAVILION.x + Math.cos(a) * 9.1;
      const pz = FOREST_PAVILION.z + Math.sin(a) * 9.1;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 7.2, 10), pavMarble);
      col.position.set(px, pavY + 4.1, pz); statics.add(col);
      const colRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 6, 14), pavGold);
      colRing.rotation.x = Math.PI / 2;
      colRing.position.set(px, pavY + 7.5, pz); statics.add(colRing);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), p % 2 === 0 ? pavPink : pavGold);
      orb.position.set(px, pavY + 8.2, pz); statics.add(orb);
      g.colliders.push({ type: 'cylinder', x: px, z: pz, radius: 0.48, minY: pavY, maxY: pavY + 8 });

      // Sweeping golden dome rib rising from each column to the central crown!
      const ribCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(px, pavY + 7.7, pz),
        new THREE.Vector3(FOREST_PAVILION.x + Math.cos(a) * 4.5, pavY + 11.4, FOREST_PAVILION.z + Math.sin(a) * 4.5),
        new THREE.Vector3(FOREST_PAVILION.x, pavY + 11.8, FOREST_PAVILION.z)
      );
      statics.add(new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 12, 0.14, 6, false), pavGold));
    }
    const pavRing = new THREE.Mesh(new THREE.TorusGeometry(9.1, 0.28, 8, 36), pavGold);
    pavRing.rotation.x = Math.PI / 2;
    pavRing.position.set(FOREST_PAVILION.x, pavY + 7.65, FOREST_PAVILION.z); statics.add(pavRing);
    const pavCrown = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), pavPink);
    pavCrown.position.set(FOREST_PAVILION.x, pavY + 12.2, FOREST_PAVILION.z); statics.add(pavCrown);
    const pavLight = new THREE.PointLight(0xffb3ec, 2.6, 36);
    pavLight.position.set(FOREST_PAVILION.x, pavY + 7.5, FOREST_PAVILION.z);
    root.add(pavLight);

    root.add(bakeStaticGroup(statics));

    // Build the Shimmering Pink-Gold River, Ornate Bridge, Extra Details & Purple-Pink-Gold Butterflies!
    this.buildPinkGoldRiver(root);
    this.buildForestBridge(root);
    this.buildExtraMagicDetails(root, rng);
    this.buildForestButterflies(root, rng);

    // floating lights (purple, pink & gold fireflies across the expanded forest)
    const motes = 420;
    const mp = new Float32Array(motes * 3);
    this.moteBase = [];
    for (let i = 0; i < motes; i++) {
      const a = rng() * Math.PI * 2;
      const r = rng() * FOREST.r;
      const x = FOREST.x + Math.cos(a) * r;
      const z = FOREST.z + Math.sin(a) * r;
      this.moteBase.push({ x, z, y: forestHeight(x, z) + 1 + rng() * 6.5, ph: rng() * 10 });
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    this.motes = new THREE.Points(mg, new THREE.PointsMaterial({ map: createSoftSpriteTexture(), color: new THREE.Color(1.6, 1.15, 2.2), size: 0.65, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.motes.frustumCulled = false;
    root.add(this.motes);

    // the Heart of the Forest: a crystal tree in the middle
    const hy = forestHeight(FOREST.x, FOREST.z);
    this.heart = new THREE.Group();
    this.heart.position.set(FOREST.x, hy, FOREST.z);
    const bigTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, 8, 9), trunkMat);
    bigTrunk.position.y = 4;
    this.heart.add(bigTrunk);
    this.heartMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.4, 0.8) });
    this.heartMat.userData.noNightGlow = true;
    for (let k = 0; k < 9; k++) {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.2 + (k % 3) * 0.4, 0), this.heartMat);
      const a = (k / 9) * Math.PI * 2;
      crystal.position.set(Math.cos(a) * 2.6, 9 + (k % 3), Math.sin(a) * 2.6);
      crystal.scale.y = 1.8;
      this.heart.add(crystal);
    }
    this.heartLight = new THREE.PointLight(0xc58bff, 0.4, 30, 2);
    this.heartLight.position.y = 10;
    this.heart.add(this.heartLight);
    root.add(this.heart);
    g.colliders.push({ type: 'cylinder', x: FOREST.x, z: FOREST.z, radius: 1.7, minY: hy - 1, maxY: hy + 8 });

    // three moonstones on little pedestals
    const stoneMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 1.6, 2.6) });
    stoneMat.userData.noNightGlow = true;
    this.stones = [0, 1, 2].map(i => {
      const a = 0.6 + i * 2.1;
      const r = 30 + i * 7;
      const x = FOREST.x + Math.cos(a) * r;
      const z = FOREST.z + Math.sin(a) * r;
      const y = forestHeight(x, z);
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.9, 8), new THREE.MeshLambertMaterial({ color: 0x6a5a8a }));
      ped.position.y = 0.45;
      grp.add(ped);
      const gem = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), stoneMat);
      gem.position.y = 1.4;
      grp.add(gem);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: createSoftSpriteTexture(), color: 0x9fd8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.setScalar(2.4);
      halo.position.y = 1.4;
      grp.add(halo);
      root.add(grp);
      return { x, z, y, group: grp, gem };
    });

    // a mysterious guide
    this.guide = createCritter('owl', { scale: 1.2, accessory: 'hat' });
    const gx = FOREST.x + 4;
    const gz = FOREST.z + 36;
    this.guide.position.set(gx, forestHeight(gx, gz), gz);
    this.guide.userData.baseY = this.guide.position.y;
    root.add(this.guide);
    this.guideSpot = { x: gx, z: gz };
    this.guideLines = [
      'Willkommen im Zauberwald, Schwester … hier ist es immer Dämmerung. 🦉',
      'Drei Mondsteine schlafen zwischen den leuchtenden Bäumen. Folge deinem Kompass.',
      'Im Westen liegt eine große Lichtung voller Runen. Dort schläft Morvanta, der Totenkopf-Falter, in ihrem Kokon …',
      'Nimm dich vor den Dornwichteln in Acht – sie beißen! Die anderen Tiere hier sind lieb.',
      'Bringst du alle drei, erwacht das Herz des Waldes in der Mitte.',
      'Das Tor hinter mir bringt dich zurück ins Himmelsgebirge.',
      'Ist Morvanta besiegt, erwacht in der Mitte des Waldes ein Sternenportal. Es führt hinauf zum Sternenschloss, wo Umbra wartet …'
    ];
    this.guideLine = -1;

    // return gate in the arrival clearing
    this.returnGate = this.makeGate(FOREST.x, FOREST.z + 44, forestHeight(FOREST.x, FOREST.z + 44));
    this.returnGate.swirlMat.uniforms.uOn.value = 1;
    this.returnGate.light.intensity = 1.5;

    g.scene.add(root);
    this.refreshStones();
  }

  // ---------- Shimmering Pink-Gold Enchanted River ----------
  buildPinkGoldRiver(root) {
    // Flowing pink-gold shimmering water texture
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#ff77b7');
    grad.addColorStop(0.28, '#ffaad4');
    grad.addColorStop(0.5, '#ffe082');
    grad.addColorStop(0.72, '#ff99cc');
    grad.addColorStop(1, '#ff77b7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);
    // Flowing golden shimmer ribbons & sparkles
    for (let i = 0; i < 75; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 232, 130, 0.55)' : 'rgba(255, 240, 250, 0.45)';
      ctx.beginPath();
      ctx.ellipse(30 + (i * 47) % 196, (i * 37) % 512, 8 + (i % 5) * 3, 28 + (i % 4) * 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const riverTex = new THREE.CanvasTexture(c);
    riverTex.colorSpace = THREE.SRGBColorSpace;
    riverTex.wrapS = riverTex.wrapT = THREE.RepeatWrapping;
    riverTex.repeat.set(1, 14);
    this.riverTex = riverTex;

    // Build curved river ribbon following forestRiverX(z) from z = -84 to +84
    const segs = 90;
    const zMin = FOREST.z - 84;
    const zMax = FOREST.z + 84;
    const halfW = 3.2;
    const verts = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const z = zMin + (zMax - zMin) * u;
      const rx = forestRiverX(z);
      verts.push(rx - halfW, FOREST_RIVER_WATER_Y, z);
      verts.push(rx + halfW, FOREST_RIVER_WATER_Y, z);
      uvs.push(0, u);
      uvs.push(1, u);
      if (i < segs) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(indices);
    rGeo.computeVertexNormals();
    const rMat = new THREE.MeshLambertMaterial({
      map: riverTex,
      emissive: 0xff85c0,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.9
    });
    rMat.userData.noNightGlow = true;
    const riverMesh = new THREE.Mesh(rGeo, rMat);
    root.add(riverMesh);

    // Floating golden lotus blossoms & pink water lilies resting on the river!
    const padMat = new THREE.MeshLambertMaterial({ color: 0x52b788 });
    const lotusMat = new THREE.MeshLambertMaterial({ color: 0xffe082, emissive: 0xffb703, emissiveIntensity: 0.45 });
    const pinkLotusMat = new THREE.MeshLambertMaterial({ color: 0xff99cc, emissive: 0xff4d94, emissiveIntensity: 0.4 });
    for (let i = 0; i < 24; i++) {
      const z = zMin + 8 + i * 6.4;
      if (Math.abs(z - FOREST_BRIDGE.z) < 4) continue;
      const rx = forestRiverX(z) + ((i % 2 === 0 ? -1 : 1) * (0.9 + (i % 3) * 0.45));
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 10), padMat);
      pad.position.set(rx, FOREST_RIVER_WATER_Y + 0.03, z);
      root.add(pad);
      const lotus = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), i % 2 === 0 ? lotusMat : pinkLotusMat);
      lotus.position.set(rx, FOREST_RIVER_WATER_Y + 0.16, z);
      root.add(lotus);
    }

    // Northern stepping-stone ford at z = -38 for a second magical crossing
    const fordZ = -38;
    const fordRx = forestRiverX(fordZ);
    const stepMat = new THREE.MeshLambertMaterial({ color: 0xffd6ec, emissive: 0xffb703, emissiveIntensity: 0.25 });
    for (let s = -2; s <= 2; s++) {
      const sx = fordRx + s * 1.45;
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.28, 8), stepMat);
      stone.position.set(sx, FOREST_RIVER_WATER_Y + 0.05, fordZ + (s % 2) * 0.35);
      root.add(stone);
      this.game.platforms.push({ type: 'cylinder', x: sx, z: fordZ + (s % 2) * 0.35, radius: 0.72, topY: FOREST_RIVER_WATER_Y + 0.19 });
    }
  }

  // ---------- Ornate Violet-White & Gold Bridge over the Pink-Gold River ----------
  buildForestBridge(root) {
    const g = this.game;
    const bz = FOREST_BRIDGE.z;
    const rx = forestRiverX(bz);
    const x0 = rx - 6.0;
    const x1 = rx + 6.0;
    const y0 = forestHeight(x0, bz);
    const y1 = forestHeight(x1, bz);
    const len = x1 - x0;
    const halfW = 2.4;
    const arch = 1.25;

    const deckY = (u) => y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * arch;

    // Register smooth walkable bridge platform
    const ext = 0.8;
    const def = {
      type: 'bridge',
      kind: 'wood',
      ax: x0 - ext,
      az: bz,
      bx: x1 + ext,
      bz,
      dirX: 1,
      dirZ: 0,
      len: len + ext * 2,
      y0,
      y1,
      arch,
      halfWidth: halfW,
      railLimit: halfW - 0.35
    };
    g.platforms.push(def);
    if (g.bridgeFootprints) g.bridgeFootprints.push(def);

    const woodLight = new THREE.MeshLambertMaterial({ color: 0xf7e6ff, flatShading: true });
    const woodPink = new THREE.MeshLambertMaterial({ color: 0xffb3d6, flatShading: true });
    const goldMat = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x8a6000, emissiveIntensity: 0.45, flatShading: true });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe999 });

    const bg = new THREE.Group();
    const planks = 18;
    const dx = len / planks;
    for (let i = 0; i < planks; i++) {
      const u0 = i / planks;
      const u1 = (i + 1) / planks;
      const um = (u0 + u1) * 0.5;
      const xm = x0 + len * um;
      const ym = deckY(um);
      const slope = Math.atan2(deckY(u1) - deckY(u0), dx);
      const pl = new THREE.Mesh(new THREE.BoxGeometry(dx * 0.88, 0.22, halfW * 2), i % 2 === 0 ? woodLight : woodPink);
      pl.position.set(xm, ym - 0.08, bz);
      pl.rotation.z = slope;
      pl.receiveShadow = true;
      bg.add(pl);
    }

    // Ornate golden balustrades & 4 glowing crystal bridge posts
    [0, 0.25, 0.5, 0.75, 1].forEach((u, idx) => {
      const px = x0 + len * u;
      const py = deckY(u);
      const tall = idx === 0 || idx === 4 || idx === 2;
      const h = tall ? 2.1 : 1.25;
      [-halfW + 0.12, halfW - 0.12].forEach(oz => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, h, 8), goldMat);
        post.position.set(px, py + h / 2, bz + oz);
        bg.add(post);
        if (tall) {
          const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lampMat);
          orb.position.set(px, py + h + 0.2, bz + oz);
          bg.add(orb);
        }
      });
    });

    // Sweeping golden handrails along both sides
    [-halfW + 0.12, halfW - 0.12].forEach(oz => {
      const pts = [];
      for (let k = 0; k <= 12; k++) {
        const u = k / 12;
        pts.push(new THREE.Vector3(x0 + len * u, deckY(u) + 1.15, bz + oz));
      }
      const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.065, 6, false), goldMat);
      bg.add(rail);
    });

    const bLight = new THREE.PointLight(0xffd166, 2.0, 22);
    bLight.position.set(rx, deckY(0.5) + 3.2, bz);
    bg.add(bLight);

    root.add(bg);
  }

  // ---------- Extra Magical Details: Moon Wishing Fountain, Glowing Moss Arches, Floating Fairy Lanterns & Stump Seats ----------
  buildExtraMagicDetails(root, rng) {
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x6a558c, flatShading: true });
    const marbleMat = new THREE.MeshLambertMaterial({ color: 0xf1e6ff, flatShading: true });
    const goldMat = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x8a6000, emissiveIntensity: 0.4, flatShading: true });
    const moonWater = new THREE.MeshLambertMaterial({ color: 0x72efdd, emissive: 0x4cc9f0, emissiveIntensity: 0.65 });
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x4a2f59, flatShading: true });

    // 1. Enchanted Moon Wishing Fountain in the southwestern glade (x = 554, z = 34)
    const fx = FOREST.x - 46;
    const fz = 34;
    const fy = forestHeight(fx, fz);
    const fg = new THREE.Group();
    fg.position.set(fx, fy, fz);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.95, 16), marbleMat);
    basin.position.y = 0.48; fg.add(basin);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.8, 20), moonWater);
    pool.rotation.x = -Math.PI / 2; pool.position.y = 0.96; fg.add(pool);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.2, 8, 28), goldMat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 1.02; fg.add(rim);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 2.5, 10), stoneMat);
    spire.position.y = 1.5; fg.add(spire);
    const moonGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), new THREE.MeshBasicMaterial({ color: 0xa0f0ff }));
    moonGem.position.y = 3.2; fg.add(moonGem);
    this.moonFountainGem = moonGem;
    const fLight = new THREE.PointLight(0x72efdd, 2.0, 22);
    fLight.position.y = 3.2; fg.add(fLight);
    // Cozy glowing tree-stump seats around the Moon Fountain
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * Math.PI * 2 + 0.4;
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, 0.65, 8), woodMat);
      stump.position.set(Math.cos(a) * 5.2, 0.32, Math.sin(a) * 5.2);
      fg.add(stump);
    }
    root.add(fg);
    this.game.colliders.push({ type: 'cylinder', x: fx, z: fz, radius: 3.3, minY: fy - 1, maxY: fy + 4 });

    // 2. Two Glowing Moss & Pink-Gold Flower Arches over the main trail to the Heart of the Forest
    [25, 12].forEach(az => {
      const ay = forestHeight(FOREST.x, az);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.28, 8, 24, Math.PI), stoneMat);
      arch.position.set(FOREST.x, ay + 0.2, az);
      root.add(arch);
      for (let k = 0; k <= 6; k++) {
        const a = (k / 6) * Math.PI;
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), k % 2 === 0 ? goldMat : new THREE.MeshBasicMaterial({ color: 0xff85c0 }));
        orb.position.set(FOREST.x + Math.cos(a) * 3.6, ay + 0.2 + Math.sin(a) * 3.6, az);
        root.add(orb);
      }
    });

    // 3. 18 Floating Glowing Fairy Lantern Orbs drifting gently in the twilight air
    const orbCols = [0xff85c0, 0xffd166, 0xc77dff, 0x72efdd];
    this.floatingOrbs = [];
    for (let i = 0; i < 18; i++) {
      const a = rng() * Math.PI * 2;
      const r = 10 + rng() * (FOREST.r - 18);
      const ox = FOREST.x + Math.cos(a) * r;
      const oz = FOREST.z + Math.sin(a) * r;
      const oy = forestHeight(ox, oz) + 2.8 + rng() * 3.8;
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24 + (i % 3) * 0.06, 0),
        new THREE.MeshBasicMaterial({ color: orbCols[i % 4] })
      );
      orb.position.set(ox, oy, oz);
      root.add(orb);
      this.floatingOrbs.push({ mesh: orb, baseY: oy, ph: rng() * Math.PI * 2 });
    }
  }

  // ---------- 32 Animated Purple-Pink-Gold Butterflies with Gold Trim! ----------
  buildForestButterflies(root, rng) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    // Upper & lower scalloped butterfly wing silhouette (purple-pink gradient + gold trim & gold eyespots!)
    const grad = ctx.createLinearGradient(0, 10, 120, 118);
    grad.addColorStop(0, '#7b2cbf');
    grad.addColorStop(0.5, '#ff4d94');
    grad.addColorStop(1, '#ff99cc');

    const drawWing = (cx0, cy0, rx0, ry0, rot) => {
      ctx.save();
      ctx.translate(cx0, cy0);
      ctx.rotate(rot);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx0, ry0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 5;
      ctx.stroke();
      // Golden decorative swirl / eyespot
      ctx.fillStyle = '#ffe58f';
      ctx.beginPath();
      ctx.arc(rx0 * 0.25, 0, rx0 * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5a189a';
      ctx.beginPath();
      ctx.arc(rx0 * 0.25, 0, rx0 * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawWing(64, 42, 48, 30, -0.22);
    drawWing(54, 88, 36, 24, 0.28);

    const wingTex = new THREE.CanvasTexture(c);
    wingTex.colorSpace = THREE.SRGBColorSpace;
    const wingMat = new THREE.MeshBasicMaterial({ map: wingTex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const bodyMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

    this.butterflies = [];
    for (let i = 0; i < 32; i++) {
      const bf = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.36, 5), bodyMat);
      body.rotation.x = Math.PI / 2;
      bf.add(body);

      const wGeo = new THREE.PlaneGeometry(0.52, 0.56);
      wGeo.translate(0.26, 0, 0);
      const wingR = new THREE.Mesh(wGeo, wingMat);
      wingR.rotation.x = Math.PI / 2;
      bf.add(wingR);

      const wingL = new THREE.Mesh(wGeo, wingMat);
      wingL.rotation.x = Math.PI / 2;
      wingL.scale.x = -1;
      bf.add(wingL);

      const sc = 0.85 + rng() * 0.7;
      bf.scale.setScalar(sc);

      // Cluster half near the Pink-Gold River & Bridge, half across the glades & Morvanta's Arena!
      let cx0, cz0;
      if (i < 16) {
        cz0 = FOREST.z - 55 + i * 7.2;
        cx0 = forestRiverX(cz0) + (rng() - 0.5) * 10;
      } else {
        const a = rng() * Math.PI * 2;
        const rad = 10 + rng() * (FOREST.r - 18);
        cx0 = FOREST.x + Math.cos(a) * rad;
        cz0 = FOREST.z + Math.sin(a) * rad;
      }
      const cy0 = forestHeight(cx0, cz0) + 1.8 + rng() * 3.5;
      bf.position.set(cx0, cy0, cz0);
      root.add(bf);

      this.butterflies.push({
        grp: bf,
        wingL,
        wingR,
        cx: cx0,
        cy: cy0,
        cz: cz0,
        rad: 2.2 + rng() * 4.5,
        speed: 0.45 + rng() * 0.55,
        flapSpeed: 9 + rng() * 5,
        ph: rng() * Math.PI * 2
      });
    }
  }

  refreshStones() {
    this.stones.forEach((s, i) => { s.group.visible = !this.state.stones.includes(i); });
    if (this.state.heart) this.awakenVisual();
  }

  awakenVisual() {
    this.heartMat.color.setRGB(1.6, 1.0, 2.6);
    this.heartLight.intensity = 3;
  }

  // ---------- Travel ----------
  // Dramatic 2-part portal cutscene when entering the Zauberwald:
  //   Part 1: A giant shadowy-magic claw lunges out of the portal, grabs your sister, and pulls her in!
  //   Part 2: She tumbles/flies down from high above the Enchanted Forest with spinning spiral eyes!
  buildPortalClaw() {
    const grp = new THREE.Group();
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x1e1033, emissive: 0x3a0ca3, emissiveIntensity: 0.45, flatShading: true });
    const tipMat = new THREE.MeshLambertMaterial({ color: 0xe0aaff, emissive: 0xc77dff, emissiveIntensity: 0.9, flatShading: true });

    // Segmented shadowy-magic arm + wrapping coil that wraps all the way around the sister!
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 4.4, 8), darkMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, 0, -2.2);
    grp.add(arm);

    // Curved wrapping forearm segments that close around the sister's torso
    const wrapSegments = [];
    for (let s = 0; s < 6; s++) {
      const wPivot = new THREE.Group();
      const side = s < 3 ? -1 : 1;
      const idx = s % 3;
      wPivot.position.set(side * 0.55, -0.15 + (idx - 1) * 0.38, 0.35);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.12, 6, 12, Math.PI * 0.85), darkMat);
      band.rotation.x = Math.PI / 2;
      band.rotation.z = side > 0 ? -0.4 : Math.PI - 0.4;
      wPivot.add(band);
      grp.add(wPivot);
      wrapSegments.push({ pivot: wPivot, side });
    }
    grp.userData.wrapSegments = wrapSegments;

    // Big clawed palm
    const palm = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.55, 1.3), darkMat);
    palm.position.set(0, 0, 0.35);
    grp.add(palm);

    // 5 articulated curling claw fingers that snap shut around the sister!
    const fingers = [];
    for (let i = 0; i < 5; i++) {
      const fPivot = new THREE.Group();
      const isThumb = i === 0;
      const spread = isThumb ? -0.78 : (-0.52 + (i - 1) * 0.36);
      fPivot.position.set(spread, isThumb ? -0.15 : 0.12, isThumb ? 0.55 : 0.95);
      fPivot.rotation.y = isThumb ? -0.55 : spread * 0.25;

      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.95, 6), darkMat);
      seg1.rotation.x = Math.PI / 2;
      seg1.position.set(0, 0, 0.45);
      fPivot.add(seg1);

      const talon = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.65, 6), tipMat);
      talon.rotation.x = Math.PI / 2 + 0.55;
      talon.position.set(0, -0.18, 1.05);
      fPivot.add(talon);

      grp.add(fPivot);
      fingers.push({ pivot: fPivot, isThumb });
    }
    grp.userData.fingers = fingers;
    return grp;
  }

  spiralEyeTex() {
    if (this._spiralTex) return this._spiralTex;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3c096c';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * Math.PI * 6.5;
      const r = (i / 90) * 48;
      const x = 64 + Math.cos(a) * r;
      const y = 64 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this._spiralTex = tex;
    return tex;
  }

  setSpiralEyes(on) {
    const rig = this.game.playerRig;
    if (!rig || !rig.eyes) return;
    if (on) {
      if (this._spirals) return;
      const mat = new THREE.MeshBasicMaterial({ map: this.spiralEyeTex(), transparent: true, depthWrite: false });
      this._spirals = rig.eyes.map((eye, idx) => {
        if (eye.userData.plane) eye.userData.plane.visible = false;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.21), mat);
        m.position.z = 0.018;
        eye.add(m);
        return { eye, mesh: m, dir: idx === 0 ? 1 : -1 };
      });
    } else if (this._spirals) {
      this._spirals.forEach(({ eye, mesh }) => {
        eye.remove(mesh);
        if (eye.userData.plane) eye.userData.plane.visible = true;
      });
      this._spirals = null;
    }
  }

  travel(toForest) {
    const g = this.game;
    if (this.travelling) return;
    this.travelling = true;

    if (!toForest) {
      // Smooth return to the main valley
      if (this.overlay) this.overlay.classList.add('visible');
      sfx.magicSkill(3);
      setTimeout(() => {
        const target = { x: this.portal.x, z: this.portal.z + 3.5 };
        const y = g.getTerrainHeight(target.x, target.z);
        const offset = g.camera.position.clone().sub(g.playerGroup.position);
        g.playerGroup.position.set(target.x, y, target.z);
        g.playerVelY = 0;
        if (g.moveVel) g.moveVel.set(0, 0, 0);
        g.camera.position.copy(g.playerGroup.position).add(offset);
        if (g.cameraDesired) g.cameraDesired.copy(g.camera.position);
        if (g.prevPlayerPos) g.prevPlayerPos.copy(g.playerGroup.position);
        g.controls.target.set(target.x, y + 1.6, target.z);
        this.inForest = false;
        sfx.zone = null;
        setTimeout(() => {
          if (this.overlay) this.overlay.classList.remove('visible');
          this.travelling = false;
          g.showToast('🏔️ Zurück im Himmelsgebirge', 4000);
        }, 450);
      }, 650);
      return;
    }

    // Start the 2-part cinematic: Giant Claw Grab -> Spiral-Eye Sky Fall into Zauberwald!
    sfx.magicSkill(3);
    const portalPos = new THREE.Vector3(this.portal.x, g.getTerrainHeight(this.portal.x, this.portal.z) + 2.1, this.portal.z);
    const playerStart = g.playerGroup.position.clone();
    const claw = this.buildPortalClaw();
    claw.position.copy(portalPos);
    claw.lookAt(playerStart.x, playerStart.y + 1.0, playerStart.z);
    g.scene.add(claw);

    // Wind/speed streak lines for the sky-fall phase
    const streaks = new THREE.Group();
    const sMat = new THREE.MeshBasicMaterial({ color: 0xe0aaff, transparent: true, opacity: 0.7 });
    for (let i = 0; i < 16; i++) {
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 4), sMat);
      const a = (i / 16) * Math.PI * 2;
      const r = 1.4 + (i % 3) * 0.9;
      line.position.set(Math.cos(a) * r, (i % 5) * 1.6 - 3, Math.sin(a) * r);
      streaks.add(line);
    }
    streaks.visible = false;
    g.scene.add(streaks);

    this.cutscene = {
      t: 0,
      phase: 'grab',
      claw,
      streaks,
      portalPos,
      playerStart,
      landX: FOREST.x,
      landZ: FOREST.z + 38,
      landY: forestHeight(FOREST.x, FOREST.z + 38)
    };
    g.showToast('🟣 Eine riesige Magie-Kralle greift nach dir …!', 2200);
  }

  updatePortalCutscene(delta) {
    const cs = this.cutscene;
    if (!cs) return;
    const g = this.game;
    const pp = g.playerGroup.position;
    cs.t += delta;
    g.playerVelY = 0;
    if (g.moveVel) g.moveVel.set(0, 0, 0);
    this.cutsceneWalking = false;

    const easeInOut = (x) => x * x * (3 - 2 * x);

    if (cs.phase === 'grab') {
      const fingers = cs.claw.userData.fingers;
      const wraps = cs.claw.userData.wrapSegments || [];
      if (cs.t < 1.0) {
        // 1a. Giant claw & wrapping arm emerge smoothly from the portal
        const u = Math.min(1, cs.t / 1.0);
        const ease = 1 - Math.pow(1 - u, 3);
        const targetPos = cs.playerStart.clone().add(new THREE.Vector3(0, 1.0, 0));
        cs.claw.position.lerpVectors(cs.portalPos, targetPos, ease * 0.92);
        cs.claw.lookAt(targetPos);
        fingers.forEach(f => { f.pivot.rotation.x = -0.35; });
        wraps.forEach(w => { w.pivot.rotation.y = w.side * -0.9; w.pivot.scale.setScalar(0.75 + u * 0.25); });
      } else if (cs.t < 1.75) {
        // 1b. Claw fingers and curved shadow-arm wrap calmly and tightly around the sister
        const u = (cs.t - 1.0) / 0.75;
        const ease = easeInOut(u);
        fingers.forEach(f => { f.pivot.rotation.x = -0.35 + ease * 1.25; });
        wraps.forEach(w => { w.pivot.rotation.y = w.side * (-0.9 + ease * 1.35); w.pivot.scale.setScalar(1.0); });
        if (!cs.snapped && u > 0.4) {
          cs.snapped = true;
          g.fx.burst(pp.clone().add(new THREE.Vector3(0, 1, 0)), [new THREE.Color(1.8, 0.6, 2.6)], 36, { speed: 5, up: 2, size: 0.4, gravity: 1 });
          sfx.collect();
        }
      } else if (cs.t < 2.6) {
        // 1c. Pulls the sister steadily into the portal vortex
        const u = (cs.t - 1.75) / 0.85;
        const ease = easeInOut(u);
        pp.lerpVectors(cs.playerStart, cs.portalPos, ease);
        cs.claw.position.copy(pp).add(new THREE.Vector3(0, 0.95, 0));
        g.playerGroup.rotation.y += delta * 5.2;
        g.playerGroup.rotation.x = ease * 0.55;
        if (u > 0.75 && this.overlay) {
          const d = this.overlay.querySelector('div');
          if (d) d.textContent = '🌀 …';
          this.overlay.classList.add('visible');
        }
      } else {
        // Transition into Part 2: calm sky-fall into the Enchanted Forest with spiral eyes
        g.scene.remove(cs.claw);
        this.inForest = true;
        sfx.zone = 'forest';
        this.root.visible = true;
        this.returnGate.group.visible = true;
        cs.phase = 'fall';
        cs.t = 0;
        pp.set(cs.landX, cs.landY + 30, cs.landZ);
        g.playerGroup.rotation.set(0.65, Math.PI, 0);
        this.setSpiralEyes(true);
        cs.streaks.visible = true;
        if (this.overlay) this.overlay.classList.remove('visible');
      }
      g.controls.target.lerp(new THREE.Vector3(pp.x, pp.y + 1.2, pp.z), Math.min(1, delta * 4));
      g.controls.update();
      return;
    }

    if (cs.phase === 'fall') {
      const fallDur = 3.4;
      const u = Math.min(1, cs.t / fallDur);
      const y = cs.landY + 30 * (1 - u * u);
      pp.set(
        cs.landX + Math.sin(cs.t * 3.0) * 0.35 * (1 - u),
        y,
        cs.landZ + Math.cos(cs.t * 2.6) * 0.35 * (1 - u)
      );

      // Gentle dive posture + spinning spiral eyes
      g.playerGroup.rotation.x = 0.72 * (1 - u * 0.85);
      g.playerGroup.rotation.z = Math.sin(cs.t * 4.2) * 0.2 * (1 - u);
      g.playerGroup.rotation.y = Math.PI + Math.sin(cs.t * 2.2) * 0.32;
      if (this._spirals) {
        this._spirals.forEach(s => { s.mesh.rotation.z += delta * 8.5 * s.dir; });
      }

      cs.streaks.position.copy(pp);
      cs.streaks.children.forEach((ln, i) => {
        ln.position.y = ((cs.t * 14 + i * 1.1) % 8) - 4;
      });

      const camTarget = new THREE.Vector3(pp.x, pp.y + 1.15, pp.z);
      g.camera.position.set(pp.x + 1.9, pp.y + 2.4, pp.z - 4.6);
      g.controls.target.copy(camTarget);
      g.controls.update();

      if (u >= 1) {
        g.scene.remove(cs.streaks);
        this.setSpiralEyes(false);
        pp.set(cs.landX, cs.landY + 0.05, cs.landZ);
        g.playerGroup.rotation.set(0, Math.PI, 0);
        g.playerVelY = 0;
        g.fx.burst(pp.clone().add(new THREE.Vector3(0, 0.6, 0)), [new THREE.Color(1.6, 0.8, 2.6), new THREE.Color(2.4, 1.4, 2.2)], 65, { speed: 6, up: 4, size: 0.45, gravity: 3 });
        sfx.collect();
        cs.phase = 'lookaround';
        cs.t = 0;
        cs.walkStart = pp.clone();
        cs.walkEnd = new THREE.Vector3(cs.landX, forestHeight(cs.landX, cs.landZ - 9.0), cs.landZ - 9.0);
        g.camera.position.set(pp.x + 3.2, pp.y + 2.6, pp.z + 5.6);
        g.controls.target.set(pp.x, pp.y + 1.4, pp.z - 1.0);
        g.showToast('🌲 Du bist im Zauberwald gelandet …', 3200);
      }
      return;
    }

    if (cs.phase === 'lookaround') {
      const walkDur = 4.0;  // 4 full seconds of genuine animated walking into the forest!
      const lookDur = 4.4;  // 4.4 seconds of slow head-only look-around, subtle eye widening & face zoom
      const totalDur = walkDur + lookDur;
      const rig = g.playerRig;

      if (cs.t < walkDur) {
        const wu = cs.t / walkDur;
        this.cutsceneWalking = true;
        pp.lerpVectors(cs.walkStart, cs.walkEnd, wu);
        pp.y = forestHeight(pp.x, pp.z) + 0.05;
        g.playerGroup.rotation.set(0, Math.PI, 0);

        // Calm, steady side-behind camera gliding alongside her walk
        const walkCam = new THREE.Vector3(pp.x + 3.1, pp.y + 2.45, pp.z + 4.8);
        const walkTarget = new THREE.Vector3(pp.x, pp.y + 1.4, pp.z - 1.2);
        g.camera.position.lerp(walkCam, Math.min(1, delta * 2.2));
        g.controls.target.lerp(walkTarget, Math.min(1, delta * 3.0));
        g.controls.update();
      } else {
        this.cutsceneWalking = false;
        g.playerGroup.rotation.set(0, Math.PI, 0);
        const lu = Math.min(1, (cs.t - walkDur) / lookDur);

        // Body stays still — ONLY her head slowly explores left, up-right, then spots Morvanta's Arena!
        if (rig && rig.head) {
          let hy = 0;
          let hx = 0;
          let hz = 0;
          if (lu < 0.32) {
            const a = easeInOut(lu / 0.32);
            hy = Math.sin(a * Math.PI) * 0.56;
            hx = -Math.sin(a * Math.PI) * 0.08;
            hz = Math.sin(a * Math.PI) * 0.06;
          } else if (lu < 0.64) {
            const a = easeInOut((lu - 0.32) / 0.32);
            hy = -Math.sin(a * Math.PI) * 0.54;
            hx = -Math.sin(a * Math.PI) * 0.10;
            hz = -Math.sin(a * Math.PI) * 0.06;
          } else {
            const a = easeInOut((lu - 0.64) / 0.36);
            hy = a * 0.52;
            hx = -a * 0.11;
          }
          rig.head.rotation.set(hx, hy, hz);
        }

        // Gentle blink, then subtle, natural eye-widening as she notices the Arena
        if (rig && rig.eyes) {
          let sx = 1.0;
          let sy = 1.0;
          if (lu > 0.12 && lu < 0.21) {
            const bu = (lu - 0.12) / 0.09;
            sy = Math.max(0.08, Math.abs(Math.cos(bu * Math.PI)));
          } else if (lu > 0.68) {
            const wu = easeInOut(Math.min(1, (lu - 0.68) / 0.28));
            sx = 1 + wu * 0.13;
            sy = 1 + wu * 0.16;
          }
          rig.eyes.forEach(e => e.scale.set(sx, sy, 1));
        }

        // Slow, gentle zoom in toward her face so you clearly see her head turning & eyes widening
        const zoomIn = easeInOut(Math.min(1, lu * 1.15));
        const faceCam = new THREE.Vector3(
          pp.x - 0.85 - zoomIn * 0.25,
          pp.y + 1.75 - zoomIn * 0.08,
          pp.z - (3.4 - zoomIn * 1.25)
        );
        const faceTarget = new THREE.Vector3(pp.x, pp.y + 1.52, pp.z);
        g.camera.position.lerp(faceCam, Math.min(1, delta * 1.8));
        g.controls.target.lerp(faceTarget, Math.min(1, delta * 2.5));
        g.controls.update();
      }

      if (cs.t >= totalDur) {
        if (rig && rig.eyes) rig.eyes.forEach(e => e.scale.set(1, 1, 1));
        if (rig && rig.head) rig.head.rotation.set(0, 0, 0);
        cs.phase = 'arena_pan';
        cs.t = 0;
        cs.camFrom = g.camera.position.clone();
        cs.targetFrom = g.controls.target.clone();
        cs.arenaY = forestHeight(FOREST_ARENA.x, FOREST_ARENA.z);
        sfx.magicSkill(2);
        g.showToast('🦋 Morvantas Lichtung – Die Zauberwald-Arena!', 4200);
      }
      return;
    }

    if (cs.phase === 'arena_pan') {
      const dur = 5.4; // Slow, calm, cinematic pan to the Arena and smoothly back
      const u = Math.min(1, cs.t / dur);
      const arenaCenter = new THREE.Vector3(FOREST_ARENA.x, cs.arenaY + 2.4, FOREST_ARENA.z);
      const returnCam = new THREE.Vector3(pp.x, pp.y + 5.5, pp.z + 10);
      const returnTarget = new THREE.Vector3(pp.x, pp.y + 1.6, pp.z);

      if (u < 0.74) {
        const su = u / 0.74;
        const ease = easeInOut(su);
        const driftAng = 0.55 + su * 0.45;
        const arenaCam = new THREE.Vector3(
          FOREST_ARENA.x + Math.sin(driftAng) * 27,
          cs.arenaY + 14.0,
          FOREST_ARENA.z + Math.cos(driftAng) * 27
        );
        g.camera.position.lerpVectors(cs.camFrom, arenaCam, ease);
        g.controls.target.lerpVectors(cs.targetFrom, arenaCenter, ease);
        cs.holdCam = g.camera.position.clone();
        cs.holdTarget = g.controls.target.clone();
      } else {
        const ru = easeInOut((u - 0.74) / 0.26);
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
    if (!this.inForest) {
      const d = Math.hypot(pp.x - this.portal.x, pp.z - this.portal.z);
      if (d > 4) return null;
      return this.unlocked
        ? { dist: d, label: '🌀 In den Zauberwald reisen', action: () => this.travel(true) }
        : { dist: d, label: '🔒 Portal (🗝️ Zauberwald-Schlüssel benötigt)', action: () => this.game.showToast('🔒 Du brauchst den 🗝️ Zauberwald-Schlüssel! Baue den großen Schneemann im Schneeland, um ihn zu bekommen.', 5000) };
    }
    const dr = Math.hypot(pp.x - this.returnGate.x, pp.z - this.returnGate.z);
    if (dr < 4) return { dist: dr, label: '🌀 Zurück ins Himmelsgebirge', action: () => this.travel(false) };
    const dg = Math.hypot(pp.x - this.guideSpot.x, pp.z - this.guideSpot.z);
    if (dg < 3.2) return { dist: dg, label: '💬 Mit der Waldeule sprechen', action: () => this.talkGuide() };
    return null;
  }

  talkGuide() {
    this.guideLine = (this.guideLine + 1) % this.guideLines.length;
    const npcs = this.game.npcs;
    npcs.dialogName.textContent = 'Waldeule';
    npcs.dialogText.textContent = this.guideLines[this.guideLine];
    npcs.dialogMore.textContent = 'F: weiter';
    npcs.dialog.classList.add('open');
    clearTimeout(this.guideTimer);
    this.guideTimer = setTimeout(() => npcs.dialog.classList.remove('open'), 7000);
  }

  getTargets() {
    const out = this.stones
      .map((s, i) => ({ s, i }))
      .filter(o => !this.state.stones.includes(o.i))
      .map(o => ({ id: `moonstone:${o.i}`, icon: '💠', label: 'Mondstein', x: o.s.x, z: o.s.z }));
    if (!this.state.heart && this.state.stones.length >= STONES) out.push({ id: 'heart', icon: '💜', label: 'Herz des Waldes', x: FOREST.x, z: FOREST.z });
    out.push(...this.game.morvanta.getTargets());
    out.push({ id: 'returngate', icon: '🌀', label: 'Rückweg', x: this.returnGate.x, z: this.returnGate.z, noLabel: true });
    return out;
  }

  // ---------- Twilight atmosphere (runs after day/night and weather) ----------
  applyAtmosphere() {
    if (!this.inForest) return;
    const g = this.game;
    g.scene.fog.color.setRGB(0.16, 0.1, 0.28);
    g.scene.fog.density = 0.022;
    g.scene.background.setRGB(0.12, 0.07, 0.22);
    const sky = g.skyDome.material.uniforms;
    sky.uZenith.value.setRGB(0.05, 0.03, 0.14);
    sky.uHorizon.value.setRGB(0.22, 0.1, 0.32);
    sky.uNight.value = 1;
    g.sunLight.intensity = 0.35;
    g.sunLight.color.setRGB(0.7, 0.6, 1.0);
    g.hemiLight.intensity = 0.55;
    g.hemiLight.color.setRGB(0.6, 0.5, 1.0);
  }

  // ---------- Per frame ----------
  update(delta) {
    const g = this.game;
    const t = g.clock.elapsedTime;
    if (Math.floor(t * 2) !== this._tick) { this._tick = Math.floor(t * 2); this.checkUnlock(); }
    const on = this.unlocked ? 1 : 0;
    this.gate.swirlMat.uniforms.uOn.value += (on - this.gate.swirlMat.uniforms.uOn.value) * Math.min(1, delta * 2);
    this.gate.swirlMat.uniforms.uTime.value = t;
    this.gate.light.intensity = on * 1.6;
    this.returnGate.swirlMat.uniforms.uTime.value = t;

    // Run the dramatic claw-grab & spiral-eye sky-fall cutscene if active
    if (this.cutscene) this.updatePortalCutscene(delta);

    // being in the forest area (portal, or a saved game) is what counts
    this.inForest = inForestArea(g.playerGroup.position.x);
    sfx.zone = this.inForest ? 'forest' : null;
    // the forest is only drawn while you are in it
    this.root.visible = this.inForest;
    this.returnGate.group.visible = this.inForest;
    if (!this.inForest) return;

    const pp = g.playerGroup.position;
    // floating lights
    const arr = this.motes.geometry.attributes.position.array;
    this.moteBase.forEach((m, i) => {
      arr[i * 3] = m.x + Math.sin(t * 0.4 + m.ph) * 1.5;
      arr[i * 3 + 1] = m.y + Math.sin(t * 0.9 + m.ph * 2) * 0.6;
      arr[i * 3 + 2] = m.z + Math.cos(t * 0.35 + m.ph) * 1.5;
    });
    this.motes.geometry.attributes.position.needsUpdate = true;

    // guide owl
    animateCritter(this.guide, t, 3);
    blinkFace(this.guide.userData.face, t);

    // Flowing pink-gold river shimmer
    if (this.riverTex) {
      this.riverTex.offset.y = (t * 0.22) % 1;
    }

    // Floating fairy ring crystal, moon fountain gem & drifting fairy lanterns
    if (this.fairyGem) {
      this.fairyGem.rotation.y = t * 0.9;
      this.fairyGem.position.y = forestHeight(FOREST_FAIRY_RING.x, FOREST_FAIRY_RING.z) + 2.2 + Math.sin(t * 2.2) * 0.32;
    }
    if (this.moonFountainGem) {
      this.moonFountainGem.rotation.y = -t * 1.1;
      this.moonFountainGem.position.y = 3.2 + Math.sin(t * 2.0) * 0.25;
    }
    if (this.floatingOrbs) {
      this.floatingOrbs.forEach(o => {
        o.mesh.position.y = o.baseY + Math.sin(t * 1.5 + o.ph) * 0.45;
        o.mesh.rotation.y = t * 1.2 + o.ph;
      });
    }

    // Animated purple-pink-gold butterflies fluttering across the Enchanted Forest
    if (this.butterflies) {
      this.butterflies.forEach(b => {
        const a = t * b.speed + b.ph;
        const nx = b.cx + Math.cos(a) * b.rad;
        const nz = b.cz + Math.sin(a * 1.3) * b.rad * 0.75;
        const ny = b.cy + Math.sin(t * 2.1 + b.ph) * 0.65;
        const dx = nx - b.grp.position.x;
        const dz = nz - b.grp.position.z;
        b.grp.position.set(nx, ny, nz);
        if (dx * dx + dz * dz > 1e-6) b.grp.rotation.y = Math.atan2(dx, dz);
        const flap = Math.sin(t * b.flapSpeed + b.ph) * 0.95;
        b.wingR.rotation.z = flap;
        b.wingL.rotation.z = -flap;
      });
    }

    // moonstones
    this.stones.forEach((s, i) => {
      if (this.state.stones.includes(i)) return;
      s.gem.rotation.y += delta * 1.5;
      s.gem.position.y = 1.4 + Math.sin(t * 2 + i) * 0.15;
      if (Math.hypot(pp.x - s.x, pp.z - s.z) < 1.8) {
        this.state.stones.push(i);
        this.save();
        this.refreshStones();
        sfx.collect();
        g.fx.burst(new THREE.Vector3(s.x, s.y + 1.4, s.z), [new THREE.Color(0.8, 1.6, 2.6)], 40, { speed: 4, up: 3, size: 0.4, gravity: 3 });
        g.showToast(`💠 Mondstein gefunden (${this.state.stones.length}/${STONES})${this.state.stones.length === STONES ? ' – bring sie zum Herz des Waldes in der Mitte!' : ''}`, 4500);
        g.inventory.addCoins(15, 'Mondstein');
      }
    });

    // the heart awakens when all stones are brought to it
    if (!this.state.heart && this.state.stones.length >= STONES && Math.hypot(pp.x - FOREST.x, pp.z - FOREST.z) < 6) {
      this.state.heart = true;
      this.save();
      this.awakenVisual();
      const c = new THREE.Vector3(FOREST.x, forestHeight(FOREST.x, FOREST.z) + 9, FOREST.z);
      g.fx.flash(c, new THREE.Color(1.8, 1.2, 2.8), 14, 1.2);
      g.fx.burst(c, [new THREE.Color(1.6, 0.8, 2.6), new THREE.Color(2.4, 1.6, 2.6), new THREE.Color(0.8, 1.6, 2.6)], 160, { speed: 10, up: 5, size: 0.55, life: 1.6, gravity: 2 });
      sfx.victory();
      g.showToast('💜 Das Herz des Waldes ist erwacht! Du hast alle Geheimnisse der Galaxy Sisters gelüftet. 🌟', 9000);
      g.progression.addXp(300, 'Herz des Waldes');
      g.inventory.addCoins(100, 'Herz des Waldes');
    }
    this.heart.rotation.y += delta * (this.state.heart ? 0.3 : 0.05);
  }
}

function mulberry(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function labelTex(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(58, 35, 80, 0.92)';
  ctx.beginPath();
  ctx.roundRect(4, 6, 248, 52, 14);
  ctx.fill();
  ctx.fillStyle = '#f3e8ff';
  ctx.font = '800 30px "Segoe UI", "Segoe UI Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
