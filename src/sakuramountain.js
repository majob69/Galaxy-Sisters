// ==========================================
// SAKURA MOUNTAIN: a towering cherry-blossom mountain in the south (much taller than
// all other peaks), crowned with massive detailed cherry-blossom trees, drifting pink
// petals, clusters of small pink flowers, a white-and-pink suspension bridge and a
// scenic flower-lined summit path leading all the way to the top.
// ==========================================
import * as THREE from 'three';
import { bakeStaticGroup } from './bake.js';
import { WORLD_SEED, mulberry32 } from './game/shared.js';

export const SAKURA_MOUNTAIN = { x: -4, z: 84, r: 44 };

function signTexture(text) {
  const c = document.createElement('canvas');
  c.width = 340;
  c.height = 72;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(255, 240, 248, 0.94)';
  ctx.beginPath();
  ctx.roundRect(4, 6, 332, 60, 18);
  ctx.fill();
  ctx.strokeStyle = '#ff66a3';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#9c1b58';
  ctx.font = '800 25px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 170, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SakuraMountain {
  constructor(game) {
    this.game = game;
    this.rng = mulberry32(WORLD_SEED ^ 0x5a40);
    this.staticGroup = new THREE.Group();
    this.canopies = [];
    this.petals = [];

    this.buildWhitePinkSuspensionBridge();
    this.buildSummitPathAndTorii();
    this.buildMassiveSakuraTrees();
    this.buildPinkFlowers();
    this.buildFallingPetals();

    game.scene.add(bakeStaticGroup(this.staticGroup));
  }

  // ---------- 1. White-and-Pink Suspension Bridge leading up the mountain ----------
  buildWhitePinkSuspensionBridge() {
    const g = this.game;
    const bx = SAKURA_MOUNTAIN.x; // -4
    const z0 = 53.5; // Starts comfortably south of the southern lake
    const z1 = 71.5; // Reaches the scenic mid-mountain terrace
    const y0 = g.getTerrainHeight(bx, z0);
    const y1 = g.getTerrainHeight(bx, z1);
    const len = z1 - z0;
    const halfW = 2.4;
    const arch = 1.6;

    const whiteWood = new THREE.MeshLambertMaterial({ color: 0xfff7fb, flatShading: true });
    const pinkWood = new THREE.MeshLambertMaterial({ color: 0xffa8cc, flatShading: true });
    const hotPinkMat = new THREE.MeshLambertMaterial({ color: 0xff5c9e, flatShading: true });
    const ropeWhite = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const ropePink = new THREE.MeshLambertMaterial({ color: 0xff70a6 });
    const lampMat = new THREE.MeshLambertMaterial({ color: 0xffd6ea, emissive: 0xff66a3, emissiveIntensity: 1.0 });
    lampMat.userData.lantern = true;

    const deckY = (u) => y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * arch;

    // Register continuous walkable 'bridge' platform so climbing is smooth and bug-free
    const ext = 1.2;
    const def = {
      type: 'bridge',
      kind: 'wood',
      ax: bx,
      az: z0 - ext,
      bx,
      bz: z1 + ext,
      dirX: 0,
      dirZ: 1,
      len: len + ext * 2,
      y0,
      y1,
      arch,
      halfWidth: halfW,
      railLimit: halfW - 0.45
    };
    g.platforms.push(def);
    if (g.bridgeFootprints) g.bridgeFootprints.push(def);

    // Alternating white & pink wooden suspension planks
    const plankCount = 26;
    const dz = len / plankCount;
    for (let i = 0; i < plankCount; i++) {
      const u0 = i / plankCount;
      const u1 = (i + 1) / plankCount;
      const um = (u0 + u1) * 0.5;
      const zm = z0 + len * um;
      const ym = deckY(um);
      const slope = Math.atan2(deckY(u1) - deckY(u0), dz);

      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(halfW * 2, 0.2, dz * 0.86),
        i % 2 === 0 ? whiteWood : pinkWood
      );
      plank.position.set(bx, ym - 0.08, zm);
      plank.rotation.x = -slope;
      plank.receiveShadow = true;
      plank.castShadow = true;
      this.staticGroup.add(plank);

      // Decorative vertical suspension ropes every 2nd plank
      if (i % 2 === 0) {
        const sag = -Math.sin(um * Math.PI) * 0.65;
        const topY = ym + 2.0 + sag;
        [-halfW + 0.15, halfW - 0.15].forEach(ox => {
          const dropH = Math.max(0.6, topY - ym);
          const vRope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, dropH, 5), ropeWhite);
          vRope.position.set(bx + ox, ym + dropH / 2, zm);
          this.staticGroup.add(vRope);
        });
      }
    }

    // Main suspension towers at start, middle and top of the bridge
    [0, 0.5, 1].forEach((u, idx) => {
      const tz = z0 + len * u;
      const ty = deckY(u);
      const towerH = idx === 1 ? 3.2 : 4.2;
      [-halfW - 0.1, halfW + 0.1].forEach(ox => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, towerH, 8), whiteWood);
        post.position.set(bx + ox, ty + towerH / 2 - 0.4, tz);
        post.castShadow = true;
        this.staticGroup.add(post);

        // Pink decorative rings on each post
        [0.4, towerH - 0.8].forEach(ry => {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 12), hotPinkMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(bx + ox, ty + ry, tz);
          this.staticGroup.add(ring);
        });

        // Glowing pink blossom lantern on top of each post
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), lampMat);
        orb.position.set(bx + ox, ty + towerH - 0.15, tz);
        this.staticGroup.add(orb);
      });

      // Overhead pink-and-white arch beam at the entrance
      if (idx === 0) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 1.4, 0.34, 0.42), hotPinkMat);
        beam.position.set(bx, ty + towerH - 0.55, tz);
        this.staticGroup.add(beam);

        const topBeam = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 1.8, 0.22, 0.5), whiteWood);
        topBeam.position.set(bx, ty + towerH - 0.28, tz);
        this.staticGroup.add(topBeam);

        const sign = new THREE.Sprite(new THREE.SpriteMaterial({
          map: signTexture('🌸 Kirschblütenberg'),
          transparent: true,
          depthWrite: false
        }));
        sign.scale.set(5.2, 1.15, 1);
        sign.position.set(bx, ty + towerH + 0.9, tz);
        g.scene.add(sign);
      }
    });

    // Sweeping white & pink suspension cables along both sides
    [-halfW + 0.15, halfW - 0.15].forEach((ox, sideIdx) => {
      const cablePts = [];
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        const cz = z0 + len * u;
        const cy = deckY(u) + 2.15 - Math.sin(u * Math.PI) * 0.72;
        cablePts.push(new THREE.Vector3(bx + ox, cy, cz));
      }
      const curve = new THREE.CatmullRomCurve3(cablePts);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 24, 0.07, 6, false),
        sideIdx === 0 ? ropePink : ropeWhite
      );
      this.staticGroup.add(tube);

      // Lower handrail rope
      const lowPts = cablePts.map(pt => new THREE.Vector3(pt.x, pt.y - 0.85, pt.z));
      const lowTube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowPts), 24, 0.055, 6, false),
        sideIdx === 0 ? ropeWhite : ropePink
      );
      this.staticGroup.add(lowTube);
    });
  }

  // ---------- 2. Easy scenic flower-lined summit path & pink-white Torii gate ----------
  buildSummitPathAndTorii() {
    const g = this.game;
    const cx = SAKURA_MOUNTAIN.x;
    const cz = SAKURA_MOUNTAIN.z;

    const stepWhite = new THREE.MeshLambertMaterial({ color: 0xfff5fa, flatShading: true });
    const stepPink = new THREE.MeshLambertMaterial({ color: 0xffb3d1, flatShading: true });
    const postMat = new THREE.MeshLambertMaterial({ color: 0xffeef6, flatShading: true });
    const hotPink = new THREE.MeshLambertMaterial({ color: 0xff5498, flatShading: true });
    const lampMat = new THREE.MeshLambertMaterial({ color: 0xffd6eb, emissive: 0xff5c9e, emissiveIntensity: 1.0 });
    lampMat.userData.lantern = true;

    // Gentle winding stepped path from the top of the suspension bridge (z=71.5) all the way to the summit plateau (z=81)
    const pathPts = [
      new THREE.Vector3(cx, g.getTerrainHeight(cx, 71.5), 71.5),
      new THREE.Vector3(cx + 6.5, g.getTerrainHeight(cx + 6.5, 74.5), 74.5),
      new THREE.Vector3(cx + 9.0, g.getTerrainHeight(cx + 9.0, 80.0), 80.0),
      new THREE.Vector3(cx + 6.5, g.getTerrainHeight(cx + 6.5, 85.5), 85.5),
      new THREE.Vector3(cx + 1.5, g.getTerrainHeight(cx + 1.5, 88.0), 88.0),
      new THREE.Vector3(cx, g.getTerrainHeight(cx, 84.5), 84.5)
    ];
    const pathCurve = new THREE.CatmullRomCurve3(pathPts);
    const totalSteps = 56;

    for (let i = 0; i <= totalSteps; i++) {
      const u = i / totalSteps;
      const p = pathCurve.getPointAt(u);
      const tan = pathCurve.getTangentAt(u).normalize();
      const yaw = Math.atan2(tan.x, tan.z);
      const py = g.getTerrainHeight(p.x, p.z);

      // Wide, comfortable walkable stepping stone
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.55, 1.35),
        i % 3 === 0 ? stepPink : stepWhite
      );
      slab.position.set(p.x, py + 0.05, p.z);
      slab.rotation.y = yaw;
      slab.receiveShadow = true;
      this.staticGroup.add(slab);

      // Register walkable cylinder pad so walking uphill is effortless
      g.platforms.push({
        type: 'cylinder',
        x: p.x,
        z: p.z,
        radius: 1.85,
        topY: py + 0.32
      });

      // Cute pink stone lantern beside the path every 9 steps
      if (i > 0 && i % 9 === 0) {
        const left = new THREE.Vector3(-tan.z, 0, tan.x);
        const lx = p.x + left.x * 2.2;
        const lz = p.z + left.z * 2.2;
        const ly = g.getTerrainHeight(lx, lz);
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.2, 6), postMat);
        ped.position.set(lx, ly + 0.6, lz);
        this.staticGroup.add(ped);
        const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lampMat);
        bulb.position.set(lx, ly + 1.38, lz);
        this.staticGroup.add(bulb);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.25, 6), hotPink);
        cap.position.set(lx, ly + 1.66, lz);
        this.staticGroup.add(cap);
      }
    }

    // Ornate white-and-pink Torii summit gate welcoming you onto the peak!
    const gx = cx;
    const gz = 88.2;
    const gy = g.getTerrainHeight(gx, gz);
    [-2.1, 2.1].forEach(ox => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.2, 10), hotPink);
      col.position.set(gx + ox, gy + 2.6, gz);
      col.castShadow = true;
      this.staticGroup.add(col);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.55, 10), stepWhite);
      base.position.set(gx + ox, gy + 0.25, gz);
      this.staticGroup.add(base);
    });
    const lintel1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.34, 0.44), stepWhite);
    lintel1.position.set(gx, gy + 4.3, gz);
    this.staticGroup.add(lintel1);
    const lintel2 = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.46, 0.62), hotPink);
    lintel2.position.set(gx, gy + 5.15, gz);
    this.staticGroup.add(lintel2);

    const peakLight = new THREE.PointLight(0xff99c8, 2.2, 34);
    peakLight.position.set(gx, gy + 4.5, cz);
    g.scene.add(peakLight);
  }

  // ---------- 3. Massive, highly detailed Cherry Blossom Trees ----------
  createDetailedSakuraTree(x, y, z, scale = 1) {
    const barkMat = new THREE.MeshLambertMaterial({ color: 0x4b2e26, flatShading: true });
    const barkDark = new THREE.MeshLambertMaterial({ color: 0x361f1a, flatShading: true });
    const blossomMats = [
      new THREE.MeshLambertMaterial({ color: 0xffb7d5, emissive: 0x380b20, emissiveIntensity: 0.2, flatShading: false }),
      new THREE.MeshLambertMaterial({ color: 0xff85b8, emissive: 0x3a0a22, emissiveIntensity: 0.22, flatShading: false }),
      new THREE.MeshLambertMaterial({ color: 0xffd6e8, emissive: 0x2c0d1c, emissiveIntensity: 0.18, flatShading: false }),
      new THREE.MeshLambertMaterial({ color: 0xfff0f6, emissive: 0x26101b, emissiveIntensity: 0.16, flatShading: false })
    ];

    const tree = new THREE.Group();
    tree.position.set(x, y - 0.35, z);

    // Massive gnarled trunk
    const trunkH = 6.2 * scale;
    const rBot = 1.05 * scale;
    const rTop = 0.58 * scale;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, trunkH, 10), barkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    // 5 flaring roots gripping the mountainside
    for (let r = 0; r < 5; r++) {
      const a = (r / 5) * Math.PI * 2 + this.rng() * 0.4;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.38 * scale, 2.2 * scale, 7), barkDark);
      root.position.set(Math.cos(a) * 0.95 * scale, 0.55 * scale, Math.sin(a) * 0.95 * scale);
      root.rotation.set(Math.sin(a) * 0.95, 0, -Math.cos(a) * 0.95);
      tree.add(root);
    }

    // 5 spreading main boughs, each crowned with rich layered pink blossom clusters
    const branchCount = 5;
    for (let b = 0; b < branchCount; b++) {
      const a = (b / branchCount) * Math.PI * 2 + this.rng() * 0.45;
      const bLen = (3.4 + this.rng() * 1.4) * scale;
      const tilt = 0.62 + this.rng() * 0.22;
      const bough = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.36 * scale, bLen, 8), barkMat);
      const bx = Math.cos(a) * Math.sin(tilt) * (bLen * 0.5);
      const by = trunkH * 0.78 + Math.cos(tilt) * (bLen * 0.5);
      const bz = Math.sin(a) * Math.sin(tilt) * (bLen * 0.5);
      bough.position.set(bx, by, bz);
      bough.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
      bough.castShadow = true;
      tree.add(bough);

      // Tip of this bough -> lush cluster of 3 overlapping blossom puffs
      const tipX = Math.cos(a) * Math.sin(tilt) * bLen;
      const tipY = trunkH * 0.78 + Math.cos(tilt) * bLen;
      const tipZ = Math.sin(a) * Math.sin(tilt) * bLen;

      for (let c = 0; c < 3; c++) {
        const cr = (2.2 + this.rng() * 0.95) * scale;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(cr, 12, 10), blossomMats[(b + c) % blossomMats.length]);
        puff.scale.set(1.2, 0.72, 1.2);
        puff.position.set(
          tipX + (this.rng() - 0.5) * 2.0 * scale,
          tipY + (this.rng() - 0.2) * 1.3 * scale,
          tipZ + (this.rng() - 0.5) * 2.0 * scale
        );
        puff.castShadow = true;
        tree.add(puff);
      }
    }

    // Lush central crown dome tying the whole canopy together
    for (let k = 0; k < 3; k++) {
      const cr = (3.2 - k * 0.45) * scale;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(cr, 14, 10), blossomMats[k % blossomMats.length]);
      dome.scale.set(1.25, 0.75, 1.25);
      dome.position.set((this.rng() - 0.5) * 1.2 * scale, trunkH + (1.2 + k * 0.85) * scale, (this.rng() - 0.5) * 1.2 * scale);
      dome.castShadow = true;
      tree.add(dome);
    }

    this.staticGroup.add(tree);
    this.game.colliders.push({ type: 'cylinder', x, z, radius: rBot * 0.85, minY: y - 1, maxY: y + trunkH });
    this.canopies.push({ x, y: y + trunkH + 1.8 * scale, z, r: 5.2 * scale });
  }

  buildMassiveSakuraTrees() {
    const g = this.game;
    const cx = SAKURA_MOUNTAIN.x;
    const cz = SAKURA_MOUNTAIN.z;

    // 1. Gigantic Sacred Cherry Blossom Tree crowning the summit!
    const topY = g.getTerrainHeight(cx, cz - 1.5);
    this.createDetailedSakuraTree(cx, topY, cz - 1.5, 1.6);

    // 2. Massive Cherry Blossom Trees ringing the slopes and terraces of the mountain
    const placements = [
      // Upper slopes around the summit
      { x: cx - 10, z: cz - 6, s: 1.2 },
      { x: cx + 11, z: cz - 4, s: 1.15 },
      { x: cx - 12, z: cz + 6, s: 1.15 },
      { x: cx + 13, z: cz + 6, s: 1.1 },
      { x: cx - 4, z: cz + 11, s: 1.05 },
      // Mid-mountain slopes (visible from the entire valley!)
      { x: cx - 20, z: cz - 14, s: 1.3 },
      { x: cx + 18, z: cz - 14, s: 1.25 },
      { x: cx - 24, z: cz - 2, s: 1.2 },
      { x: cx + 24, z: cz - 1, s: 1.25 },
      { x: cx - 14, z: cz - 19, s: 1.15 },
      { x: cx + 12, z: cz - 20, s: 1.15 },
      // Framing the suspension bridge approach
      { x: cx - 10, z: 58, s: 1.05 },
      { x: cx + 9, z: 59, s: 1.1 },
      { x: cx - 12, z: 68, s: 1.15 },
      { x: cx + 11, z: 68, s: 1.1 }
    ];

    placements.forEach(p => {
      const py = g.getTerrainHeight(p.x, p.z);
      this.createDetailedSakuraTree(p.x, py, p.z, p.s);
    });
  }

  // ---------- 4. Many detailed small pink flowers across the mountain ----------
  buildPinkFlowers() {
    const g = this.game;
    const cx = SAKURA_MOUNTAIN.x;
    const cz = SAKURA_MOUNTAIN.z;
    const stemMat = new THREE.MeshLambertMaterial({ color: 0x3b8c47 });
    const centerMat = new THREE.MeshLambertMaterial({ color: 0xfff3a3 });
    const petalMats = [
      new THREE.MeshLambertMaterial({ color: 0xff5ca8 }),
      new THREE.MeshLambertMaterial({ color: 0xff85c0 }),
      new THREE.MeshLambertMaterial({ color: 0xffb3d9 }),
      new THREE.MeshLambertMaterial({ color: 0xf72585 })
    ];

    for (let i = 0; i < 165; i++) {
      const a = this.rng() * Math.PI * 2;
      const r = 3.5 + Math.sqrt(this.rng()) * 36;
      const fx = cx + Math.cos(a) * r;
      const fz = cz + Math.sin(a) * r;
      if (fz < 49 || fz > 95) continue;
      if (g.isNearWater(fx, fz, 1.5)) continue;

      const fy = g.getTerrainHeight(fx, fz);
      const fl = new THREE.Group();
      fl.position.set(fx, fy, fz);
      const sc = 0.85 + this.rng() * 0.55;
      fl.scale.setScalar(sc);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.28, 5), stemMat);
      stem.position.y = 0.14;
      fl.add(stem);

      const center = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), centerMat);
      center.position.y = 0.29;
      fl.add(center);

      const pMat = petalMats[i % petalMats.length];
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const pet = new THREE.Mesh(new THREE.SphereGeometry(0.1, 5, 5), pMat);
        pet.scale.set(1.15, 0.45, 1.15);
        pet.position.set(Math.cos(pa) * 0.17, 0.27, Math.sin(pa) * 0.17);
        fl.add(pet);
      }

      this.staticGroup.add(fl);
    }
  }

  // ---------- 5. Drifting pink cherry-blossom petals falling from the massive trees ----------
  buildFallingPetals() {
    if (!this.canopies.length) return;
    const colors = [0xff70a6, 0xff99c8, 0xffb7d5, 0xffd6e8, 0xff4d94];
    const mats = colors.map(c => new THREE.MeshBasicMaterial({
      color: c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9
    }));
    const geo = new THREE.PlaneGeometry(0.24, 0.3);
    const count = 280;

    for (let i = 0; i < count; i++) {
      const canopy = this.canopies[i % this.canopies.length];
      const mesh = new THREE.Mesh(geo, mats[i % mats.length]);
      const a = this.rng() * Math.PI * 2;
      const dist = this.rng() * canopy.r;
      const startY = canopy.y - this.rng() * 9.0;
      mesh.position.set(canopy.x + Math.cos(a) * dist, startY, canopy.z + Math.sin(a) * dist);
      mesh.rotation.set(this.rng() * Math.PI, this.rng() * Math.PI, this.rng() * Math.PI);
      this.game.scene.add(mesh);

      this.petals.push({
        mesh,
        canopy,
        fall: 1.0 + this.rng() * 1.4,
        sway: this.rng() * 100,
        swaySp: 0.9 + this.rng() * 0.9,
        rx: (this.rng() - 0.5) * 2.5,
        ry: (this.rng() - 0.5) * 2.8,
        rz: (this.rng() - 0.5) * 2.2
      });
    }
  }

  update(delta = 0.016) {
    const g = this.game;
    const pp = g.playerGroup.position;
    // Animate drifting pink petals whenever player is in the valley (visible from afar too!)
    if (pp.x > 300 || pp.x < -300 || pp.z < -120) return;
    const t = g.clock.elapsedTime;

    for (let i = 0; i < this.petals.length; i++) {
      const pt = this.petals[i];
      const m = pt.mesh;
      m.position.y -= pt.fall * delta;
      m.position.x += Math.sin(t * pt.swaySp + pt.sway) * 0.85 * delta;
      m.position.z += Math.cos(t * pt.swaySp * 0.8 + pt.sway) * 0.85 * delta;
      m.rotation.x += pt.rx * delta;
      m.rotation.y += pt.ry * delta;
      m.rotation.z += pt.rz * delta;

      const ground = g.getTerrainHeight(m.position.x, m.position.z);
      if (m.position.y < ground + 0.15) {
        const c = pt.canopy;
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * c.r;
        m.position.set(c.x + Math.cos(a) * d, c.y + Math.random() * 1.5, c.z + Math.sin(a) * d);
      }
    }
  }
}
