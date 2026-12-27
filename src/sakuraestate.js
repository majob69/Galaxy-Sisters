// ==========================================
// SAKURA ESTATE: a spacious flat building terrace directly behind (south of)
// Sakura Mountain, guarded by a grand stone-and-sakura entrance wall & gate.
// Features:
//  - One LARGE central building plot requiring lots of materials to construct
//    the grand walk-in 2-story "Sternenvilla" (Star Villa).
//  - Full freedom to place furniture anywhere on the estate & inside the villa.
//  - Two small side building plots where you can build raised flowerbeds and
//    breed/grow 5 varieties of rare glowing flowers!
// ==========================================
import * as THREE from 'three';
import { ITEMS } from './inventory.js';
import { sfx } from './game/shared.js';
import { SAKURA_MOUNTAIN } from './sakuramountain.js';

const STORAGE_KEY = 'gs-sakura-estate-v1';

export const SAKURA_ESTATE = {
  x: SAKURA_MOUNTAIN.x, // -4
  z: 144,
  halfW: 36,
  halfD: 32,
  floorY: 14.0,
  gateZ: 107.5
};

export const VILLA_COST = {
  wood: 30,
  stone: 25,
  glass: 12,
  iron: 10,
  gold: 8,
  cloth: 10,
  rope: 8,
  lamp: 4
};

const BED_COST = { wood: 4, stone: 3 };

const RARE_FLOWERS = [
  { id: 'star_sakura', name: 'Sternen-Sakura', icon: '🌸', col: 0xff85c0, glow: 0xff4d94, reward: 22, growSec: 22 },
  { id: 'moon_orchid', name: 'Mond-Orchidee', icon: '🌙', col: 0x99d6ff, glow: 0x4cc9f0, reward: 26, growSec: 26 },
  { id: 'sun_lotus', name: 'Sonnen-Lotus', icon: '☀️', col: 0xffd166, glow: 0xff9e00, reward: 30, growSec: 28 },
  { id: 'crystal_rose', name: 'Kristall-Rose', icon: '💎', col: 0x72efdd, glow: 0x48bfe3, reward: 35, growSec: 32 },
  { id: 'galaxy_lily', name: 'Galaxie-Lilie', icon: '✨', col: 0xd896ff, glow: 0x9d4edd, reward: 45, growSec: 36 }
];

export function inSakuraEstate(x, z) {
  const e = SAKURA_ESTATE;
  // Connecting walkway from Sakura plaza (z = 100..112) + full flat estate behind the gate
  if (z >= 99 && z <= e.gateZ + 5 && Math.abs(x - e.x) <= 10) return true;
  return Math.abs(x - e.x) <= e.halfW && z >= e.gateZ && z <= e.z + e.halfD;
}

export function sakuraEstateHeight() {
  return SAKURA_ESTATE.floorY;
}

function makeSignTex(title, subtitle, bg = '#fff4fa', border = '#ff6fae', fg = '#6b1d4c') {
  const c = document.createElement('canvas');
  c.width = 448;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(6, 6, 436, 100, 20);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = '800 32px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 224, 42);
  ctx.font = '600 20px "Segoe UI", sans-serif';
  ctx.globalAlpha = 0.85;
  ctx.fillText(subtitle, 224, 78);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function meadowTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8ad68a';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 5 === 0 ? 'rgba(255, 190, 220, 0.45)' : (i % 2 === 0 ? 'rgba(116, 198, 116, 0.55)' : 'rgba(164, 230, 145, 0.5)');
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

export class SakuraEstate {
  constructor(game) {
    this.game = game;
    this.state = this.load();
    this.villaPos = { x: SAKURA_ESTATE.x, z: 144 };
    this.bedDefs = [
      { id: 0, x: SAKURA_ESTATE.x - 22, z: 138, name: 'Blumenbeet West' },
      { id: 1, x: SAKURA_ESTATE.x + 22, z: 138, name: 'Blumenbeet Ost' }
    ];
    this.villaPlotGroup = null;
    this.villaGroup = null;
    this.villaStar = null;
    this.villaRoof = null;
    this.villaWalls = [];
    this.villaInside = false;
    this.bedGroups = [];
    this.openModalMode = null;

    this.buildTerrainAndPaths();
    this.buildWallAndGate();
    this.buildVillaPlot();
    if (this.state.villaBuilt) this.buildSternenvilla(true);
    this.buildFlowerBedPlots();
    this.buildUI();
  }

  load() {
    const fresh = {
      villaBuilt: false,
      delivered: {},
      beds: [
        { built: false, flowerId: null, plantedAt: 0, watered: false },
        { built: false, flowerId: null, plantedAt: 0, watered: false }
      ],
      bredTypes: []
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          villaBuilt: !!p.villaBuilt,
          delivered: p.delivered && typeof p.delivered === 'object' ? p.delivered : {},
          beds: [0, 1].map(i => ({
            built: !!(p.beds && p.beds[i] && p.beds[i].built),
            flowerId: (p.beds && p.beds[i] && p.beds[i].flowerId) || null,
            plantedAt: Number(p.beds && p.beds[i] && p.beds[i].plantedAt) || 0,
            watered: !!(p.beds && p.beds[i] && p.beds[i].watered)
          })),
          bredTypes: Array.isArray(p.bredTypes) ? p.bredTypes : []
        };
      }
    } catch (e) { /* ignore */ }
    return fresh;
  }

  save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); } catch (e) { /* ignore */ }
  }

  // ---------- 1. Flat terrace behind Sakura Mountain + pink stone walkway ----------
  buildTerrainAndPaths() {
    const g = this.game;
    const e = SAKURA_ESTATE;
    const y = e.floorY;

    // Wide flat meadow terrace behind Sakura Mountain (seamlessly meets mountain plateau at y=14)
    const groundMat = new THREE.MeshLambertMaterial({ map: meadowTex() });
    const skirtMat = new THREE.MeshLambertMaterial({ color: 0x7b6a8a, flatShading: true });
    const terrace = new THREE.Mesh(
      new THREE.BoxGeometry(e.halfW * 2 + 4, 14, e.halfD * 2 + 8),
      [skirtMat, skirtMat, groundMat, skirtMat, skirtMat, skirtMat]
    );
    terrace.position.set(e.x, y - 7.0, e.z + 1);
    terrace.receiveShadow = true;
    g.scene.add(terrace);

    // Connecting bridge-apron between Sakura summit plaza (z=100.5) and estate gate (z=107.5)
    const bridgeDeck = new THREE.Mesh(
      new THREE.BoxGeometry(14, 14, 14),
      [skirtMat, skirtMat, groundMat, skirtMat, skirtMat, skirtMat]
    );
    bridgeDeck.position.set(e.x, y - 7.0, 105.5);
    bridgeDeck.receiveShadow = true;
    g.scene.add(bridgeDeck);

    // Pink cobblestone pathway from the market plaza through the gate to the Sternenvilla & side flowerbeds
    const pinkStone = new THREE.MeshLambertMaterial({ color: 0xffb7d5 });
    const lightStone = new THREE.MeshLambertMaterial({ color: 0xffe6f2 });
    for (let z = 100.5; z <= 135; z += 1.9) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 1.55), Math.round(z) % 2 === 0 ? pinkStone : lightStone);
      slab.position.set(e.x, y + 0.04, z);
      slab.receiveShadow = true;
      g.scene.add(slab);
    }
    // Side paths to the two rare flowerbeds
    [-1, 1].forEach(dir => {
      for (let step = 1; step <= 9; step++) {
        const px = e.x + dir * (2.5 + step * 1.9);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 2.4), step % 2 === 0 ? pinkStone : lightStone);
        slab.position.set(px, y + 0.04, 129);
        slab.receiveShadow = true;
        g.scene.add(slab);
      }
    });

    // Decorative cherry blossom border trees around the outer edges of the estate
    const barkMat = new THREE.MeshLambertMaterial({ color: 0x5c3a2e, flatShading: true });
    const crownCols = [0xffb7d5, 0xff8ec2, 0xffd6ea];
    const crownMats = crownCols.map(c => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
    const rimSpots = [
      [e.x - 32, 118], [e.x + 32, 118], [e.x - 33, 138], [e.x + 33, 138],
      [e.x - 32, 158], [e.x + 32, 158], [e.x - 20, 171], [e.x, 172], [e.x + 20, 171]
    ];
    rimSpots.forEach(([tx, tz], i) => {
      const tr = new THREE.Group();
      tr.position.set(tx, y, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 4.4, 8), barkMat);
      trunk.position.y = 2.2;
      trunk.castShadow = true;
      tr.add(trunk);
      for (let k = 0; k < 3; k++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(2.1 - k * 0.25, 10, 8), crownMats[(i + k) % 3]);
        puff.scale.set(1.25, 0.78, 1.25);
        puff.position.set((k - 1) * 1.1, 4.6 + (k === 1 ? 0.7 : 0), (k % 2 - 0.5) * 0.9);
        tr.add(puff);
      }
      g.scene.add(tr);
      g.colliders.push({ type: 'cylinder', x: tx, z: tz, radius: 0.65, minY: y - 1, maxY: y + 5 });
    });
  }

  // ---------- 2. Estate Entrance Wall & Grand Gate with Labelled Sign ----------
  buildWallAndGate() {
    const g = this.game;
    const e = SAKURA_ESTATE;
    const y = e.floorY;
    const gz = e.gateZ;

    const marble = new THREE.MeshLambertMaterial({ color: 0xfff4fa, flatShading: true });
    const roseTrim = new THREE.MeshLambertMaterial({ color: 0xff8ec2, flatShading: true });
    const goldMat = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x775500, emissiveIntensity: 0.35 });
    const lampMat = new THREE.MeshLambertMaterial({ color: 0xffe4f2, emissive: 0xff6fae, emissiveIntensity: 1.0 });
    lampMat.userData.lantern = true;

    const gateHalfW = 3.4; // 6.8 m wide welcoming entrance
    const wallSpan = 30;

    // Left and right stone walls with pink coping & decorative pillars
    [-1, 1].forEach(side => {
      const segW = wallSpan - gateHalfW;
      const segCx = e.x + side * (gateHalfW + segW / 2);

      const wall = new THREE.Mesh(new THREE.BoxGeometry(segW, 2.8, 0.95), marble);
      wall.position.set(segCx, y + 1.4, gz);
      wall.castShadow = true;
      wall.receiveShadow = true;
      g.scene.add(wall);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(segW + 0.2, 0.28, 1.22), roseTrim);
      cap.position.set(segCx, y + 2.9, gz);
      g.scene.add(cap);

      // Pillars every 7m along the wall
      for (let px = gateHalfW + 6.5; px <= wallSpan; px += 7) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.45, 1.25), marble);
        pil.position.set(e.x + side * px, y + 1.72, gz);
        g.scene.add(pil);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), lampMat);
        orb.position.set(e.x + side * px, y + 3.72, gz);
        g.scene.add(orb);
      }

      // Solid collider along the wall (walk through the gate, not through the wall)
      for (let cx = gateHalfW + 1.1; cx <= wallSpan; cx += 2.0) {
        g.colliders.push({ type: 'cylinder', x: e.x + side * cx, z: gz, radius: 0.9, minY: y - 1, maxY: y + 3.5 });
      }
    });

    // Grand Arched Gate Pillars + Overhead Arch + Golden Star Crest + Labelled Sign
    [-gateHalfW, gateHalfW].forEach(ox => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.35, 5.4, 1.45), marble);
      col.position.set(e.x + ox, y + 2.7, gz);
      col.castShadow = true;
      g.scene.add(col);

      const base = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.55, 1.75), roseTrim);
      base.position.set(e.x + ox, y + 0.27, gz);
      g.scene.add(base);

      const topOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), lampMat);
      topOrb.position.set(e.x + ox, y + 5.85, gz);
      g.scene.add(topOrb);

      g.colliders.push({ type: 'cylinder', x: e.x + ox, z: gz, radius: 0.85, minY: y - 1, maxY: y + 5.5 });
    });

    const archBeam = new THREE.Mesh(new THREE.BoxGeometry(gateHalfW * 2 + 2.2, 0.65, 1.1), roseTrim);
    archBeam.position.set(e.x, y + 5.2, gz);
    g.scene.add(archBeam);

    const archCrown = new THREE.Mesh(new THREE.BoxGeometry(gateHalfW * 2 + 2.8, 0.28, 1.3), marble);
    archCrown.position.set(e.x, y + 5.65, gz);
    g.scene.add(archCrown);

    // Golden star emblem on top of the gate
    const starEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), goldMat);
    starEmblem.position.set(e.x, y + 6.3, gz);
    g.scene.add(starEmblem);

    // Labelled gate sign
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeSignTex('✨ Sternenvilla · Bau-Viertel', 'Grundstück, Möbel & Blumenbeete', '#fff2f8', '#ff6fae', '#6b1d4c'),
      transparent: true,
      depthWrite: false
    }));
    sign.scale.set(6.4, 1.6, 1);
    sign.position.set(e.x, y + 7.4, gz);
    g.scene.add(sign);
  }

  // ---------- 3. Huge Central Building Plot for the "Sternenvilla" ----------
  buildVillaPlot() {
    const g = this.game;
    const { x, z } = this.villaPos;
    const y = SAKURA_ESTATE.floorY;

    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    const pw = 18;
    const pd = 14;
    // Paved star-foundation pad
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(pw, 0.14, pd),
      new THREE.MeshLambertMaterial({ color: 0xf4e8ff })
    );
    pad.position.y = 0.05;
    pad.receiveShadow = true;
    grp.add(pad);

    // Glowing golden border frame & corner stakes
    const postMat = new THREE.MeshLambertMaterial({ color: 0x9b6b43 });
    const ropeMat = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x8a6000, emissiveIntensity: 0.4 });
    [[-pw / 2, -pd / 2], [pw / 2, -pd / 2], [-pw / 2, pd / 2], [pw / 2, pd / 2]].forEach(([cx, cz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.35, 8), postMat);
      post.position.set(cx, 0.68, cz);
      grp.add(post);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), ropeMat);
      gem.position.set(cx, 1.48, cz);
      grp.add(gem);
    });
    // Perimeter ropes
    const rFront = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.08, 0.08), ropeMat);
    rFront.position.set(0, 0.9, -pd / 2);
    grp.add(rFront);
    const rBack = rFront.clone(); rBack.position.z = pd / 2; grp.add(rBack);
    const rLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, pd), ropeMat);
    rLeft.position.set(-pw / 2, 0.9, 0);
    grp.add(rLeft);
    const rRight = rLeft.clone(); rRight.position.x = pw / 2; grp.add(rRight);

    // Blueprint stand & sign at the front of the huge plot
    const stand = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 0.8), postMat);
    stand.position.set(0, 0.5, -pd / 2 - 1.1);
    grp.add(stand);
    const blueprint = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.68), new THREE.MeshBasicMaterial({ color: 0x4cc9f0 }));
    blueprint.rotation.x = -Math.PI / 2 + 0.25;
    blueprint.position.set(0, 1.05, -pd / 2 - 1.1);
    grp.add(blueprint);

    const sign = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeSignTex('✨ Bauplatz: Sternenvilla', 'Drücke F · Viele Materialien nötig!', '#f5ecff', '#9d4edd', '#3c096c'),
      transparent: true,
      depthWrite: false
    }));
    sign.scale.set(5.4, 1.35, 1);
    sign.position.set(0, 2.75, -pd / 2 - 1.1);
    grp.add(sign);

    grp.visible = !this.state.villaBuilt;
    g.scene.add(grp);
    this.villaPlotGroup = grp;
  }

  // ---------- 4. The Grand Walk-In 2-Story "Sternenvilla" (when all materials delivered!) ----------
  buildSternenvilla(silent = false) {
    const g = this.game;
    const { x, z } = this.villaPos;
    const y = SAKURA_ESTATE.floorY;
    if (this.villaPlotGroup) this.villaPlotGroup.visible = false;
    if (this.villaGroup) return;

    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    const W = 14;
    const D = 11;
    const H = 6.2; // 2 grand floors
    const T = 0.36;
    const DOOR = 2.6;

    const wallMat = new THREE.MeshLambertMaterial({ color: 0xfff6fd, flatShading: true, transparent: true, opacity: 1 });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xd8b4fe, flatShading: true });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x8b5cf6, flatShading: true });
    const pinkRoof = new THREE.MeshLambertMaterial({ color: 0xff70a6, flatShading: true });
    const goldMat = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x886000, emissiveIntensity: 0.45 });
    const floorMat = new THREE.MeshLambertMaterial({ color: 0xfbe9f7 });
    const winMat = new THREE.MeshLambertMaterial({ color: 0xfff1a8, emissive: 0xffc857, emissiveIntensity: 0.65 });
    winMat.userData.lantern = true;

    // Marble foundation & polished interior floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, 0.3, D + 1.2), floorMat);
    floor.position.y = 0.15;
    floor.receiveShadow = true;
    grp.add(floor);

    // Walls (door opens to the North / -Z toward the gate & Sakura plaza!)
    const wallSpecs = [
      [-W / 2, 0, T, D],
      [W / 2, 0, T, D],
      [0, D / 2, W, T],
      [-(W / 2 + DOOR / 2) / 2, -D / 2, W / 2 - DOOR / 2, T],
      [(W / 2 + DOOR / 2) / 2, -D / 2, W / 2 - DOOR / 2, T]
    ];
    this.villaWalls = [];
    wallSpecs.forEach(([wx, wz, ww, wd]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, H, wd), wallMat);
      m.position.set(wx, H / 2 + 0.25, wz);
      m.castShadow = true;
      grp.add(m);
      this.villaWalls.push(m);
    });
    // Lintel over grand entrance door
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(DOOR + 0.4, H - 3.2, T), wallMat);
    lintel.position.set(0, 3.2 + (H - 3.2) / 2 + 0.25, -D / 2);
    grp.add(lintel);
    this.villaWalls.push(lintel);

    // Grand entrance porch with 4 marble columns & golden trim
    [-2.4, -1.5, 1.5, 2.4].forEach(cx => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.6, 10), trimMat);
      col.position.set(cx, 2.0, -D / 2 - 1.35);
      grp.add(col);
    });
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 2.2), pinkRoof);
    porchRoof.position.set(0, 3.9, -D / 2 - 1.0);
    grp.add(porchRoof);

    // Glowing golden windows on all sides
    [-4.2, 4.2].forEach(wx => {
      [2.1, 4.8].forEach(wy => {
        const winF = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.4), winMat);
        winF.position.set(wx, wy, -D / 2 - 0.2);
        winF.rotation.y = Math.PI;
        grp.add(winF);
      });
    });

    // Roof + Observatory Dome + Spinning Golden Star Spire
    const roofGrp = new THREE.Group();
    const roofPyr = new THREE.Mesh(new THREE.ConeGeometry(10.6, 3.6, 4), roofMat);
    roofPyr.rotation.y = Math.PI / 4;
    roofPyr.position.y = H + 2.0;
    roofGrp.add(roofPyr);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), pinkRoof);
    dome.position.y = H + 3.2;
    roofGrp.add(dome);

    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), goldMat);
    star.position.y = H + 6.5;
    roofGrp.add(star);
    this.villaStar = star;

    grp.add(roofGrp);
    this.villaRoof = roofGrp;

    // Luxury interior: star carpet, celestial chandelier, cozy bed
    const carpet = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24), new THREE.MeshLambertMaterial({ color: 0xc084fc }));
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.33, 0.4);
    grp.add(carpet);

    const chand = new THREE.PointLight(0xffe6ff, 2.4, 22);
    chand.position.set(0, 4.8, 0);
    grp.add(chand);

    // Cozy Star Bed in back-left corner
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 3.0), trimMat);
    bedFrame.position.set(-4.5, 0.58, 3.0);
    grp.add(bedFrame);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 2.6), pinkRoof);
    blanket.position.set(-4.5, 0.95, 3.1);
    grp.add(blanket);

    // Villa sign above porch
    const vSign = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeSignTex('✨ Sternenvilla', 'Dein Traumhaus · Möbel erlaubt!', '#fff0fb', '#c77dff', '#4a0e78'),
      transparent: true,
      depthWrite: false
    }));
    vSign.scale.set(4.8, 1.2, 1);
    vSign.position.set(0, 5.2, -D / 2 - 1.4);
    grp.add(vSign);

    g.scene.add(grp);
    this.villaGroup = grp;

    // Wall colliders (leaving the wide North entrance doorway open!)
    const addWallBoxes = [
      { minX: x - W / 2 - 0.3, maxX: x - W / 2 + 0.3, minZ: z - D / 2, maxZ: z + D / 2 },
      { minX: x + W / 2 - 0.3, maxX: x + W / 2 + 0.3, minZ: z - D / 2, maxZ: z + D / 2 },
      { minX: x - W / 2, maxX: x + W / 2, minZ: z + D / 2 - 0.3, maxZ: z + D / 2 + 0.3 },
      { minX: x - W / 2, maxX: x - DOOR / 2, minZ: z - D / 2 - 0.3, maxZ: z - D / 2 + 0.3 },
      { minX: x + DOOR / 2, maxX: x + W / 2, minZ: z - D / 2 - 0.3, maxZ: z - D / 2 + 0.3 }
    ];
    addWallBoxes.forEach(b => g.colliders.push({ type: 'box', ...b, minY: y, maxY: y + H }));

    if (!silent) {
      g.fx.burst(new THREE.Vector3(x, y + 4, z), [new THREE.Color(2.5, 2.0, 0.9), new THREE.Color(2.2, 1.4, 2.6)], 140, { speed: 9, up: 5, size: 0.6, life: 1.5, gravity: 4 });
      sfx.victory();
      g.showToast('✨ Deine prächtige Sternenvilla ist fertig! Du kannst jetzt drinnen und draußen Möbel aufstellen.', 7000);
      g.progression.addXp(200, 'Sternenvilla');
      g.inventory.addCoins(80, 'Sternenvilla');
    }
  }

  // ---------- 5. Two Small Side Plots for Rare Flowerbeds ----------
  buildFlowerBedPlots() {
    this.bedGroups = this.bedDefs.map(def => {
      const grp = new THREE.Group();
      grp.position.set(def.x, SAKURA_ESTATE.floorY, def.z);
      this.game.scene.add(grp);
      return { def, grp, flowerMeshes: [] };
    });
    this.refreshFlowerBeds();
  }

  refreshFlowerBeds() {
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x8d5b3c, flatShading: true });
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0xffc8e2, flatShading: true });
    const soilMat = new THREE.MeshLambertMaterial({ color: 0x4b3224 });

    this.bedGroups.forEach((bg, idx) => {
      while (bg.grp.children.length) bg.grp.remove(bg.grp.children[0]);
      bg.flowerMeshes = [];
      const st = this.state.beds[idx];

      if (!st.built) {
        // Small roped-off building plot for a flowerbed
        const pad = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.1, 5.2), new THREE.MeshLambertMaterial({ color: 0xe9f7e9 }));
        pad.position.y = 0.05;
        bg.grp.add(pad);
        [[-3.2, -2.4], [3.2, -2.4], [-3.2, 2.4], [3.2, 2.4]].forEach(([px, pz]) => {
          const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 6), woodMat);
          stake.position.set(px, 0.45, pz);
          bg.grp.add(stake);
        });
        const sign = new THREE.Sprite(new THREE.SpriteMaterial({
          map: makeSignTex(`🌷 Blumenbeet ${idx + 1}`, 'Drücke F · Beet bauen (4🪵 3🪨)', '#f0fff4', '#52b788', '#1b4332'),
          transparent: true,
          depthWrite: false
        }));
        sign.scale.set(3.8, 0.95, 1);
        sign.position.set(0, 1.9, 0);
        bg.grp.add(sign);
        return;
      }

      // Built raised flowerbed with pink-stone border & rich dark soil!
      const frame = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 5.0), stoneMat);
      frame.position.y = 0.27;
      frame.castShadow = true;
      bg.grp.add(frame);

      const soil = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.52, 4.3), soilMat);
      soil.position.y = 0.34;
      bg.grp.add(soil);

      const fDef = st.flowerId ? RARE_FLOWERS.find(f => f.id === st.flowerId) : null;
      const progress = fDef ? this.getFlowerProgress(idx) : 0;

      if (fDef) {
        // Render 6 glowing rare flowers growing in neat rows inside the bed!
        const stemMat = new THREE.MeshLambertMaterial({ color: 0x38b000 });
        const petMat = new THREE.MeshLambertMaterial({
          color: fDef.col,
          emissive: fDef.glow,
          emissiveIntensity: progress >= 1 ? 0.85 : 0.35
        });
        const centerMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });

        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 3; c++) {
            const fx = -1.8 + c * 1.8;
            const fz = -0.95 + r * 1.9;
            const fg = new THREE.Group();
            fg.position.set(fx, 0.6, fz);

            const stemH = 0.22 + progress * 0.78;
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, stemH, 6), stemMat);
            stem.position.y = stemH / 2;
            fg.add(stem);

            // Leaves
            [-1, 1].forEach(side => {
              const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), stemMat);
              leaf.scale.set(1.6, 0.35, 0.7);
              leaf.position.set(side * 0.14, stemH * 0.45, 0);
              fg.add(leaf);
            });

            // Bud or full glowing rare flower blossom!
            const bloomScale = progress < 0.4 ? 0.35 : (progress < 1 ? 0.7 : 1.15);
            const head = new THREE.Group();
            head.position.y = stemH + 0.06;
            head.scale.setScalar(bloomScale);
            for (let p = 0; p < 6; p++) {
              const a = (p / 6) * Math.PI * 2;
              const pet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), petMat);
              pet.scale.set(1.3, 0.45, 0.85);
              pet.position.set(Math.cos(a) * 0.22, 0.04, Math.sin(a) * 0.22);
              pet.rotation.y = -a;
              head.add(pet);
            }
            const mid = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), centerMat);
            head.add(mid);
            fg.add(head);

            bg.grp.add(fg);
            bg.flowerMeshes.push(fg);
          }
        }
      }

      const labelSub = !fDef
        ? 'Drücke F · Seltene Blume züchten'
        : (progress >= 1 ? `✨ ${fDef.name} blüht! (F zum Ernten)` : `🌱 ${fDef.name} wächst (${Math.round(progress * 100)}%)`);
      const sign = new THREE.Sprite(new THREE.SpriteMaterial({
        map: makeSignTex(`${fDef ? fDef.icon : '🌺'} Blumenbeet ${idx + 1}`, labelSub, '#fff4fa', '#ff6fae', '#6b1d4c'),
        transparent: true,
        depthWrite: false
      }));
      sign.scale.set(4.0, 1.0, 1);
      sign.position.set(0, 2.15, -2.7);
      bg.grp.add(sign);
    });
  }

  getFlowerProgress(idx) {
    const st = this.state.beds[idx];
    if (!st.built || !st.flowerId) return 0;
    const fDef = RARE_FLOWERS.find(f => f.id === st.flowerId);
    if (!fDef) return 0;
    const dur = fDef.growSec * (st.watered ? 0.45 : 1.0) * 1000;
    return Math.min(1, Math.max(0.08, (Date.now() - st.plantedAt) / dur));
  }

  // ---------- 6. Interactions (F Key) ----------
  getInteraction() {
    const pp = this.game.playerGroup.position;
    if (!inSakuraEstate(pp.x, pp.z)) return null;

    // Sternenvilla building plot (front blueprint table)
    if (!this.state.villaBuilt) {
      const bx = this.villaPos.x;
      const bz = this.villaPos.z - 8.1;
      const d = Math.hypot(pp.x - bx, pp.z - bz);
      if (d < 4.5) {
        return { dist: d, label: '✨ Sternenvilla-Bauplatz öffnen', action: () => this.openVillaModal() };
      }
    }

    // Two rare flowerbed plots
    for (let i = 0; i < this.bedDefs.length; i++) {
      const def = this.bedDefs[i];
      const d = Math.hypot(pp.x - def.x, pp.z - def.z);
      if (d < 4.6) {
        const st = this.state.beds[i];
        if (!st.built) {
          return { dist: d, label: `🌷 Blumenbeet ${i + 1} bauen (4🪵 3🪨)`, action: () => this.tryBuildBed(i) };
        }
        if (!st.flowerId) {
          return { dist: d, label: `🌺 Seltene Blume züchten (Beet ${i + 1})`, action: () => this.openBedModal(i) };
        }
        const prog = this.getFlowerProgress(i);
        if (prog >= 1) {
          return { dist: d, label: `✨ Seltene Blume ernten (Beet ${i + 1})`, action: () => this.harvestBed(i) };
        }
        if (!st.watered) {
          return { dist: d, label: `💧 Blumenbeet ${i + 1} gießen (wächst schneller!)`, action: () => this.waterBed(i) };
        }
        return { dist: d, label: `🌱 Wächst noch (${Math.round(prog * 100)}%)`, action: () => this.game.showToast('🌱 Deine seltene Blume wächst gerade…', 2000) };
      }
    }
    return null;
  }

  tryBuildBed(idx) {
    const g = this.game;
    const inv = g.inventory;
    const missing = Object.keys(BED_COST).filter(id => inv.count(id) < BED_COST[id]);
    if (missing.length) {
      g.showToast(`🌷 Für das Blumenbeet fehlt noch: ${missing.map(id => `${ITEMS[id].icon} ${inv.count(id)}/${BED_COST[id]}`).join(' · ')}`, 4000);
      return;
    }
    Object.keys(BED_COST).forEach(id => inv.remove(id, BED_COST[id]));
    this.state.beds[idx].built = true;
    this.save();
    this.refreshFlowerBeds();
    sfx.victory();
    g.showToast(`🌷 Blumenbeet ${idx + 1} gebaut! Drücke F, um seltene Blumen zu züchten.`, 4500);
  }

  plantRareFlower(idx, flowerId) {
    const fDef = RARE_FLOWERS.find(f => f.id === flowerId);
    if (!fDef) return;
    this.state.beds[idx].flowerId = flowerId;
    this.state.beds[idx].plantedAt = Date.now();
    this.state.beds[idx].watered = false;
    this.save();
    this.closeModal();
    this.refreshFlowerBeds();
    sfx.collect();
    this.game.showToast(`${fDef.icon} ${fDef.name} ausgesät! Mit F kannst du das Beet gießen.`, 3500);
  }

  waterBed(idx) {
    this.state.beds[idx].watered = true;
    this.save();
    this.refreshFlowerBeds();
    sfx.collect();
    this.game.showToast('💧 Gegossen! Deine seltene Blume wächst jetzt doppelt so schnell.', 3000);
  }

  harvestBed(idx) {
    const g = this.game;
    const st = this.state.beds[idx];
    const fDef = RARE_FLOWERS.find(f => f.id === st.flowerId);
    if (!fDef) return;
    if (!this.state.bredTypes.includes(fDef.id)) this.state.bredTypes.push(fDef.id);
    st.flowerId = null;
    st.plantedAt = 0;
    st.watered = false;
    this.save();
    this.refreshFlowerBeds();
    g.inventory.addCoins(fDef.reward, 'Blumenzucht');
    if (ITEMS.flower_bouquet) g.inventory.add('flower_bouquet', 1, true);
    g.progression.addXp(25, 'Seltene Blume');
    sfx.victory();
    g.showToast(`${fDef.icon} ${fDef.name} geerntet! +${fDef.reward} 🪙 & Blumenstrauß! (${this.state.bredTypes.length}/${RARE_FLOWERS.length} Sorten gezüchtet)`, 4500);
  }

  // ---------- 7. Interactive Modals (Sternenvilla Material Delivery & Rare Flower Breeding) ----------
  buildUI() {
    const modal = document.createElement('div');
    modal.id = 'sakura-estate-modal';
    modal.className = 'album-modal shop-modal';
    const card = document.createElement('div');
    card.className = 'album-card';
    modal.appendChild(card);
    modal.addEventListener('click', (e) => { if (e.target === modal) this.closeModal(); });
    document.body.appendChild(modal);
    this.modal = modal;
    this.card = card;
  }

  closeModal() {
    this.openModalMode = null;
    this.modal.classList.remove('open');
  }

  openVillaModal() {
    this.openModalMode = 'villa';
    this.modal.classList.add('open');
    this.renderVillaModal();
  }

  deliverAllVillaMaterials() {
    const g = this.game;
    const inv = g.inventory;
    let totalGiven = 0;
    Object.keys(VILLA_COST).forEach(id => {
      const need = VILLA_COST[id] - (this.state.delivered[id] || 0);
      if (need <= 0) return;
      const have = inv.count(id);
      const give = Math.min(need, have);
      if (give > 0) {
        inv.remove(id, give);
        this.state.delivered[id] = (this.state.delivered[id] || 0) + give;
        totalGiven += give;
      }
    });
    const allDone = Object.keys(VILLA_COST).every(id => (this.state.delivered[id] || 0) >= VILLA_COST[id]);
    if (allDone) {
      this.state.villaBuilt = true;
      this.save();
      this.closeModal();
      this.buildSternenvilla(false);
      return;
    }
    this.save();
    if (totalGiven > 0) {
      sfx.collect();
      g.showToast(`📦 ${totalGiven} Materialien für die Sternenvilla abgegeben!`, 3000);
    } else {
      g.showToast('🪵 Du hast gerade keines der noch fehlenden Materialien im Rucksack.', 3000);
    }
    this.renderVillaModal();
  }

  renderVillaModal() {
    const inv = this.game.inventory;
    this.card.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'album-head';
    head.innerHTML = '<h2>✨ Bauplatz: Sternenvilla</h2>';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'album-close clickable';
    close.textContent = '✕';
    close.addEventListener('click', () => this.closeModal());
    head.appendChild(close);
    this.card.appendChild(head);

    const p = document.createElement('p');
    p.className = 'shop-greet';
    p.textContent = 'Liefere alle Materialien Stück für Stück ab, um deine riesige 2-stöckige Sternenvilla zu bauen!';
    this.card.appendChild(p);

    const list = document.createElement('div');
    list.className = 'shop-list';
    Object.keys(VILLA_COST).forEach(id => {
      const it = ITEMS[id];
      const need = VILLA_COST[id];
      const done = this.state.delivered[id] || 0;
      const have = inv.count(id);
      const row = document.createElement('div');
      row.className = 'shop-row';
      row.innerHTML =
        `<div class="shop-item-info"><span class="shop-item-icon">${it ? it.icon : '📦'}</span><div>` +
        `<div class="shop-item-name">${it ? it.name : id}</div>` +
        `<div class="shop-item-sub">Geliefert: ${done} / ${need} · Im Rucksack: ${have}</div>` +
        `</div></div>` +
        `<span class="shop-have">${done >= need ? '✅ Fertig' : `noch ${need - done}`}</span>`;
      list.appendChild(row);
    });
    this.card.appendChild(list);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shop-buy clickable';
    btn.style.width = '100%';
    btn.style.marginTop = '12px';
    btn.style.padding = '12px';
    btn.textContent = '📦 Vorhandene Materialien abgeben';
    btn.addEventListener('click', () => this.deliverAllVillaMaterials());
    this.card.appendChild(btn);
  }

  openBedModal(idx) {
    this.openModalMode = `bed-${idx}`;
    this.modal.classList.add('open');
    this.card.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'album-head';
    head.innerHTML = `<h2>🌺 Seltene Blumen züchten (Beet ${idx + 1})</h2>`;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'album-close clickable';
    close.textContent = '✕';
    close.addEventListener('click', () => this.closeModal());
    head.appendChild(close);
    this.card.appendChild(head);

    const p = document.createElement('p');
    p.className = 'shop-greet';
    p.textContent = `Wähle eine seltene Blumensorte für dein Beet (${this.state.bredTypes.length}/${RARE_FLOWERS.length} Sorten entdeckt):`;
    this.card.appendChild(p);

    const list = document.createElement('div');
    list.className = 'shop-list';
    RARE_FLOWERS.forEach(f => {
      const row = document.createElement('div');
      row.className = 'shop-row';
      const discovered = this.state.bredTypes.includes(f.id);
      row.innerHTML =
        `<div class="shop-item-info"><span class="shop-item-icon">${f.icon}</span><div>` +
        `<div class="shop-item-name">${f.name}${discovered ? ' ✅' : ''}</div>` +
        `<div class="shop-item-sub">Wächst in ${f.growSec}s · Belohnung: +${f.reward} 🪙</div>` +
        `</div></div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-buy clickable';
      btn.textContent = '🌱 Züchten';
      btn.addEventListener('click', () => this.plantRareFlower(idx, f.id));
      row.appendChild(btn);
      list.appendChild(row);
    });
    this.card.appendChild(list);
  }

  // ---------- 8. Update Loop (growing flowers, spinning star spire, villa wall fade) ----------
  update(delta) {
    const g = this.game;
    const pp = g.playerGroup.position;
    if (Math.hypot(pp.x - SAKURA_ESTATE.x, pp.z - SAKURA_ESTATE.z) > 95) return;

    const t = g.clock.elapsedTime;
    if (this.villaStar) {
      this.villaStar.rotation.y = t * 0.9;
      this.villaStar.position.y = 6.2 + 6.5 + Math.sin(t * 2) * 0.18;
    }

    // Fade villa roof & walls gently when player walks inside the Sternenvilla
    if (this.villaGroup && this.villaRoof) {
      const inside = Math.abs(pp.x - this.villaPos.x) < 6.8 && Math.abs(pp.z - this.villaPos.z) < 5.3;
      this.villaRoof.visible = !inside;
      const targetOp = inside ? 0.35 : 1.0;
      this.villaWalls.forEach(w => { w.material.opacity = targetOp; });
    }

    // Periodically refresh growing flowerbeds (~every 2s)
    this._bedTick = (this._bedTick || 0) + delta;
    if (this._bedTick > 2.0) {
      this._bedTick = 0;
      const anyGrowing = this.state.beds.some(b => b.built && b.flowerId);
      if (anyGrowing) this.refreshFlowerBeds();
    }

    // Gentle sway on growing rare flowers
    this.bedGroups.forEach(bg => {
      bg.flowerMeshes.forEach((fm, i) => {
        fm.rotation.z = Math.sin(t * 2.2 + i) * 0.06;
      });
    });
  }
}
