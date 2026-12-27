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

export const FOREST = { x: 600, z: 0, r: 64 };
// Morvanta's clearing: a big, flat, magical arena in the west of the forest
export const FOREST_ARENA = { x: FOREST.x - 24, z: FOREST.z - 22, r: 22 };
// a quiet clearing next to the arena where Lilli the bunny waits
export const LILLI_SPOT = { x: FOREST_ARENA.x + 4, z: FOREST_ARENA.z + FOREST_ARENA.r + 5 };
// the star portal to the fourth world appears here once Morvanta is beaten (see castle.js)
export const CASTLE_PORTAL = { x: FOREST.x, z: FOREST.z - 14 };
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
  // Morvanta's arena is levelled flat
  const ad = Math.hypot(x - FOREST_ARENA.x, z - FOREST_ARENA.z);
  if (ad < FOREST_ARENA.r + 7) h += (ARENA_FLOOR - h) * (1 - smoothstep(FOREST_ARENA.r + 1, FOREST_ARENA.r + 7, ad));
  h += smoothstep(FOREST.r - 6, FOREST.r + 10, r) * 16; // the forest sits in a bowl of mossy hills
  return h;
}

// keeps trees and mushrooms out of the arena and Lilli's clearing
function inClearing(x, z, pad = 0) {
  return Math.hypot(x - FOREST_ARENA.x, z - FOREST_ARENA.z) < FOREST_ARENA.r + 3 + pad ||
    Math.hypot(x - LILLI_SPOT.x, z - LILLI_SPOT.z) < 4 + pad ||
    Math.hypot(x - CASTLE_PORTAL.x, z - CASTLE_PORTAL.z) < 4 + pad;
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
    const size = 180;
    const geo = new THREE.PlaneGeometry(size, size, 120, 120);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const moss = new THREE.Color(0x3d5a4a);
    const violet = new THREE.Color(0x4a3a6e);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + FOREST.x;
      const z = pos.getZ(i) + FOREST.z;
      pos.setY(i, forestHeight(x, z));
      tmp.copy(moss).lerp(violet, smoothstep(-0.4, 0.6, simplex2(x * 0.05, z * 0.05)));
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    ground.position.set(FOREST.x, 0, FOREST.z);
    ground.receiveShadow = true;
    root.add(ground);

    // trees: purple, pink and blue, softly glowing
    const palettes = [
      [0x9d4edd, 0xb565d8, 0xc77dff],
      [0xff7eb6, 0xff9ecf, 0xf72585],
      [0x4cc9f0, 0x4895ef, 0x7fd8ff]
    ];
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x3a2350, flatShading: true });
    const rng = mulberry(77);
    this.treeSpots = [];
    for (let i = 0; i < 400 && this.treeSpots.length < 70; i++) {
      const a = rng() * Math.PI * 2;
      const r = 8 + rng() * (FOREST.r - 10);
      const x = FOREST.x + Math.cos(a) * r;
      const z = FOREST.z + Math.sin(a) * r;
      if (this.treeSpots.some(t => Math.hypot(t.x - x, t.z - z) < 5.5)) continue;
      if (Math.hypot(x - FOREST.x, z - (FOREST.z + 40)) < 7) continue; // keep the arrival clearing open
      if (inClearing(x, z, 2)) continue;
      this.treeSpots.push({ x, z, p: palettes[i % 3], h: 4 + rng() * 3, s: 0.8 + rng() * 0.6 });
    }
    const forestGroup = new THREE.Group();
    this.treeSpots.forEach(t => {
      const y = forestHeight(t.x, t.z);
      const tree = new THREE.Group();
      tree.position.set(t.x, y, t.z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * t.s, 0.6 * t.s, t.h, 7), trunkMat);
      trunk.position.y = t.h / 2;
      tree.add(trunk);
      const mats = t.p.map(c => {
        const m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.28, flatShading: true });
        m.userData.noNightGlow = true;
        return m;
      });
      const cr = 2.6 * t.s;
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(cr, 1), mats[0]);
      core.position.y = t.h + cr * 0.6;
      tree.add(core);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(cr * 0.55, 1), mats[1 + (k % 2)]);
        puff.position.set(Math.cos(a) * cr * 0.75, t.h + cr * 0.5 + (k % 2) * 0.5, Math.sin(a) * cr * 0.75);
        tree.add(puff);
      }
      forestGroup.add(tree);
      g.colliders.push({ type: 'cylinder', x: t.x, z: t.z, radius: 0.6 * t.s, minY: y - 1, maxY: y + t.h });
    });
    // trees and mushrooms are static: merge them into a few draw calls
    const statics = forestGroup;

    // glowing mushrooms
    const mushMat = [0x7dffb0, 0xff9ecf, 0x9fd8ff].map(c => {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6) });
      m.userData.noNightGlow = true;
      return m;
    });
    for (let i = 0; i < 60; i++) {
      const a = rng() * Math.PI * 2;
      const r = 4 + rng() * (FOREST.r - 8);
      const x = FOREST.x + Math.cos(a) * r;
      const z = FOREST.z + Math.sin(a) * r;
      if (inClearing(x, z)) continue;
      const y = forestHeight(x, z);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), mushMat[i % 3]);
      cap.position.set(x, y + 0.35, z);
      statics.add(cap);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.35, 6), trunkMat);
      stem.position.set(x, y + 0.17, z);
      statics.add(stem);
    }

    root.add(bakeStaticGroup(statics));

    // floating lights
    const motes = 260;
    const mp = new Float32Array(motes * 3);
    this.moteBase = [];
    for (let i = 0; i < motes; i++) {
      const a = rng() * Math.PI * 2;
      const r = rng() * FOREST.r;
      const x = FOREST.x + Math.cos(a) * r;
      const z = FOREST.z + Math.sin(a) * r;
      this.moteBase.push({ x, z, y: forestHeight(x, z) + 1 + rng() * 6, ph: rng() * 10 });
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    this.motes = new THREE.Points(mg, new THREE.PointsMaterial({ map: createSoftSpriteTexture(), color: new THREE.Color(1.4, 1.0, 2.2), size: 0.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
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

    if (cs.phase === 'grab') {
      const fingers = cs.claw.userData.fingers;
      const wraps = cs.claw.userData.wrapSegments || [];
      if (cs.t < 0.65) {
        // 1a. Giant claw & wrapping arm lunge out of the portal toward the player
        const u = Math.min(1, cs.t / 0.65);
        const ease = 1 - Math.pow(1 - u, 3);
        const targetPos = cs.playerStart.clone().add(new THREE.Vector3(0, 1.0, 0));
        cs.claw.position.lerpVectors(cs.portalPos, targetPos, ease * 0.92);
        cs.claw.lookAt(targetPos);
        fingers.forEach(f => { f.pivot.rotation.x = -0.35; });
        wraps.forEach(w => { w.pivot.rotation.y = w.side * -0.9; w.pivot.scale.setScalar(0.75 + u * 0.25); });
      } else if (cs.t < 1.15) {
        // 1b. Both the 5 claw fingers AND the curving shadow-arm wrap tightly around the sister!
        const u = (cs.t - 0.65) / 0.5;
        const ease = u * u * (3 - 2 * u);
        fingers.forEach(f => { f.pivot.rotation.x = -0.35 + ease * 1.25; });
        wraps.forEach(w => { w.pivot.rotation.y = w.side * (-0.9 + ease * 1.35); w.pivot.scale.setScalar(1.0); });
        if (!cs.snapped && u > 0.35) {
          cs.snapped = true;
          g.fx.burst(pp.clone().add(new THREE.Vector3(0, 1, 0)), [new THREE.Color(1.8, 0.6, 2.6)], 36, { speed: 5, up: 2, size: 0.4, gravity: 1 });
          sfx.collect();
        }
      } else if (cs.t < 1.75) {
        // 1c. Wrapped tightly in the arm & claw, the sister is yanked straight into the portal vortex!
        const u = (cs.t - 1.15) / 0.6;
        const ease = u * u;
        pp.lerpVectors(cs.playerStart, cs.portalPos, ease);
        cs.claw.position.copy(pp).add(new THREE.Vector3(0, 0.95, 0));
        g.playerGroup.rotation.y += delta * 9;
        g.playerGroup.rotation.x = ease * 0.65;
        if (u > 0.72 && this.overlay) {
          const d = this.overlay.querySelector('div');
          if (d) d.textContent = '🌀 …';
          this.overlay.classList.add('visible');
        }
      } else {
        // Transition into Part 2: high in the sky over the Enchanted Forest with spiral eyes!
        g.scene.remove(cs.claw);
        this.inForest = true;
        sfx.zone = 'forest';
        this.root.visible = true;
        this.returnGate.group.visible = true;
        cs.phase = 'fall';
        cs.t = 0;
        pp.set(cs.landX, cs.landY + 34, cs.landZ);
        g.playerGroup.rotation.set(0.75, 0, 0);
        this.setSpiralEyes(true);
        cs.streaks.visible = true;
        if (this.overlay) this.overlay.classList.remove('visible');
      }
      g.controls.target.set(pp.x, pp.y + 1.2, pp.z);
      return;
    }

    if (cs.phase === 'fall') {
      const fallDur = 2.35;
      const u = Math.min(1, cs.t / fallDur);
      const y = cs.landY + 34 * (1 - u * u);
      pp.set(
        cs.landX + Math.sin(cs.t * 4.5) * 0.45 * (1 - u),
        y,
        cs.landZ + Math.cos(cs.t * 3.8) * 0.45 * (1 - u)
      );

      // Cute tumbling dive posture + spinning spiral eyes!
      g.playerGroup.rotation.x = 0.85 * (1 - u * 0.85);
      g.playerGroup.rotation.z = Math.sin(cs.t * 7) * 0.28 * (1 - u);
      g.playerGroup.rotation.y = Math.PI + Math.sin(cs.t * 3.2) * 0.45;
      if (this._spirals) {
        this._spirals.forEach(s => { s.mesh.rotation.z += delta * 11 * s.dir; });
      }

      // Wind streaks rushing past upward
      cs.streaks.position.copy(pp);
      cs.streaks.children.forEach((ln, i) => {
        ln.position.y = ((cs.t * 18 + i * 1.1) % 8) - 4;
      });

      // Dynamic camera positioned slightly in front & above so you see her spiral eyes AND the forest below!
      const camTarget = new THREE.Vector3(pp.x, pp.y + 1.1, pp.z);
      g.camera.position.set(pp.x + 1.8, pp.y + 2.6, pp.z - 4.8);
      if (g.cameraDesired) g.cameraDesired.copy(g.camera.position);
      g.prevPlayerPos = pp.clone();
      g.controls.target.copy(camTarget);
      g.controls.update();

      if (u >= 1) {
        // Touchdown in the Zauberwald -> transition directly into Part 3 (walk in & look around)!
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
        cs.walkEnd = new THREE.Vector3(cs.landX, forestHeight(cs.landX, cs.landZ - 5.5), cs.landZ - 5.5);
        g.showToast('🌲 Du bist im Zauberwald gelandet …', 2600);
      }
      return;
    }

    if (cs.phase === 'lookaround') {
      const dur = 3.1;
      const u = Math.min(1, cs.t / dur);
      const rig = g.playerRig;

      if (u < 0.46) {
        // 0..0.46: Real animated walking into the glowing forest (not sliding!)
        const wu = u / 0.46;
        pp.lerpVectors(cs.walkStart, cs.walkEnd, wu);
        pp.y = forestHeight(pp.x, pp.z) + 0.05;
        g.playerGroup.rotation.set(0, Math.PI, 0);
        if (rig) rig.update(delta, { moving: true, grounded: true, swimming: false, velY: 0, downed: false });
      } else {
        // 0.46..1.0: Body stays still, ONLY the head gently looks left -> right -> blinks -> eyes widen in awe at the Arena!
        g.playerGroup.rotation.set(0, Math.PI, 0);
        if (rig) rig.update(delta, { moving: false, grounded: true, swimming: false, velY: 0, downed: false });

        const lu = (u - 0.46) / 0.54;
        if (rig && rig.head) {
          if (lu < 0.34) {
            // Look gently left
            const a = lu / 0.34;
            rig.head.rotation.y = Math.sin(a * Math.PI) * 0.62;
            rig.head.rotation.z = Math.sin(a * Math.PI) * 0.08;
          } else if (lu < 0.66) {
            // Look gently right
            const a = (lu - 0.34) / 0.32;
            rig.head.rotation.y = -Math.sin(a * Math.PI) * 0.62;
            rig.head.rotation.z = -Math.sin(a * Math.PI) * 0.08;
          } else {
            // Turn head toward Morvanta's Arena (west / left of forward) & perk up in awe!
            const a = (lu - 0.66) / 0.34;
            const ease = a * a * (3 - 2 * a);
            rig.head.rotation.y = ease * 0.58;
            rig.head.rotation.x = -ease * 0.14;
            rig.head.rotation.z = 0;
          }
        }

        // Cute blink right after stopping, then eyes widen in amazement when spotting the Arena!
        if (rig && rig.eyes) {
          let sy = 1.0;
          let sx = 1.0;
          if (lu > 0.06 && lu < 0.16) {
            // Crisp blink
            const bu = (lu - 0.06) / 0.10;
            sy = Math.max(0.08, Math.abs(Math.cos(bu * Math.PI)));
          } else if (lu > 0.68) {
            // Eyes widen in wonder as she spots Morvanta's Arena!
            const wu = Math.min(1, (lu - 0.68) / 0.22);
            sx = 1 + wu * 0.26;
            sy = 1 + wu * 0.32;
          }
          rig.eyes.forEach(e => e.scale.set(sx, sy, 1));
        }
      }

      // Camera frames her face & head look-around clearly from front-side!
      const camGoal = u < 0.46
        ? new THREE.Vector3(pp.x + 2.8, pp.y + 2.3, pp.z + 4.8)
        : new THREE.Vector3(pp.x - 1.6, pp.y + 1.85, pp.z - 2.6);
      g.camera.position.lerp(camGoal, Math.min(1, delta * 4.5));
      if (g.cameraDesired) g.cameraDesired.copy(g.camera.position);
      g.prevPlayerPos = pp.clone();
      g.controls.target.lerp(new THREE.Vector3(pp.x, pp.y + 1.45, pp.z), Math.min(1, delta * 5.5));
      g.controls.update();

      if (u >= 1) {
        if (rig && rig.eyes) rig.eyes.forEach(e => e.scale.set(1, 1, 1));
        if (rig && rig.head) rig.head.rotation.set(0, 0, 0);
        cs.phase = 'arena_pan';
        cs.t = 0;
        cs.camFrom = g.camera.position.clone();
        cs.targetFrom = g.controls.target.clone();
        cs.arenaY = forestHeight(FOREST_ARENA.x, FOREST_ARENA.z);
        sfx.magicSkill(2);
        g.showToast('🦋 Morvantas Lichtung – Die Zauberwald-Arena!', 3400);
      }
      return;
    }

    if (cs.phase === 'arena_pan') {
      const dur = 3.2;
      const u = Math.min(1, cs.t / dur);
      const arenaCenter = new THREE.Vector3(FOREST_ARENA.x, cs.arenaY + 2.5, FOREST_ARENA.z);
      const returnCam = new THREE.Vector3(pp.x, pp.y + 5.5, pp.z + 10);
      const returnTarget = new THREE.Vector3(pp.x, pp.y + 1.6, pp.z);

      if (u < 0.72) {
        // Sweep dramatically over the glowing trees to showcase the Enchanted Forest Arena!
        const su = u / 0.72;
        const ease = su < 0.5 ? 2 * su * su : 1 - Math.pow(-2 * su + 2, 2) / 2;
        const orbitAng = 0.4 + su * 1.15;
        const arenaCam = new THREE.Vector3(
          FOREST_ARENA.x + Math.sin(orbitAng) * 26,
          cs.arenaY + 14.5,
          FOREST_ARENA.z + Math.cos(orbitAng) * 26
        );
        g.camera.position.lerpVectors(cs.camFrom, arenaCam, Math.min(1, ease * 1.35));
        g.controls.target.lerpVectors(cs.targetFrom, arenaCenter, Math.min(1, ease * 1.35));
      } else {
        // Glide smoothly back behind your sister
        const ru = (u - 0.72) / 0.28;
        const ease = ru * ru * (3 - 2 * ru);
        g.camera.position.lerp(returnCam, Math.min(1, delta * 5 + ease * 0.25));
        g.controls.target.lerp(returnTarget, Math.min(1, delta * 5 + ease * 0.25));
      }
      if (g.cameraDesired) g.cameraDesired.copy(g.camera.position);
      g.prevPlayerPos = pp.clone();
      g.controls.update();

      if (u >= 1) {
        g.camera.position.copy(returnCam);
        if (g.cameraDesired) g.cameraDesired.copy(returnCam);
        g.prevPlayerPos = pp.clone();
        g.controls.target.copy(returnTarget);
        g.controls.update();
        g.playerIsMoving = false;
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
