// ==========================================
// HOUSE INTERIORS: makes both "Blaues Haus" (house1, blue theme) and "Rosenhaus"
// (house0, pink theme) two stories tall with real swinging front doors, smooth
// door-opening walk-in animations, and separate much-larger 2-story interior maps
// featuring 4 fully furnished rooms each:
//   - Ground floor left:  Wohnzimmer (sofa, rug, table, fireplace, bookshelf)
//   - Ground floor right: Küche (counters, stove, fridge, dining table)
//   - Upper floor left:   Badezimmer (bathtub with bubbles, sink, mirror, toilet)
//   - Upper floor right:  Schlafzimmer (canopy bed, nightstand, wardrobe)
// ==========================================
import * as THREE from 'three';
import { sfx } from './game/shared.js';

export const INTERIOR_SPECS = [
  {
    id: 'house1',
    title: 'Blaues Haus',
    x: 0,
    z: 420,
    halfW: 11.2,
    halfD: 9.2,
    floorY: 20.0,
    upperY: 23.6,
    palette: {
      door: 0x3b67b8,
      wallMain: 0xeaf2ff,
      wallSide: 0xcfe2ff,
      tile: 0xdff4ff,
      rug1: 0x9ec5ff,
      sofa: 0x4876d0,
      cushion: 0xffc6e0,
      chair: 0x6ea8fe,
      pot: 0x4f7bd9,
      fridge: 0xdff1ff,
      bedRug: 0xbad6ff,
      blanket: 0x5c85ff,
      pillow: 0xe6f0ff,
      canopy: 0x9ec5ff,
      signBg: '#eef6ff',
      signBorder: '#4f7bd9',
      signFg: '#1e3a8a',
      wood1: '#e2c39c',
      wood2: '#d5b288',
      enterMsg: '🚪 Du betrittst das Blaue Haus …'
    }
  },
  {
    id: 'house0',
    title: 'Rosa Haus',
    x: 44,
    z: 420,
    halfW: 11.2,
    halfD: 9.2,
    floorY: 20.0,
    upperY: 23.6,
    palette: {
      door: 0xe85d9e,
      wallMain: 0xfff0f7,
      wallSide: 0xffd6ea,
      tile: 0xffe6f2,
      rug1: 0xff9ec9,
      sofa: 0xff6fae,
      cushion: 0xfff0f7,
      chair: 0xff8ec2,
      pot: 0xff4d94,
      fridge: 0xffeef6,
      bedRug: 0xffb3d6,
      blanket: 0xff5c9e,
      pillow: 0xfff4fa,
      canopy: 0xffaad1,
      signBg: '#fff0f7',
      signBorder: '#ff6fae',
      signFg: '#8a1c58',
      wood1: '#f0c8d8',
      wood2: '#e6b8cc',
      enterMsg: '🚪 Du betrittst das Rosa Haus …'
    }
  }
];

export const BLUE_HOUSE = INTERIOR_SPECS[0];

export function findInteriorAt(x, z) {
  for (let i = 0; i < INTERIOR_SPECS.length; i++) {
    const s = INTERIOR_SPECS[i];
    if (Math.abs(x - s.x) <= s.halfW + 1.5 && Math.abs(z - s.z) <= s.halfD + 1.5) return s;
  }
  return null;
}

export function inBlueHouse(x, z) {
  return findInteriorAt(x, z) !== null;
}

export function blueHouseHeight() {
  return BLUE_HOUSE.floorY;
}

function makeRoomSignTex(text, bg, border, fg) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(4, 4, 248, 56, 14);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = '800 24px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function floorWoodTex(c1, c2) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.fillRect(0, i * 32, 256, 32);
    ctx.fillStyle = 'rgba(90, 55, 55, 0.18)';
    ctx.fillRect(0, i * 32, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

export class BlueHouseInterior {
  constructor(game) {
    this.game = game;
    this.entries = [];
    this.transition = null;

    INTERIOR_SPECS.forEach(spec => {
      const house = game.houses ? game.houses.houses.find(h => h.id === spec.id) : null;
      const entry = {
        spec,
        house,
        doorPivot: null,
        exitDoorPivot: null,
        outsideSpot: null,
        doorWorldPos: null,
        fireFlame: null,
        bathBubbles: [],
        aquariumFish: [],
        aquariumBubbles: [],
        ceilingFan: null,
        bedWorldPos: new THREE.Vector3(spec.x + 7.2, spec.upperY, spec.z - 5.2)
      };
      if (house) this.attachExteriorDoor(entry);
      this.buildInteriorMap(entry);
      this.entries.push(entry);
    });
  }

  // ---------- 1. Swinging front door on the exterior house ----------
  attachExteriorDoor(entry) {
    const { house: h, spec } = entry;
    const g = this.game;
    const doorW = 1.68;
    const doorH = 2.4;

    const pivot = new THREE.Group();
    pivot.position.set(-doorW / 2, 0, 3.15);
    const doorMat = new THREE.MeshLambertMaterial({ color: spec.palette.door, flatShading: true });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    const goldMat = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x664400, emissiveIntensity: 0.3 });

    const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.14), doorMat);
    leaf.position.set(doorW / 2, doorH / 2, 0);
    leaf.castShadow = true;
    pivot.add(leaf);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.17), trimMat);
    panel.position.set(doorW / 2, 1.65, 0);
    pivot.add(panel);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), goldMat);
    knob.position.set(doorW - 0.24, 1.15, 0.11);
    pivot.add(knob);

    h.group.add(pivot);
    entry.doorPivot = pivot;

    const doorWorld = new THREE.Vector3(0, 0, 3.15)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), h.rot)
      .add(new THREE.Vector3(h.x, h.floorY, h.z));
    g.colliders.push({ type: 'cylinder', x: doorWorld.x, z: doorWorld.z, radius: 1.0, minY: h.floorY - 1, maxY: h.floorY + 3 });

    entry.outsideSpot = new THREE.Vector3(0, 0, 4.9)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), h.rot)
      .add(new THREE.Vector3(h.x, h.floorY, h.z));
    entry.doorWorldPos = doorWorld;
  }

  // ---------- 2. Spacious 2-story interior map with 4 furnished rooms ----------
  buildInteriorMap(entry) {
    const g = this.game;
    const { x: cx, z: cz, halfW: HW, halfD: HD, floorY: fy, upperY: uy, palette: P } = entry.spec;
    const W = HW * 2;
    const D = HD * 2;
    const H = 8.4;

    const grp = new THREE.Group();
    grp.position.set(cx, fy, cz);

    const wallMat = new THREE.MeshLambertMaterial({ color: P.wallMain });
    const wallSide = new THREE.MeshLambertMaterial({ color: P.wallSide });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const woodDark = new THREE.MeshLambertMaterial({ color: 0x6b4423, flatShading: true });
    const woodLight = new THREE.MeshLambertMaterial({ color: 0xb98552, flatShading: true });
    const goldMat = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x775500, emissiveIntensity: 0.35 });
    const floorMat = new THREE.MeshLambertMaterial({ map: floorWoodTex(P.wood1, P.wood2) });
    const tileMat = new THREE.MeshLambertMaterial({ color: P.tile });

    const signOf = (txt) => new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeRoomSignTex(txt, P.signBg, P.signBorder, P.signFg),
      transparent: true,
      depthWrite: false
    }));

    const floor = new THREE.Mesh(new THREE.BoxGeometry(W + 0.8, 0.5, D + 0.8), floorMat);
    floor.position.y = -0.25;
    floor.receiveShadow = true;
    grp.add(floor);

    const addWall = (wx, wz, ww, wd, mat = wallMat, h = H) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, h, wd), mat);
      m.position.set(wx, h / 2, wz);
      m.receiveShadow = true;
      grp.add(m);
    };
    addWall(-HW, 0, 0.4, D, wallSide);
    addWall(HW, 0, 0.4, D, wallSide);
    addWall(0, -HD, W, 0.4, wallMat);
    addWall(0, HD, W, 0.4, wallMat);

    // Detailed 3D windows with frames, mullions, sills, curtains & potted flowers!
    const winMat = new THREE.MeshBasicMaterial({ color: P.tile });
    const curtainMat = new THREE.MeshLambertMaterial({ color: P.sofa, flatShading: true });
    const potPlantMat = new THREE.MeshLambertMaterial({ color: 0x40916c, flatShading: true });
    const flowerDotMat = new THREE.MeshLambertMaterial({ color: P.door, emissive: P.door, emissiveIntensity: 0.25 });
    const addDetailedWindow = (wx, wy, wz, ry = 0) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = ry;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.75), winMat);
      wg.add(glass);
      // Outer 3D frame (top, bottom sill, left, right)
      const fTop = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.14, 0.16), trimMat);
      fTop.position.set(0, 0.92, 0.04); wg.add(fTop);
      const fBot = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 0.34), trimMat);
      fBot.position.set(0, -0.92, 0.12); wg.add(fBot);
      [-1.3, 1.3].forEach(fx => {
        const fSide = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.16), trimMat);
        fSide.position.set(fx, 0, 0.04); wg.add(fSide);
      });
      // Cross mullions (Fensterkreuz)
      const mV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.75, 0.1), trimMat);
      mV.position.z = 0.04; wg.add(mV);
      const mH = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 0.1), trimMat);
      mH.position.z = 0.04; wg.add(mH);
      // Curtains & curtain rod
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.3, 6), goldMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, 1.08, 0.14); wg.add(rod);
      [-1.38, 1.38].forEach(cx => {
        const curt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.2, 0.14), curtainMat);
        curt.position.set(cx, -0.02, 0.14); wg.add(curt);
      });
      // Cute flower pot on the windowsill
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.18, 7), woodLight);
      fp.position.set(0.45, -0.76, 0.16); wg.add(fp);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 6), potPlantMat);
      fl.position.set(0.45, -0.6, 0.16); wg.add(fl);
      const fb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), flowerDotMat);
      fb.position.set(0.45, -0.49, 0.18); wg.add(fb);
      grp.add(wg);
    };
    [-6.5, 6.5].forEach(wx => {
      [2.0, 5.5].forEach(wy => addDetailedWindow(wx, wy, -HD + 0.25, 0));
    });
    // Side windows for extra light & liveliness
    addDetailedWindow(-HW + 0.25, 5.5, -5.2, Math.PI / 2);
    addDetailedWindow(HW - 0.25, 5.5, -5.2, -Math.PI / 2);

    // Ornate hanging crystal chandelier in the center
    const chandGrp = new THREE.Group();
    chandGrp.position.set(0, 7.2, 1.5);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6), goldMat);
    chain.position.y = 0.65; chandGrp.add(chain);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 8, 18), goldMat);
    ring.rotation.x = Math.PI / 2; chandGrp.add(ring);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: 0xfff5c0 }));
      bulb.position.set(Math.cos(a) * 0.75, -0.1, Math.sin(a) * 0.75);
      chandGrp.add(bulb);
    }
    grp.add(chandGrp);

    // Decorative framed wall paintings + indoor potted plants
    const addPlant = (px, py, pz) => {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.45, 8), woodLight);
      pot.position.set(px, py + 0.22, pz); grp.add(pot);
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), potPlantMat);
      bush.position.set(px, py + 0.75, pz); grp.add(bush);
    };
    addPlant(-2.8, 0, HD - 1.0);
    addPlant(2.8, 0, HD - 1.0);
    addPlant(-HW + 1.0, upperH, -2.4);
    addPlant(HW - 1.0, upperH, -2.4);

    // Framed picture above the fireplace / wall
    const picFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 1.55), goldMat);
    picFrame.position.set(-HW + 0.28, 3.05, 1.5); grp.add(picFrame);
    const picArt = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.95), new THREE.MeshBasicMaterial({ color: P.rug1 }));
    picArt.position.set(-HW + 0.34, 3.05, 1.5);
    picArt.rotation.y = Math.PI / 2; grp.add(picArt);

    // Exit door at South wall (+HD)
    const exitPivot = new THREE.Group();
    exitPivot.position.set(-1.0, 0, HD - 0.25);
    const eDoor = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.7, 0.16), new THREE.MeshLambertMaterial({ color: P.door }));
    eDoor.position.set(1.0, 1.35, 0);
    exitPivot.add(eDoor);
    const eKnob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), goldMat);
    eKnob.position.set(1.72, 1.25, -0.12);
    exitPivot.add(eKnob);
    grp.add(exitPivot);
    entry.exitDoorPivot = exitPivot;

    const exitSign = signOf('🚪 Ausgang (F)');
    exitSign.scale.set(2.8, 0.7, 1);
    exitSign.position.set(0, 3.25, HD - 0.5);
    grp.add(exitSign);

    const l1 = new THREE.PointLight(0xfff5ec, 2.4, 34);
    l1.position.set(0, 6.8, 0);
    grp.add(l1);
    const l2 = new THREE.PointLight(P.wallSide, 1.4, 26);
    l2.position.set(-6, 5.2, -3);
    grp.add(l2);

    // ==========================================
    // ROOM 1: WOHNZIMMER (Ground floor left)
    // ==========================================
    const rug1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.04, 5.4), new THREE.MeshLambertMaterial({ color: P.rug1 }));
    rug1.position.set(-6.0, 0.02, 1.5);
    grp.add(rug1);

    const sofaMat = new THREE.MeshLambertMaterial({ color: P.sofa, flatShading: true });
    const cushionMat = new THREE.MeshLambertMaterial({ color: P.cushion, flatShading: true });
    const sSeat = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.55, 1.4), sofaMat);
    sSeat.position.set(-6.2, 0.35, 3.4);
    grp.add(sSeat);
    const sBack = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.95, 0.32), sofaMat);
    sBack.position.set(-6.2, 0.85, 3.95);
    grp.add(sBack);
    const sSide = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 2.8), sofaMat);
    sSide.position.set(-8.0, 0.35, 2.2);
    grp.add(sSide);
    [-7.3, -6.2, -5.0].forEach(px => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.22), cushionMat);
      pil.position.set(px, 0.85, 3.65);
      grp.add(pil);
    });

    const cTable = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.2), woodLight);
    cTable.position.set(-5.8, 0.52, 1.4);
    grp.add(cTable);
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.35, 8), new THREE.MeshLambertMaterial({ color: P.door }));
    vase.position.set(-5.8, 0.76, 1.4);
    grp.add(vase);

    // Fireplace with animated flame
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 2.6), new THREE.MeshLambertMaterial({ color: P.wallSide, flatShading: true }));
    hearth.position.set(-HW + 0.8, 1.1, 1.5);
    grp.add(hearth);
    const fireHole = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 1.4), new THREE.MeshBasicMaterial({ color: 0x1c1414 }));
    fireHole.position.set(-HW + 1.15, 0.55, 1.5);
    grp.add(fireHole);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 6), new THREE.MeshBasicMaterial({ color: 0xff922b }));
    flame.position.set(-HW + 1.25, 0.58, 1.5);
    grp.add(flame);
    entry.fireFlame = flame;

    // Bookshelf
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.5, 2.2), woodDark);
    shelf.position.set(-HW + 0.5, 1.25, 5.4);
    grp.add(shelf);
    const bookCols = [P.sofa, P.rug1, 0xffd166, P.door, P.canopy];
    for (let row = 0; row < 3; row++) {
      for (let b = 0; b < 5; b++) {
        const bk = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.36, 0.22), new THREE.MeshLambertMaterial({ color: bookCols[(row + b) % 5] }));
        bk.position.set(-HW + 0.72, 0.65 + row * 0.65, 4.6 + b * 0.38);
        grp.add(bk);
      }
    }

    const lrSign = signOf('🛋️ Wohnzimmer');
    lrSign.scale.set(2.6, 0.65, 1);
    lrSign.position.set(-6.0, 2.8, 1.5);
    grp.add(lrSign);

    // ==========================================
    // ROOM 2: KÜCHE (Ground floor right)
    // ==========================================
    const kFloor = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.04, 8.6), tileMat);
    kFloor.position.set(6.2, 0.02, 2.2);
    grp.add(kFloor);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 6.2), trimMat);
    counter.position.set(HW - 0.9, 0.5, 2.2);
    grp.add(counter);
    const cTop = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 6.3), new THREE.MeshLambertMaterial({ color: P.rug1 }));
    cTop.position.set(HW - 0.9, 1.04, 2.2);
    grp.add(cTop);
    const ovenGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
    ovenGlass.position.set(HW - 1.58, 0.55, 1.2);
    ovenGlass.rotation.y = -Math.PI / 2;
    grp.add(ovenGlass);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.32, 10), new THREE.MeshLambertMaterial({ color: P.pot }));
    pot.position.set(HW - 0.9, 1.25, 1.2);
    grp.add(pot);
    const fridge = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.5, 1.25), new THREE.MeshLambertMaterial({ color: P.fridge }));
    fridge.position.set(HW - 0.9, 1.25, 6.1);
    grp.add(fridge);

    const dTable = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 1.8), woodDark);
    dTable.position.set(5.4, 0.88, 2.4);
    grp.add(dTable);
    const dLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.85, 8), woodDark);
    dLeg.position.set(5.4, 0.42, 2.4);
    grp.add(dLeg);
    [[-1.0, -1.25], [1.0, -1.25], [-1.0, 1.25], [1.0, 1.25]].forEach(([ox, oz]) => {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), new THREE.MeshLambertMaterial({ color: P.chair }));
      ch.position.set(5.4 + ox, 0.26, 2.4 + oz);
      grp.add(ch);
    });
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.6), new THREE.MeshLambertMaterial({ color: 0xffd166 }));
    bowl.position.set(5.4, 1.08, 2.4);
    grp.add(bowl);

    const kSign = signOf('🍳 Küche');
    kSign.scale.set(2.4, 0.6, 1);
    kSign.position.set(5.8, 2.8, 2.2);
    grp.add(kSign);

    // ==========================================
    // STAIRCASE TO 2ND FLOOR + UPPER FLOOR DECK
    // ==========================================
    const upperH = uy - fy;
    const upperDepth = 7.6;
    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(W - 0.5, 0.28, upperDepth), floorMat);
    upperDeck.position.set(0, upperH - 0.14, -HD + upperDepth / 2);
    upperDeck.receiveShadow = true;
    grp.add(upperDeck);
    g.platforms.push({
      type: 'box',
      minX: cx - HW + 0.3,
      maxX: cx + HW - 0.3,
      minZ: cz - HD + 0.2,
      maxZ: cz - HD + upperDepth,
      topY: uy
    });

    [-6.2, 6.2].forEach(rx => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.12, 0.12), new THREE.MeshLambertMaterial({ color: P.door }));
      rail.position.set(rx, upperH + 0.9, -HD + upperDepth - 0.1);
      grp.add(rail);
    });

    const steps = 10;
    for (let s = 0; s < steps; s++) {
      const sy = ((s + 1) / steps) * upperH;
      const sz = 2.4 - (s / steps) * 4.2;
      const st = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 0.52), woodLight);
      st.position.set(0, sy - 0.12, sz);
      grp.add(st);
      g.platforms.push({
        type: 'box',
        minX: cx - 1.45,
        maxX: cx + 1.45,
        minZ: cz + sz - 0.32,
        maxZ: cz + sz + 0.32,
        topY: fy + sy
      });
    }

    // ==========================================
    // ROOM 3: BADEZIMMER (Upper floor left)
    // ==========================================
    const bTile = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.05, 6.8), tileMat);
    bTile.position.set(-6.4, upperH + 0.03, -5.6);
    grp.add(bTile);

    const tub = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.85, 1.6), trimMat);
    tub.position.set(-8.2, upperH + 0.42, -7.2);
    grp.add(tub);
    const bathWater = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.25),
      new THREE.MeshLambertMaterial({ color: P.rug1, emissive: P.door, emissiveIntensity: 0.25 })
    );
    bathWater.rotation.x = -Math.PI / 2;
    bathWater.position.set(-8.2, upperH + 0.86, -7.2);
    grp.add(bathWater);
    const bubMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 });
    for (let b = 0; b < 6; b++) {
      const bub = new THREE.Mesh(new THREE.SphereGeometry(0.11 + (b % 2) * 0.04, 8, 8), bubMat);
      bub.position.set(-9.0 + b * 0.32, upperH + 0.95, -7.2 + (b % 2 - 0.5) * 0.5);
      grp.add(bub);
      entry.bathBubbles.push({ mesh: bub, baseY: upperH + 0.92, ph: b * 0.9 });
    }

    const sink = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.85), trimMat);
    sink.position.set(-4.6, upperH + 0.48, -8.3);
    grp.add(sink);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.4, 0.08), new THREE.MeshBasicMaterial({ color: P.tile }));
    mirror.position.set(-4.6, upperH + 1.85, -8.85);
    grp.add(mirror);
    const toilet = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.55, 10), trimMat);
    toilet.position.set(-9.8, upperH + 0.28, -4.4);
    grp.add(toilet);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.75, 0.3), trimMat);
    tank.position.set(-10.15, upperH + 0.7, -4.4);
    grp.add(tank);

    const bSign = signOf('🛁 Badezimmer');
    bSign.scale.set(2.5, 0.62, 1);
    bSign.position.set(-6.5, upperH + 2.8, -5.8);
    grp.add(bSign);

    // ==========================================
    // ROOM 4: SCHLAFZIMMER (Upper floor right)
    // ==========================================
    const bedRug = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), new THREE.MeshLambertMaterial({ color: P.bedRug }));
    bedRug.rotation.x = -Math.PI / 2;
    bedRug.position.set(6.5, upperH + 0.03, -5.4);
    grp.add(bedRug);

    const bFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 3.2), woodDark);
    bFrame.position.set(7.2, upperH + 0.28, -6.2);
    grp.add(bFrame);
    const bMattress = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 3.0), trimMat);
    bMattress.position.set(7.2, upperH + 0.65, -6.2);
    grp.add(bMattress);
    const bBlanket = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.16, 2.0), new THREE.MeshLambertMaterial({ color: P.blanket }));
    bBlanket.position.set(7.2, upperH + 0.84, -5.7);
    grp.add(bBlanket);
    [-0.6, 0.6].forEach(px => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.55), new THREE.MeshLambertMaterial({ color: P.pillow }));
      pil.position.set(7.2 + px, upperH + 0.88, -7.25);
      grp.add(pil);
    });
    [[-1.35, -1.55], [1.35, -1.55], [-1.35, 1.55], [1.35, 1.55]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6), woodDark);
      post.position.set(7.2 + px, upperH + 1.3, -6.2 + pz);
      grp.add(post);
    });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.14, 3.3), new THREE.MeshLambertMaterial({ color: P.canopy }));
    canopy.position.set(7.2, upperH + 2.6, -6.2);
    grp.add(canopy);

    const nStand = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.75, 0.7), woodLight);
    nStand.position.set(4.9, upperH + 0.38, -7.3);
    grp.add(nStand);
    const nLamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), goldMat);
    nLamp.position.set(4.9, upperH + 0.96, -7.3);
    grp.add(nLamp);

    const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.6, 2.6), new THREE.MeshLambertMaterial({ color: P.door }));
    wardrobe.position.set(HW - 0.85, upperH + 1.3, -4.4);
    grp.add(wardrobe);

    const sSign = signOf('🛏️ Schlafzimmer');
    sSign.scale.set(2.6, 0.65, 1);
    sSign.position.set(6.8, upperH + 3.1, -5.8);
    grp.add(sSign);

    // Extra table plates & teacups in the kitchen
    [-0.7, 0.7].forEach(ox => {
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.04, 10), trimMat);
      pl.position.set(5.4 + ox, 0.98, 2.4); grp.add(pl);
    });

    // ==========================================
    // BLUE HOUSE SPECIALS: GLOWING AQUARIUM & PLAY CORNER WITH TOYS!
    // ==========================================
    if (entry.spec.id === 'house1') {
      // 1. Glowing Aquarium with animated tropical fish & bubbles (center-left)
      const aq = new THREE.Group();
      aq.position.set(-3.4, 0, -0.2);

      const stand = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 1.1), woodDark);
      stand.position.y = 0.48; aq.add(stand);

      const glassMat = new THREE.MeshLambertMaterial({
        color: 0x72efdd,
        emissive: 0x0077b6,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.52
      });
      const tank = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.45, 0.92), glassMat);
      tank.position.y = 1.68; aq.add(tank);

      const lid = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.14, 1.05), woodDark);
      lid.position.y = 2.46; aq.add(lid);

      // Sandy bottom + colorful coral + seaweed
      const sand = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.16, 0.8), new THREE.MeshLambertMaterial({ color: 0xf4d58d }));
      sand.position.y = 1.04; aq.add(sand);
      const coralCols = [0xff6fae, 0xff9e00, 0x9d4edd];
      [-0.95, 0.1, 0.9].forEach((cx0, ci) => {
        const cor = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), new THREE.MeshLambertMaterial({ color: coralCols[ci] }));
        cor.position.set(cx0, 1.2, (ci % 2 - 0.5) * 0.25); aq.add(cor);
      });
      [-0.45, 0.55].forEach(sx => {
        const weed = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.72, 5), potPlantMat);
        weed.position.set(sx, 1.42, -0.18); aq.add(weed);
      });

      // 5 Animated Swimming Fish!
      const fishCols = [0xff7b00, 0xffd166, 0xff4d94, 0x4cc9f0, 0x80ed99];
      for (let f = 0; f < 5; f++) {
        const fg = new THREE.Group();
        const fMat = new THREE.MeshLambertMaterial({ color: fishCols[f], emissive: fishCols[f], emissiveIntensity: 0.35 });
        const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), fMat);
        fBody.scale.set(1.5, 0.85, 0.65); fg.add(fBody);
        const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 4), fMat);
        fTail.rotation.z = Math.PI / 2;
        fTail.position.x = -0.16; fg.add(fTail);
        const baseY = 1.35 + (f % 3) * 0.32;
        const baseZ = (f % 2 - 0.5) * 0.34;
        fg.position.set(0, baseY, baseZ);
        aq.add(fg);
        entry.aquariumFish.push({ mesh: fg, baseY, baseZ, speed: 0.55 + f * 0.14, ph: f * 1.4, range: 1.05 });
      }

      // Rising aquarium bubbles
      const aBubMat = new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.8 });
      for (let b = 0; b < 5; b++) {
        const ab = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), aBubMat);
        ab.position.set(-0.8 + b * 0.4, 1.15, 0.1);
        aq.add(ab);
        entry.aquariumBubbles.push({ mesh: ab, baseY: 1.12, ph: b * 0.22 });
      }

      const aqLight = new THREE.PointLight(0x4cc9f0, 1.5, 10);
      aqLight.position.set(0, 1.8, 0.6); aq.add(aqLight);

      const aqSign = signOf('🐠 Aquarium');
      aqSign.scale.set(2.1, 0.52, 1);
      aqSign.position.set(0, 2.95, 0); aq.add(aqSign);
      grp.add(aq);

      // 2. Cozy Play Corner with Toys (front-left corner!)
      const play = new THREE.Group();
      play.position.set(-7.6, 0, 6.8);

      const playMat = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.05, 3.2), new THREE.MeshLambertMaterial({ color: 0xffe599 }));
      playMat.position.y = 0.025; play.add(playMat);

      // Colorful wooden toy chest
      const toyChest = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 0.85), new THREE.MeshLambertMaterial({ color: 0xff6fae }));
      toyChest.position.set(-1.3, 0.38, 1.0); play.add(toyChest);
      const chestLid = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.14, 0.92), new THREE.MeshLambertMaterial({ color: 0xffd166 }));
      chestLid.position.set(-1.3, 0.78, 1.0); play.add(chestLid);

      // Stacked colorful building blocks (Bauklötze)
      const blkCols = [0xff4d6d, 0x4cc9f0, 0xffd166, 0x52b788, 0xc77dff];
      [[0.4, 0.2, 0.2], [0.85, 0.2, 0.25], [0.62, 0.58, 0.22], [1.25, 0.2, -0.35], [0.62, 0.96, 0.22]].forEach(([bx, by, bz], bi) => {
        const blk = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), new THREE.MeshLambertMaterial({ color: blkCols[bi] }));
        blk.position.set(bx, by, bz);
        blk.rotation.y = bi * 0.35;
        play.add(blk);
      });

      // Cute plush teddy bear sitting on the play mat
      const teddy = new THREE.Group();
      teddy.position.set(-0.35, 0.05, -0.45);
      const fur = new THREE.MeshLambertMaterial({ color: 0xc68b59, flatShading: true });
      const tBody = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), fur);
      tBody.position.y = 0.28; teddy.add(tBody);
      const tHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), fur);
      tHead.position.y = 0.64; teddy.add(tHead);
      [-0.16, 0.16].forEach(ex => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), fur);
        ear.position.set(ex, 0.82, 0); teddy.add(ear);
      });
      play.add(teddy);

      // Colorful bouncy play ball + mini toy train
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), new THREE.MeshLambertMaterial({ color: 0x4cc9f0 }));
      ball.position.set(1.4, 0.28, 0.65); play.add(ball);
      const trainEngine = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.34, 0.3), new THREE.MeshLambertMaterial({ color: 0xff595e }));
      trainEngine.position.set(-1.1, 0.2, -0.8); play.add(trainEngine);
      const trainChimney = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 6), new THREE.MeshLambertMaterial({ color: 0xffd166 }));
      trainChimney.position.set(-0.92, 0.42, -0.8); play.add(trainChimney);

      const pSign = signOf('🧸 Spielecke');
      pSign.scale.set(2.2, 0.55, 1);
      pSign.position.set(0, 1.95, 0); play.add(pSign);
      grp.add(play);
    } else {
      // Pink House cozy plushie & tea-party nook in the front-left corner!
      const nook = new THREE.Group();
      nook.position.set(-7.6, 0, 6.8);
      const nMat = new THREE.Mesh(new THREE.CircleGeometry(1.9, 20), new THREE.MeshLambertMaterial({ color: 0xffc6e0 }));
      nMat.rotation.x = -Math.PI / 2;
      nMat.position.y = 0.03; nook.add(nMat);
      const teaTable = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 14), trimMat);
      teaTable.position.y = 0.52; nook.add(teaTable);
      const teaLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.5, 8), trimMat);
      teaLeg.position.y = 0.25; nook.add(teaLeg);
      const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshLambertMaterial({ color: 0xff5c9e }));
      teapot.position.y = 0.72; nook.add(teapot);
      const nSign = signOf('🫖 Tee-Ecke');
      nSign.scale.set(2.1, 0.52, 1);
      nSign.position.set(0, 1.85, 0); nook.add(nSign);
      grp.add(nook);

      // Lots of lush flower pots & colorful blooming flowers throughout the Pink House!
      const potColors = [0xffb3d6, 0xffffff, 0xff85bc, 0xf7c59f];
      const blossomColors = [0xff4d94, 0xff85c0, 0xffd166, 0xc77dff, 0xff9ec9, 0xfff0f7];
      const addFlowerPot = (fx, fy0, fz, sc = 1) => {
        const fg = new THREE.Group();
        fg.position.set(fx, fy0, fz);
        fg.scale.setScalar(sc);
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.2, 0.36, 9),
          new THREE.MeshLambertMaterial({ color: potColors[Math.abs(Math.round(fx + fz)) % potColors.length], flatShading: true })
        );
        pot.position.y = 0.18; fg.add(pot);
        const bush = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 7), potPlantMat);
        bush.position.y = 0.48; fg.add(bush);
        for (let b = 0; b < 5; b++) {
          const a = (b / 5) * Math.PI * 2;
          const bl = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 7, 6),
            new THREE.MeshLambertMaterial({
              color: blossomColors[(b + Math.abs(Math.round(fx))) % blossomColors.length],
              emissive: 0xff4d94,
              emissiveIntensity: 0.22
            })
          );
          bl.position.set(Math.cos(a) * 0.22, 0.62 + (b % 2) * 0.12, Math.sin(a) * 0.22);
          fg.add(bl);
        }
        grp.add(fg);
      };
      // Ground floor & upper floor abundant flower pots + balcony railing flowers
      [
        [-9.6, 0, -0.8, 1.15], [-3.4, 0, -0.4, 1.25], [-1.9, 0, 5.8, 1.0],
        [2.2, 0, 5.8, 1.0], [9.2, 0, -0.8, 1.15], [3.4, 0, 0.2, 1.05],
        [-9.2, 0, 8.0, 1.1], [9.0, 0, 8.0, 1.1], [-4.2, 0, 3.6, 0.9],
        [-7.5, upperH, -2.1, 0.95], [-4.5, upperH, -2.1, 0.95], [-2.4, upperH, -2.1, 0.95],
        [2.4, upperH, -2.1, 0.95], [4.8, upperH, -2.1, 0.95], [7.8, upperH, -2.1, 0.95],
        [-3.2, upperH, -8.1, 1.1], [3.2, upperH, -8.1, 1.1], [9.5, upperH, -7.8, 1.15]
      ].forEach(([fx, fy0, fz, sc]) => addFlowerPot(fx, fy0, fz, sc));

      // Spinning Pink & White Ceiling Fan overhead!
      const fanGrp = new THREE.Group();
      fanGrp.position.set(0, 7.65, 1.5);
      const fanRod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), trimMat);
      fanRod.position.y = 0.45; fanGrp.add(fanRod);

      const fanRotor = new THREE.Group();
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.26, 12), goldMat);
      fanRotor.add(hub);
      const fanLamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff5d6 }));
      fanLamp.position.y = -0.22; fanRotor.add(fanLamp);
      const bladeMat = new THREE.MeshLambertMaterial({ color: 0xffaad1, flatShading: true });
      const bladeTrim = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
      for (let b = 0; b < 5; b++) {
        const a = (b / 5) * Math.PI * 2;
        const bHolder = new THREE.Group();
        bHolder.rotation.y = a;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.05, 0.34), b % 2 === 0 ? bladeMat : bladeTrim);
        blade.position.set(1.05, 0, 0);
        blade.rotation.x = 0.14;
        bHolder.add(blade);
        fanRotor.add(bHolder);
      }
      fanGrp.add(fanRotor);
      grp.add(fanGrp);
      entry.ceilingFan = fanRotor;
    }

    g.scene.add(grp);
  }

  // ---------- 3. Door-Opening Walk-In Animation & Teleport ----------
  startTransition(entry, dir) {
    if (this.transition) return;
    const g = this.game;
    const pp = g.playerGroup.position;
    const s = entry.spec;
    this.transition = {
      entry,
      dir,
      t: 0,
      done: false,
      startPos: pp.clone(),
      walkTarget: dir === 'in'
        ? entry.doorWorldPos.clone()
        : new THREE.Vector3(s.x, s.floorY, s.z + s.halfD - 0.5)
    };
    sfx.collect();
    const ov = document.getElementById('travel-overlay');
    if (ov) {
      ov.querySelector('div').textContent = dir === 'in' ? s.palette.enterMsg : '☀️ Zurück nach draußen …';
    }
  }

  getInteraction() {
    if (this.transition) return null;
    const pp = this.game.playerGroup.position;
    const cur = findInteriorAt(pp.x, pp.z);
    if (cur) {
      const entry = this.entries.find(e => e.spec.id === cur.id);
      if (!entry) return null;
      const exitX = cur.x;
      const exitZ = cur.z + cur.halfD - 1.0;
      const de = Math.hypot(pp.x - exitX, pp.z - exitZ);
      if (de < 2.6 && Math.abs(pp.y - cur.floorY) < 2) {
        return { dist: de, label: '🚪 Nach draußen gehen', action: () => this.startTransition(entry, 'out') };
      }
      const db = Math.hypot(pp.x - entry.bedWorldPos.x, pp.z - entry.bedWorldPos.z);
      if (db < 2.8 && Math.abs(pp.y - cur.upperY) < 1.8) {
        return { dist: db, label: `🛏️ Im ${cur.title} schlafen`, action: () => this.game.houses.sleep(entry.house) };
      }
      return null;
    }

    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      if (!entry.doorWorldPos) continue;
      const d = Math.hypot(pp.x - entry.doorWorldPos.x, pp.z - entry.doorWorldPos.z);
      if (d < 3.0) {
        return { dist: d, label: `🚪 ${entry.spec.title} betreten`, action: () => this.startTransition(entry, 'in') };
      }
    }
    return null;
  }

  update(delta) {
    const g = this.game;
    const t = g.clock.elapsedTime;
    const pp = g.playerGroup.position;
    const cur = findInteriorAt(pp.x, pp.z);

    if (cur) {
      const entry = this.entries.find(e => e.spec.id === cur.id);
      if (entry) {
        if (entry.fireFlame) {
          entry.fireFlame.scale.set(1 + Math.sin(t * 9) * 0.12, 1 + Math.cos(t * 11) * 0.18, 1);
        }
        entry.bathBubbles.forEach(b => {
          const u = (t * 0.55 + b.ph) % 1;
          b.mesh.position.y = b.baseY + u * 0.75;
          b.mesh.scale.setScalar(1 - u * 0.5);
        });
        entry.aquariumFish.forEach(f => {
          const s = Math.sin(t * f.speed + f.ph);
          const c = Math.cos(t * f.speed + f.ph);
          f.mesh.position.x = s * f.range;
          f.mesh.position.y = f.baseY + Math.sin(t * 2.2 + f.ph) * 0.07;
          f.mesh.rotation.y = c >= 0 ? 0 : Math.PI;
        });
        entry.aquariumBubbles.forEach(b => {
          const u = (t * 0.65 + b.ph) % 1;
          b.mesh.position.y = b.baseY + u * 1.15;
          b.mesh.scale.setScalar(0.6 + u * 0.6);
        });
        if (entry.ceilingFan) {
          entry.ceilingFan.rotation.y = t * 3.4;
        }
      }
    }

    const tr = this.transition;
    if (!tr) return;
    tr.t += delta;
    const entry = tr.entry;
    const s = entry.spec;
    const pivot = tr.dir === 'in' ? entry.doorPivot : entry.exitDoorPivot;
    const ov = document.getElementById('travel-overlay');

    if (tr.t < 0.55) {
      const u = tr.t / 0.55;
      if (pivot) pivot.rotation.y = -u * 1.45;
      g.playerGroup.position.lerpVectors(tr.startPos, tr.walkTarget, u * 0.85);
      if (tr.t > 0.28 && ov) ov.classList.add('visible');
    } else if (!tr.done) {
      tr.done = true;
      if (pivot) pivot.rotation.y = 0;
      if (tr.dir === 'in') {
        g.playerGroup.position.set(s.x, s.floorY + 0.1, s.z + s.halfD - 2.4);
        g.playerGroup.rotation.y = Math.PI;
        g.camera.position.set(s.x, s.floorY + 6.5, s.z + s.halfD + 2.5);
      } else {
        g.playerGroup.position.copy(entry.outsideSpot);
        g.playerGroup.position.y = g.getTerrainHeight(entry.outsideSpot.x, entry.outsideSpot.z) + 0.1;
        g.camera.position.set(entry.outsideSpot.x, g.playerGroup.position.y + 6, entry.outsideSpot.z + 9);
      }
      g.playerVelY = 0;
      g.prevPlayerPos = g.playerGroup.position.clone();
      if (g.cameraDesired) g.cameraDesired.copy(g.camera.position);
      g.controls.target.set(g.playerGroup.position.x, g.playerGroup.position.y + 1.6, g.playerGroup.position.z);
      g.controls.update();
    } else if (tr.t > 0.85) {
      if (ov) ov.classList.remove('visible');
      this.transition = null;
    }
  }
}
