// ==========================================
// WINTERLAND: a vast, open snow-covered region behind the northern mountains,
// reachable on foot over a snowy mountain pass. Decorated with snow-covered firs,
// glowing ice crystals, a large frozen lake and a big walkable ice cave.
// ==========================================
import * as THREE from 'three';
import { simplex2, smoothstep } from './landscape.js';
import { bakeStaticGroup } from './bake.js';
import { WORLD_SEED, mulberry32 } from './game/shared.js';

export const WINTER = { x: 0, z: -215, r: 88 };
export const WINTER_LAKE = { x: -24, z: -200, r: 23 };
export const WINTER_CAVE = { x: 34, z: -234 };
export const WINTER_PASS = { x: -24, zStart: -78, zEnd: -132, halfW: 7.5 };

const FLOOR_Y = 6.0;
const LAKE_Y = 5.45;
const FLAKES = 1200;
const BOX = 28;

export function inWinterArea(x, z) {
  return z < -122 && Math.abs(x) < 130;
}

export function inWinterPass(x, z) {
  return z <= WINTER_PASS.zStart && z >= WINTER_PASS.zEnd && Math.abs(x - WINTER_PASS.x) <= WINTER_PASS.halfW;
}

export function winterHeight(x, z) {
  const lx = x - WINTER.x;
  const lz = z - WINTER.z;
  const r = Math.hypot(lx, lz);

  // Vast, gentle open snow plains
  let h = FLOOR_Y
    + simplex2(lx * 0.018 + 2.1, lz * 0.018 - 1.3) * 1.4
    + simplex2(lx * 0.055 - 4.7, lz * 0.055 + 3.2) * 0.35;

  // Flatten the frozen lake basin cleanly
  const dl = Math.hypot(x - WINTER_LAKE.x, z - WINTER_LAKE.z);
  if (dl < WINTER_LAKE.r + 8) {
    const k = 1 - smoothstep(WINTER_LAKE.r - 1, WINTER_LAKE.r + 8, dl);
    h += (LAKE_Y - h) * k;
  }

  // Flatten the floor in and right in front of the big cave
  const dc = Math.hypot(x - WINTER_CAVE.x, z - (WINTER_CAVE.z + 4));
  if (dc < 22) {
    const k = 1 - smoothstep(12, 22, dc);
    h += (FLOOR_Y - h) * k;
  }

  // Flatten the pass arrival apron
  const dp = Math.hypot(x - WINTER_PASS.x, z - WINTER_PASS.zEnd);
  if (dp < 16) {
    const k = 1 - smoothstep(8, 16, dp);
    h += (FLOOR_Y - h) * k;
  }

  // Distant snowy mountain rim around the open plain (with gap at the pass entrance)
  const nearPass = Math.abs(x - WINTER_PASS.x) < 14 && z > WINTER.z + 55;
  if (!nearPass) {
    h += smoothstep(WINTER.r - 10, WINTER.r + 14, r) * 24;
  }
  return h;
}

function createSnowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f3f8ff';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 3.5;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(215, 232, 252, 0.45)' : 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

function createFrozenLakeTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 256);
  grad.addColorStop(0, '#9be4ff');
  grad.addColorStop(0.55, '#b8ecff');
  grad.addColorStop(0.85, '#dff6ff');
  grad.addColorStop(1, '#f4fbff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle ice cracks and frozen sheen lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.6;
  let s = 4219;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 28; i++) {
    let x = 80 + rnd() * 352;
    let y = 80 + rnd() * 352;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (rnd() - 0.5) * 65;
      y += (rnd() - 0.5) * 65;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Glossy white snow drifts near the edge
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 185 + rnd() * 60;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(256 + Math.cos(a) * rad, 256 + Math.sin(a) * rad, 6 + rnd() * 14, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function signTexture(text) {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 72;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(30, 55, 95, 0.9)';
  ctx.beginPath();
  ctx.roundRect(4, 6, 312, 60, 16);
  ctx.fill();
  ctx.strokeStyle = '#aee8ff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WinterLand {
  constructor(game) {
    this.game = game;
    this.rng = mulberry32(WORLD_SEED ^ 0x7719);
    this.staticGroup = new THREE.Group();
    this.buildGround();
    this.buildMountainPass();
    this.buildFrozenLake();
    this.buildIceCave();
    this.buildSnowFirs();
    this.buildIceCrystals();
    this.buildSnowfall();
    game.scene.add(bakeStaticGroup(this.staticGroup));
  }

  // ---------- 1. Vast open snow terrain ----------
  buildGround() {
    const size = 230;
    const segs = 110;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + WINTER.x;
      const wz = pos.getZ(i) + WINTER.z;
      const wy = winterHeight(wx, wz);
      pos.setY(i, wy);
      // Slight bluish tint on higher mountain slopes, pure crisp white on plains
      const slopeTint = Math.min(1, Math.max(0, (wy - 9) / 18));
      colors[i * 3] = 0.97 - slopeTint * 0.14;
      colors[i * 3 + 1] = 0.98 - slopeTint * 0.08;
      colors[i * 3 + 2] = 1.0;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({
      map: createSnowTexture(),
      vertexColors: true,
      flatShading: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(WINTER.x, 0, WINTER.z);
    mesh.receiveShadow = true;
    this.game.scene.add(mesh);
  }

  // ---------- 2. Walkable snowy mountain pass connecting valley -> winterland ----------
  buildMountainPass() {
    const g = this.game;
    const { x: px, zStart, zEnd, halfW } = WINTER_PASS;
    const steps = 18;
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xeef6ff, flatShading: true });
    const railMat = new THREE.MeshLambertMaterial({ color: 0x8d5a34, flatShading: true });
    const lampMat = new THREE.MeshLambertMaterial({ color: 0xbfefff, emissive: 0x55ccff, emissiveIntensity: 0.9 });
    lampMat.userData.lantern = true;

    const startY = g.heightfield.height(px, zStart);
    const endY = winterHeight(px, zEnd);
    const peakY = Math.max(startY, endY) + 9.5;
    const dz = (zEnd - zStart) / steps;

    const yAt = (u) => {
      const base = startY + (endY - startY) * u;
      const arch = Math.sin(u * Math.PI) * (peakY - (startY + endY) * 0.5);
      return base + arch;
    };

    for (let i = 0; i < steps; i++) {
      const u0 = i / steps;
      const u1 = (i + 1) / steps;
      const um = (u0 + u1) * 0.5;
      const zm = zStart + (zEnd - zStart) * um;
      const ym = yAt(um);
      const segLen = Math.abs(dz) + 0.6;
      const w = halfW * 1.75;

      // Thick snowy stone slab forming a smooth walkable bridge-pass over the northern ridge
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 2.4, segLen), snowMat);
      slab.position.set(px, ym - 1.2, zm);
      const slopeAngle = Math.atan2(yAt(u1) - yAt(u0), Math.abs(dz));
      slab.rotation.x = slopeAngle;
      slab.receiveShadow = true;
      slab.castShadow = true;
      this.staticGroup.add(slab);

      // Register walkable platform box so player walks smoothly over the pass
      g.platforms.push({
        type: 'box',
        minX: px - w / 2,
        maxX: px + w / 2,
        minZ: Math.min(zStart + dz * i, zStart + dz * (i + 1)) - 0.3,
        maxZ: Math.max(zStart + dz * i, zStart + dz * (i + 1)) + 0.3,
        topY: ym
      });

      // Lantern posts every 4 segments so the mountain pass is easy to spot from the valley
      if (i % 4 === 0 || i === steps - 1) {
        [-w / 2 + 0.6, w / 2 - 0.6].forEach(ox => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.4, 6), railMat);
          post.position.set(px + ox, ym + 1.2, zm);
          this.staticGroup.add(post);
          const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), lampMat);
          orb.position.set(px + ox, ym + 2.55, zm);
          this.staticGroup.add(orb);
        });
      }
    }

    // Signpost at the valley entrance of the mountain pass
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({
      map: signTexture('❄️ Schneeland (über den Berg)'),
      transparent: true,
      depthWrite: false
    }));
    sign.scale.set(5.2, 1.2, 1);
    sign.position.set(px, startY + 3.6, zStart + 1.5);
    g.scene.add(sign);
  }

  // ---------- 3. Large frozen lake ----------
  buildFrozenLake() {
    const g = this.game;
    const { x: lx, z: lz, r: lr } = WINTER_LAKE;
    const iceMat = new THREE.MeshPhongMaterial({
      map: createFrozenLakeTexture(),
      color: 0xdff6ff,
      specular: 0xffffff,
      shininess: 110,
      transparent: true,
      opacity: 0.94
    });
    const ice = new THREE.Mesh(new THREE.CircleGeometry(lr, 48), iceMat);
    ice.rotation.x = -Math.PI / 2;
    ice.position.set(lx, LAKE_Y + 0.06, lz);
    ice.receiveShadow = true;
    g.scene.add(ice);

    // Subtle snow-covered boulders around part of the frozen lake shore
    const rockMat = new THREE.MeshLambertMaterial({ color: 0xb0c4d8, flatShading: true });
    const capMat = new THREE.MeshLambertMaterial({ color: 0xf6fbff, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + this.rng() * 0.25;
      const dist = lr + 0.6 + this.rng() * 1.8;
      const rx = lx + Math.cos(a) * dist;
      const rz = lz + Math.sin(a) * dist;
      const ry = winterHeight(rx, rz);
      const rad = 0.7 + this.rng() * 0.9;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 0), rockMat);
      rock.scale.set(1.2, 0.7, 1.0);
      rock.position.set(rx, ry + rad * 0.28, rz);
      rock.rotation.y = this.rng() * Math.PI;
      this.staticGroup.add(rock);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.85, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat);
      cap.scale.set(1.15, 0.45, 0.95);
      cap.position.set(rx, ry + rad * 0.52, rz);
      this.staticGroup.add(cap);
    }
  }

  // ---------- 4. Big walkable ice & rock cave ----------
  buildIceCave() {
    const g = this.game;
    const { x: cx, z: cz } = WINTER_CAVE;
    const by = FLOOR_Y;

    const rockMat = new THREE.MeshLambertMaterial({ color: 0x6f849c, flatShading: true });
    const darkRockMat = new THREE.MeshLambertMaterial({ color: 0x4b5e75, flatShading: true });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf4f9ff, flatShading: true });
    const icicleMat = new THREE.MeshPhongMaterial({
      color: 0xc2f0ff,
      emissive: 0x2a78a8,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.88,
      shininess: 95,
      flatShading: true
    });

    const caveW = 14;
    const caveD = 20;
    const caveH = 8.5;

    // Arched cave ribs forming a grand deep tunnel (open to +Z south)
    const archCount = 9;
    for (let i = 0; i < archCount; i++) {
      const zOff = (caveD / 2) - i * (caveD / (archCount - 1)); // +10 (entrance) to -10 (back)
      const shrink = 1 - (i / archCount) * 0.14;
      const archR = (caveW / 2) * shrink;
      const segments = 11;
      for (let s = 0; s <= segments; s++) {
        const ang = (s / segments) * Math.PI; // 0 (right) .. PI (left)
        const bx = Math.cos(ang) * archR;
        const byOff = Math.sin(ang) * (caveH * shrink);
        const block = new THREE.Mesh(
          new THREE.DodecahedronGeometry(2.5 + (i === 0 ? 0.4 : 0), 0),
          s > 2 && s < segments - 2 ? rockMat : darkRockMat
        );
        block.position.set(cx + bx, by + byOff, cz + zOff);
        block.scale.set(1.1, 0.95, 1.35);
        block.rotation.set(this.rng(), this.rng(), this.rng());
        block.castShadow = true;
        block.receiveShadow = true;
        this.staticGroup.add(block);
      }
    }

    // Thick snowy mountain mound resting on top of the cave
    const roofMound = new THREE.Mesh(
      new THREE.SphereGeometry(13.5, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      snowMat
    );
    roofMound.scale.set(1.05, 0.65, 1.25);
    roofMound.position.set(cx, by + 4.8, cz - 1.5);
    roofMound.receiveShadow = true;
    this.staticGroup.add(roofMound);

    // Solid back wall closing the far end of the cave (-Z)
    for (let j = -2; j <= 2; j++) {
      for (let k = 0; k < 3; k++) {
        const wallRock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), darkRockMat);
        wallRock.position.set(cx + j * 2.4, by + 1.4 + k * 2.5, cz - caveD / 2 - 0.8);
        wallRock.rotation.set(this.rng(), this.rng(), this.rng());
        this.staticGroup.add(wallRock);
      }
    }

    // Smooth icy floor inside the cave
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(caveW + 2, caveD + 2),
      new THREE.MeshLambertMaterial({ color: 0xcbe8f8 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, by + 0.05, cz);
    floor.receiveShadow = true;
    this.staticGroup.add(floor);

    // Hanging icicles along the cave entrance arch
    for (let i = 0; i < 11; i++) {
      const ang = 0.25 + (i / 10) * (Math.PI - 0.5);
      const ix = cx + Math.cos(ang) * (caveW / 2 - 1.0);
      const iy = by + Math.sin(ang) * (caveH - 1.2);
      const len = 1.1 + this.rng() * 1.4;
      const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.22, len, 5), icicleMat);
      icicle.rotation.x = Math.PI;
      icicle.position.set(ix, iy - len / 2, cz + caveD / 2 + 0.8);
      this.staticGroup.add(icicle);
    }

    // Glowing ice crystals lining the inside of the cave
    [
      { x: cx - 4.2, z: cz + 4.5, s: 1.3 },
      { x: cx + 4.3, z: cz + 3.0, s: 1.4 },
      { x: cx - 4.0, z: cz - 2.5, s: 1.6 },
      { x: cx + 3.8, z: cz - 4.0, s: 1.5 },
      { x: cx, z: cz - 7.5, s: 2.1 }
    ].forEach(c => this.addCrystalCluster(c.x, by, c.z, c.s));

    // Soft glowing blue light inside the cave
    const caveLight = new THREE.PointLight(0x7fe0ff, 2.2, 26);
    caveLight.position.set(cx, by + 4.2, cz - 2);
    g.scene.add(caveLight);

    // Colliders for left wall, right wall, and back wall (entrance at +Z remains wide open!)
    g.colliders.push(
      { type: 'box', minX: cx - caveW / 2 - 2.2, maxX: cx - caveW / 2 + 1.2, minZ: cz - caveD / 2 - 2, maxZ: cz + caveD / 2 + 1, minY: by - 1, maxY: by + caveH },
      { type: 'box', minX: cx + caveW / 2 - 1.2, maxX: cx + caveW / 2 + 2.2, minZ: cz - caveD / 2 - 2, maxZ: cz + caveD / 2 + 1, minY: by - 1, maxY: by + caveH },
      { type: 'box', minX: cx - caveW / 2 - 2, maxX: cx + caveW / 2 + 2, minZ: cz - caveD / 2 - 3, maxZ: cz - caveD / 2 + 1.0, minY: by - 1, maxY: by + caveH }
    );
  }

  // ---------- 5. Snow-covered fir trees (placed loosely so the plain stays wide & open) ----------
  okDecorSpot(x, z, pad = 2.5) {
    const r = Math.hypot(x - WINTER.x, z - WINTER.z);
    if (r > WINTER.r - 8) return false;
    // Keep frozen lake open
    if (Math.hypot(x - WINTER_LAKE.x, z - WINTER_LAKE.z) < WINTER_LAKE.r + pad + 2) return false;
    // Keep cave interior and entrance open
    if (Math.hypot(x - WINTER_CAVE.x, z - (WINTER_CAVE.z + 4)) < 18 + pad) return false;
    // Keep mountain pass entrance open
    if (Math.hypot(x - WINTER_PASS.x, z - WINTER_PASS.zEnd) < 13 + pad) return false;
    return true;
  }

  buildSnowFirs() {
    const g = this.game;
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5c3e26, flatShading: true });
    const needleMat = new THREE.MeshLambertMaterial({ color: 0x265445, flatShading: true });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf7fbff, flatShading: true });

    const spots = [];
    for (let i = 0; i < 600 && spots.length < 40; i++) {
      const a = this.rng() * Math.PI * 2;
      // Bias trees towards the outer half of the plain so the center feels big & open
      const r = 28 + Math.pow(this.rng(), 0.7) * (WINTER.r - 36);
      const x = WINTER.x + Math.cos(a) * r;
      const z = WINTER.z + Math.sin(a) * r;
      if (!this.okDecorSpot(x, z, 3.0)) continue;
      if (spots.some(s => Math.hypot(s.x - x, s.z - z) < 6.5)) continue;
      spots.push({ x, z });
    }

    spots.forEach(sp => {
      const y = winterHeight(sp.x, sp.z);
      const sc = 0.85 + this.rng() * 0.65;
      const tree = new THREE.Group();
      tree.position.set(sp.x, y, sp.z);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * sc, 0.36 * sc, 1.6 * sc, 7), trunkMat);
      trunk.position.y = 0.8 * sc;
      trunk.castShadow = true;
      tree.add(trunk);

      // 3 layered pine tiers, each with a thick white snow cap
      [
        { y: 2.2, r: 2.1, h: 2.3 },
        { y: 3.7, r: 1.6, h: 2.0 },
        { y: 5.0, r: 1.05, h: 1.6 }
      ].forEach(t => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r * sc, t.h * sc, 7), needleMat);
        cone.position.y = t.y * sc;
        cone.castShadow = true;
        tree.add(cone);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.86 * sc, t.h * 0.56 * sc, 7), snowMat);
        cap.position.y = (t.y + t.h * 0.24) * sc;
        tree.add(cap);
      });

      this.staticGroup.add(tree);
      g.colliders.push({ type: 'cylinder', x: sp.x, z: sp.z, radius: 0.45 * sc, minY: y - 1, maxY: y + 5 * sc });
    });
  }

  // ---------- 6. Glowing ice crystal clusters ----------
  addCrystalCluster(x, y, z, scale = 1) {
    const mat = new THREE.MeshPhongMaterial({
      color: 0xaef0ff,
      emissive: 0x3596d6,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.9,
      shininess: 110,
      flatShading: true
    });
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    const spikes = 3 + Math.floor(this.rng() * 3);
    for (let i = 0; i < spikes; i++) {
      const h = (1.3 + this.rng() * 1.5) * scale;
      const r = (0.24 + this.rng() * 0.2) * scale;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), mat);
      const a = (i / spikes) * Math.PI * 2 + this.rng() * 0.5;
      const tilt = i === 0 ? 0.08 : 0.22 + this.rng() * 0.28;
      shard.position.set(Math.cos(a) * r * 1.1, h * 0.44, Math.sin(a) * r * 1.1);
      shard.rotation.set(Math.sin(a) * tilt, this.rng() * Math.PI, -Math.cos(a) * tilt);
      shard.castShadow = true;
      grp.add(shard);
    }
    this.staticGroup.add(grp);
    this.game.colliders.push({ type: 'cylinder', x, z, radius: 0.65 * scale, minY: y - 1, maxY: y + 2.5 * scale });
  }

  buildIceCrystals() {
    const spots = [];
    for (let i = 0; i < 400 && spots.length < 26; i++) {
      const a = this.rng() * Math.PI * 2;
      const r = 12 + this.rng() * (WINTER.r - 22);
      const x = WINTER.x + Math.cos(a) * r;
      const z = WINTER.z + Math.sin(a) * r;
      if (!this.okDecorSpot(x, z, 1.5)) continue;
      if (spots.some(s => Math.hypot(s.x - x, s.z - z) < 7)) continue;
      spots.push({ x, z });
    }
    spots.forEach(sp => {
      const y = winterHeight(sp.x, sp.z);
      this.addCrystalCluster(sp.x, y, sp.z, 0.8 + this.rng() * 0.75);
    });
  }

  // ---------- 7. Gentle snowfall over the winterland ----------
  buildSnowfall() {
    const pos = new Float32Array(FLAKES * 3);
    const seed = new Float32Array(FLAKES);
    for (let i = 0; i < FLAKES; i++) {
      pos[i * 3] = (this.rng() - 0.5) * BOX * 2;
      pos[i * 3 + 1] = this.rng() * BOX;
      pos[i * 3 + 2] = (this.rng() - 0.5) * BOX * 2;
      seed[i] = this.rng() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.snowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uCenter: { value: new THREE.Vector3() },
        uOpacity: { value: 0 }
      },
      vertexShader: `
        attribute float aSeed;
        uniform float uTime;
        uniform vec3 uCenter;
        void main() {
          vec3 p = position;
          p.y = mod(p.y - uTime * (1.5 + fract(aSeed) * 1.1), ${BOX.toFixed(1)}) - ${(BOX * 0.35).toFixed(1)};
          p.x = mod(p.x + sin(uTime * 0.7 + aSeed) * 1.2 + ${BOX.toFixed(1)}, ${(BOX * 2).toFixed(1)}) - ${BOX.toFixed(1)};
          p.z = mod(p.z + cos(uTime * 0.6 + aSeed) * 1.2 + ${BOX.toFixed(1)}, ${(BOX * 2).toFixed(1)}) - ${BOX.toFixed(1)};
          vec4 mv = modelViewMatrix * vec4(p + uCenter, 1.0);
          gl_PointSize = clamp(120.0 / -mv.z, 2.0, 6.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uOpacity;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float a = smoothstep(0.5, 0.1, d) * uOpacity;
          gl_FragColor = vec4(0.95, 0.98, 1.0, a);
        }`
    });
    this.flakes = new THREE.Points(geo, this.snowMat);
    this.flakes.frustumCulled = false;
    this.flakes.visible = false;
    this.game.scene.add(this.flakes);
  }

  update() {
    const g = this.game;
    const cam = g.camera.position;
    const inZone = cam.z < -112 && Math.abs(cam.x) < 130;
    this.flakes.visible = inZone;
    if (inZone) {
      const fade = smoothstep(-112, -135, cam.z);
      this.snowMat.uniforms.uTime.value = g.clock.elapsedTime;
      this.snowMat.uniforms.uCenter.value.copy(cam);
      this.snowMat.uniforms.uOpacity.value = fade * 0.85;
    }
  }
}
