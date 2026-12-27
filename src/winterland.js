// ==========================================
// WINTERLAND: a vast, open snow-covered region behind the northern mountains,
// reachable on foot over a snowy mountain pass. Features snow-covered firs,
// glowing ice crystals, a large frozen lake, and a huge cavern with abandoned
// mine shafts, a pickaxe chest, minable iron/copper/gold ores, and a full
// connected rail network with an accelerating minecart.
// ==========================================
import * as THREE from 'three';
import { simplex2, smoothstep } from './landscape.js';
import { bakeStaticGroup } from './bake.js';
import { WORLD_SEED, mulberry32, sfx } from './game/shared.js';
import { createCritterLite, animateCritter } from './critters.js';
import { blinkFace } from './characters.js';
import { createSoftSpriteTexture } from './water.js';

export const WINTER = { x: 0, z: -215, r: 88 };
export const WINTER_LAKE = { x: -24, z: -200, r: 23 };
export const WINTER_CAVE = { x: 34, z: -234 };
export const WINTER_PASS = { x: -24, zStart: -72, zEnd: -132, halfW: 6.8 };

const FLOOR_Y = 6.0;
const LAKE_Y = 5.45;
const FLAKES = 1200;
const BOX = 28;
const ORE_RESPAWN = 45;

const ORE_DEFS = {
  iron: { id: 'iron', name: 'Eisen', icon: '⚙️', color: 0xcbd5e1, emissive: 0x334155, xp: 12 },
  copper: { id: 'copper', name: 'Kupfer', icon: '🟠', color: 0xe67e45, emissive: 0x6b2d0c, xp: 10 },
  gold: { id: 'gold', name: 'Gold', icon: '✨', color: 0xffd700, emissive: 0x996500, xp: 20 }
};

export function inMineArea(x, z) {
  const cx = WINTER_CAVE.x;
  const cz = WINTER_CAVE.z;
  return x >= cx - 42 && x <= cx + 42 && z >= cz - 82 && z <= cz + 18;
}

export function inWinterArea(x, z) {
  return (z < -122 && Math.abs(x) < 130) || inMineArea(x, z);
}

export function inWinterPass(x, z) {
  return z <= WINTER_PASS.zStart && z >= WINTER_PASS.zEnd && Math.abs(x - WINTER_PASS.x) <= WINTER_PASS.halfW;
}

export function winterHeight(x, z) {
  // Keep the entire big cave and all connected mine shafts completely flat at FLOOR_Y
  if (inMineArea(x, z)) return FLOOR_Y;

  const lx = x - WINTER.x;
  const lz = z - WINTER.z;
  const r = Math.hypot(lx, lz);

  // Vast, flat & gently rolling open snow plain (no mountains inside the biome)
  let h = FLOOR_Y
    + simplex2(lx * 0.018 + 2.1, lz * 0.018 - 1.3) * 0.55
    + simplex2(lx * 0.055 - 4.7, lz * 0.055 + 3.2) * 0.18;

  // Flatten the frozen lake basin cleanly
  const dl = Math.hypot(x - WINTER_LAKE.x, z - WINTER_LAKE.z);
  if (dl < WINTER_LAKE.r + 8) {
    const k = 1 - smoothstep(WINTER_LAKE.r - 1, WINTER_LAKE.r + 8, dl);
    h += (LAKE_Y - h) * k;
  }

  // Smooth transition right in front of the big cave entrance
  const dc = Math.hypot(x - WINTER_CAVE.x, z - (WINTER_CAVE.z + 18));
  if (dc < 24) {
    const k = 1 - smoothstep(12, 24, dc);
    h += (FLOOR_Y - h) * k;
  }

  // Flatten the pass arrival apron
  const dp = Math.hypot(x - WINTER_PASS.x, z - WINTER_PASS.zEnd);
  if (dp < 18) {
    const k = 1 - smoothstep(8, 18, dp);
    h += (FLOOR_Y - h) * k;
  }

  // Flatten the Frostgolem (Glaciel) arena clearing in western Schneeland
  const dg = Math.hypot(x - (-48), z - (-242));
  if (dg < 22) {
    const k = 1 - smoothstep(15, 22, dg);
    h += (FLOOR_Y - h) * k;
  }

  // Distant snowy mountain rim ONLY far outside the playable snow biome (never inside it, never on the bridge side)
  if (r > WINTER.r + 4 && z < WINTER_PASS.zEnd - 6) {
    const caveGap = 1 - smoothstep(16, 36, Math.hypot(x - WINTER_CAVE.x, z - WINTER_CAVE.z));
    const rim = smoothstep(WINTER.r + 4, WINTER.r + 32, r) * (1 - caveGap);
    h += rim * 22;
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

function createCobwebTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(235, 244, 255, 0.72)';
  ctx.lineWidth = 1.6;
  // Corner web anchored at top-left (0, 0)
  const spokes = 7;
  for (let i = 0; i <= spokes; i++) {
    const a = (i / spokes) * (Math.PI * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 124, Math.sin(a) * 124);
    ctx.stroke();
  }
  ctx.lineWidth = 1.15;
  for (let r = 20; r <= 110; r += 18) {
    ctx.beginPath();
    for (let i = 0; i <= spokes; i++) {
      const a = (i / spokes) * (Math.PI * 0.5);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else {
        const prevA = ((i - 1) / spokes) * (Math.PI * 0.5);
        const midA = (a + prevA) * 0.5;
        const sag = r * 0.88;
        ctx.quadraticCurveTo(Math.cos(midA) * sag, Math.sin(midA) * sag, x, y);
      }
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function signTexture(text) {
  const c = document.createElement('canvas');
  c.width = 340;
  c.height = 72;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(30, 55, 95, 0.92)';
  ctx.beginPath();
  ctx.roundRect(4, 6, 332, 60, 16);
  ctx.fill();
  ctx.strokeStyle = '#aee8ff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 170, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WinterLand {
  constructor(game) {
    this.game = game;
    this.rng = mulberry32(WORLD_SEED ^ 0x7719);
    this.staticGroup = new THREE.Group();
    this.ores = [];
    this.snowballs = [];
    this.snowballsCollected = 0;
    this.snowmanBuilt = false;
    this.bunnies = [];
    this.chestOpened = false;
    this.ridingCart = false;
    this.cartT = 0;
    this.cartSpeed = 6.5;
    this.cartRideTime = 0;
    this.cartBank = 0;
    this.cartTan = new THREE.Vector3(0, 0, -1);
    this.railTickAcc = 0;

    this.buildGround();
    this.buildMountainPass();
    this.buildFrozenLake();
    this.buildBigCaveAndMineShafts();
    this.buildPickaxeChest();
    this.buildRailsAndMinecart();
    this.buildCartHUD();
    this.buildOreNodes();
    this.buildFrozenWaterfall();
    this.buildChristmasTree();
    this.buildIgloosAndDetails();
    this.buildLittleSnowmen();
    this.buildSnowmanBuilder();
    this.buildSnowBunnies();
    this.buildMagicMist();
    this.buildSnowFirs();
    this.buildIceCrystals();
    this.buildSnowfall();
    game.scene.add(bakeStaticGroup(this.staticGroup));
  }

  // ---------- 1. Vast open snow terrain ----------
  buildGround() {
    const size = 250;
    const segs = 110;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + WINTER.x;
      const wz = pos.getZ(i) + WINTER.z;
      let wy = winterHeight(wx, wz);
      // Drop the snow ground cleanly down under the bridge so snow never pokes onto the bridge deck
      if (wz > WINTER_PASS.zEnd + 0.5) {
        wy -= smoothstep(WINTER_PASS.zEnd + 0.5, WINTER_PASS.zEnd + 14, wz) * 14;
      }
      pos.setY(i, wy);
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

  // ---------- 2. Detailed, flatter snow bridge connecting valley -> winterland ----------
  buildMountainPass() {
    const g = this.game;
    const { x: px, zStart, zEnd, halfW } = WINTER_PASS;
    const steps = 22;
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x9aaec4, flatShading: true });
    const darkStoneMat = new THREE.MeshLambertMaterial({ color: 0x6f849c, flatShading: true });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf4f9ff, flatShading: true });
    const plankMat = new THREE.MeshLambertMaterial({ color: 0x8f623d, flatShading: true });
    const railMat = new THREE.MeshLambertMaterial({ color: 0x6d472a, flatShading: true });
    const goldMat = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x5c4000, emissiveIntensity: 0.4 });
    const runeMat = new THREE.MeshLambertMaterial({ color: 0x9ee8ff, emissive: 0x3eb8ff, emissiveIntensity: 0.75 });
    const lampMat = new THREE.MeshLambertMaterial({ color: 0xdaf6ff, emissive: 0x55ccff, emissiveIntensity: 1.1 });
    lampMat.userData.lantern = true;
    const crystalMat = new THREE.MeshPhongMaterial({
      color: 0xaef0ff,
      emissive: 0x38a3e8,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.92,
      shininess: 110,
      flatShading: true
    });

    const startY = g.heightfield.height(px, zStart);
    const endY = winterHeight(px, zEnd);
    // Much flatter, graceful low arch so you walk smoothly from both sides without falling through
    const archRise = 1.8;
    const len = zStart - zEnd;
    const dz = (zEnd - zStart) / steps;
    const w = halfW * 1.65;

    const yAt = (u) => startY + (endY - startY) * u + Math.sin(u * Math.PI) * archRise;

    // Register ONE continuous arched 'bridge' platform + footprint (same rock-solid physics as the other bridges!)
    // Extended by 2m on both ends so stepping on/off from either side is completely seamless
    const ext = 2.0;
    const bridgeDef = {
      type: 'bridge',
      kind: 'stone',
      ax: px,
      az: zStart + ext,
      bx: px,
      bz: zEnd - ext,
      dirX: 0,
      dirZ: -1,
      len: len + ext * 2,
      y0: startY,
      y1: endY,
      arch: archRise,
      halfWidth: w / 2,
      railLimit: w / 2 - 1.05
    };
    g.platforms.push(bridgeDef);
    if (g.bridgeFootprints) g.bridgeFootprints.push(bridgeDef);

    // Smooth entry/exit ground ramps at both bridge ends so you never snag a lip
    [
      { z: zStart + 1.1, y: startY, rot: 0.14 },
      { z: zEnd - 1.1, y: endY, rot: -0.14 }
    ].forEach(ramp => {
      const rMesh = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.9, 2.8), stoneMat);
      rMesh.position.set(px, ramp.y - 0.48, ramp.z);
      rMesh.rotation.x = ramp.rot;
      rMesh.receiveShadow = true;
      this.staticGroup.add(rMesh);
    });

    for (let i = 0; i < steps; i++) {
      const u0 = i / steps;
      const u1 = (i + 1) / steps;
      const um = (u0 + u1) * 0.5;
      const zm = zStart + (zEnd - zStart) * um;
      const ym = yAt(um);
      const segLen = Math.abs(dz) + 0.35;
      const slopeAngle = Math.atan2(yAt(u1) - yAt(u0), Math.abs(dz));

      // 1. Stone bridge deck base
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 1.35, segLen), stoneMat);
      deck.position.set(px, ym - 0.68, zm);
      deck.rotation.x = slopeAngle;
      deck.receiveShadow = true;
      deck.castShadow = true;
      this.staticGroup.add(deck);

      // 2. Wooden planks inlaid along the walking surface
      const plank = new THREE.Mesh(new THREE.BoxGeometry(w - 2.4, 0.14, segLen - 0.25), plankMat);
      plank.position.set(px, ym - 0.04, zm);
      plank.rotation.x = slopeAngle;
      plank.receiveShadow = true;
      this.staticGroup.add(plank);

      // 3. Stone curb trim along both sides of the bridge (no snow sitting on the bridge surface)
      [-w / 2 + 0.55, w / 2 - 0.55].forEach(ox => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, segLen), darkStoneMat);
        curb.position.set(px + ox, ym + 0.08, zm);
        curb.rotation.x = slopeAngle;
        this.staticGroup.add(curb);

        // Continuous wooden/stone side railings (top & mid bars)
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, segLen + 0.12), railMat);
        topRail.position.set(px + ox, ym + 1.22, zm);
        topRail.rotation.x = slopeAngle;
        this.staticGroup.add(topRail);

        const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, segLen + 0.12), railMat);
        midRail.position.set(px + ox, ym + 0.72, zm);
        midRail.rotation.x = slopeAngle;
        this.staticGroup.add(midRail);
      });

      // 4. Glowing ice rune inlay in the center every 2nd segment
      if (i % 2 === 0) {
        const rune = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.7), runeMat);
        rune.position.set(px, ym + 0.02, zm);
        rune.rotation.x = slopeAngle;
        this.staticGroup.add(rune);
      }

      // 5. Carved bridge posts + glowing lanterns every 3 segments
      if (i % 3 === 0 || i === steps - 1) {
        [-w / 2 + 0.55, w / 2 - 0.55].forEach(ox => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.2, 0.38), darkStoneMat);
          post.position.set(px + ox, ym + 1.0, zm);
          this.staticGroup.add(post);

          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.54), snowMat);
          cap.position.set(px + ox, ym + 2.15, zm);
          this.staticGroup.add(cap);

          const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.18, 6), goldMat);
          holder.position.set(px + ox, ym + 2.32, zm);
          this.staticGroup.add(holder);

          const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), lampMat);
          orb.position.set(px + ox, ym + 2.62, zm);
          this.staticGroup.add(orb);
        });
      }

      // 7. Tall stone support pillars underneath every 5 segments
      if (i > 0 && i < steps - 1 && i % 5 === 0) {
        [-w / 2 + 1.1, w / 2 - 1.1].forEach(ox => {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 14, 1.3), darkStoneMat);
          pillar.position.set(px + ox, ym - 7.5, zm);
          this.staticGroup.add(pillar);
        });
      }
    }

    // 8. Grand visible entrance archway at both ends of the bridge (so you spot it from afar!)
    const buildGateArch = (gz, gy, withSign) => {
      const archH = 7.4;
      [-w / 2 + 0.35, w / 2 - 0.35].forEach(ox => {
        // Tall snow-capped stone gate tower
        const tower = new THREE.Mesh(new THREE.BoxGeometry(1.5, archH, 1.5), darkStoneMat);
        tower.position.set(px + ox, gy + archH / 2 - 0.5, gz);
        tower.castShadow = true;
        this.staticGroup.add(tower);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 1.9), snowMat);
        cap.position.set(px + ox, gy + archH - 0.3, gz);
        this.staticGroup.add(cap);

        // Glowing giant ice crystal atop each gate tower
        const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 5), crystalMat);
        crystal.position.set(px + ox, gy + archH + 0.95, gz);
        this.staticGroup.add(crystal);
      });

      // Ornate overhead timber & snow beam spanning across the bridge
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.85, 1.1), railMat);
      crossBeam.position.set(px, gy + archH - 0.65, gz);
      crossBeam.castShadow = true;
      this.staticGroup.add(crossBeam);

      const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 0.35, 1.35), snowMat);
      roofSnow.position.set(px, gy + archH - 0.1, gz);
      this.staticGroup.add(roofSnow);

      // Center glowing ice gem on the arch
      const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), crystalMat);
      centerGem.position.set(px, gy + archH + 0.65, gz);
      this.staticGroup.add(centerGem);

      // Warm beacon light on the valley-side gate so it stands out day & night
      if (withSign) {
        const beacon = new THREE.PointLight(0x7fe0ff, 2.5, 36);
        beacon.position.set(px, gy + archH + 1.0, gz + 1.0);
        g.scene.add(beacon);

        const sign = new THREE.Sprite(new THREE.SpriteMaterial({
          map: signTexture('❄️ Brücke ins Schneeland'),
          transparent: true,
          depthWrite: false
        }));
        sign.scale.set(6.2, 1.4, 1);
        sign.position.set(px, gy + archH + 2.1, gz + 0.8);
        g.scene.add(sign);
      }
    };

    buildGateArch(zStart, startY, true);
    buildGateArch(zEnd, endY, false);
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

  // ---------- 4. Bigger cavern + extensive abandoned mine shafts ----------
  buildBigCaveAndMineShafts() {
    const g = this.game;
    const { x: cx, z: cz } = WINTER_CAVE;
    const by = FLOOR_Y;

    const rockMat = new THREE.MeshLambertMaterial({ color: 0x62758c, flatShading: true });
    const darkRockMat = new THREE.MeshLambertMaterial({ color: 0x3f4e63, flatShading: true });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf4f9ff, flatShading: true });
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x566475 });
    const timberMat = new THREE.MeshLambertMaterial({ color: 0x6d472a, flatShading: true });
    const crateMat = new THREE.MeshLambertMaterial({ color: 0x8a5d36, flatShading: true });
    const lanternMat = new THREE.MeshLambertMaterial({ color: 0xffe49e, emissive: 0xffa62b, emissiveIntensity: 1.1 });
    lanternMat.userData.lantern = true;
    const icicleMat = new THREE.MeshPhongMaterial({
      color: 0xc2f0ff,
      emissive: 0x2a78a8,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.88,
      shininess: 95,
      flatShading: true
    });

    // 4.1 Higher, rounder, natural snow-capped cavern (26m wide x 28m deep x 16m tall)
    const caveW = 26;
    const caveD = 28;
    const caveH = 16.0;
    const smoothRockMat = new THREE.MeshLambertMaterial({ color: 0x6d7f94, flatShading: false });
    const smoothDarkRockMat = new THREE.MeshLambertMaterial({ color: 0x4b5c72, flatShading: false });
    const smoothSnowMat = new THREE.MeshLambertMaterial({ color: 0xf6fbff, flatShading: false });

    const archCount = 12;
    for (let i = 0; i < archCount; i++) {
      const tDepth = i / (archCount - 1);
      const zOff = (caveD / 2) - tDepth * caveD; // +14 (entrance) .. -14 (back)
      // Gentle natural tapering & rounding from mouth into the deep hall
      const archR = (caveW / 2) * (1 - 0.08 * Math.sin(tDepth * Math.PI));
      const archH = caveH * (1 - 0.06 * tDepth);
      const segments = 15;
      for (let s = 0; s <= segments; s++) {
        const ang = (s / segments) * Math.PI;
        const bx = Math.cos(ang) * archR;
        const byOff = Math.sin(ang) * archH;
        // Keep opening on east side for returning shaft 6 (lower & upper levels)
        if (s <= 3 && zOff < 2 && zOff > -13) continue;
        // Rounded organic boulder shell instead of jagged blocks
        const rad = 3.2 + Math.sin(i * 1.3 + s * 0.7) * 0.45;
        const block = new THREE.Mesh(
          new THREE.SphereGeometry(rad, 10, 8),
          s > 2 && s < segments - 2 ? smoothRockMat : smoothDarkRockMat
        );
        block.position.set(cx + bx, by + byOff, cz + zOff);
        block.scale.set(1.15, 0.95, 1.3);
        this.staticGroup.add(block);
      }
    }

    // Natural, softly rounded snow blanket draped organically over the cave roof & slopes
    [
      { x: 0, y: 12.6, z: 0, rx: 16.5, ry: 5.8, rz: 16.5 },
      { x: -6.5, y: 9.8, z: 2.5, rx: 11.0, ry: 4.5, rz: 12.5 },
      { x: 6.5, y: 9.8, z: 2.5, rx: 11.0, ry: 4.5, rz: 12.5 },
      { x: 0, y: 11.2, z: -8.0, rx: 15.5, ry: 5.2, rz: 12.0 }
    ].forEach(d => {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
        smoothSnowMat
      );
      cap.scale.set(d.rx, d.ry, d.rz);
      cap.position.set(cx + d.x, by + d.y, cz + d.z);
      cap.receiveShadow = true;
      this.staticGroup.add(cap);
    });

    // Soft natural snowdrifts flanking both sides of the cave mouth
    [-1, 1].forEach(side => {
      const drift = new THREE.Mesh(
        new THREE.SphereGeometry(5.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        smoothSnowMat
      );
      drift.scale.set(1.25, 0.55, 1.5);
      drift.position.set(cx + side * (caveW / 2 + 1.8), by - 0.1, cz + caveD / 2 + 1.2);
      this.staticGroup.add(drift);
    });

    // Hanging icicles along the grand rounded cave mouth
    for (let i = 0; i < 17; i++) {
      const ang = 0.22 + (i / 16) * (Math.PI - 0.44);
      const ix = cx + Math.cos(ang) * (caveW / 2 - 1.4);
      const iy = by + Math.sin(ang) * (caveH - 1.6);
      const len = 1.4 + this.rng() * 2.1;
      const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.26, len, 6), icicleMat);
      icicle.rotation.x = Math.PI;
      icicle.position.set(ix, iy - len / 2, cz + caveD / 2 + 1.2);
      this.staticGroup.add(icicle);
    }

    // Grand cavern floor
    const cavernFloor = new THREE.Mesh(new THREE.PlaneGeometry(caveW + 6, caveD + 6), floorMat);
    cavernFloor.rotation.x = -Math.PI / 2;
    cavernFloor.position.set(cx, by + 0.04, cz);
    cavernFloor.receiveShadow = true;
    this.staticGroup.add(cavernFloor);

    // Entrance signpost
    const caveSign = new THREE.Sprite(new THREE.SpriteMaterial({
      map: signTexture('⛏️ Verlassene Eismine'),
      transparent: true,
      depthWrite: false
    }));
    caveSign.scale.set(5.4, 1.2, 1);
    caveSign.position.set(cx, by + 13.8, cz + caveD / 2 + 2.2);
    g.scene.add(caveSign);

    // Soft blue crystal lights illuminating both lower & upper levels of the cavern
    const cavernLight = new THREE.PointLight(0x88e0ff, 2.4, 40);
    cavernLight.position.set(cx, by + 10.5, cz);
    g.scene.add(cavernLight);

    // 4.2 Interconnected abandoned mine shafts (taller ceilings on the upper-level shafts for the 2nd floor!)
    const shafts = [
      // Main North Shaft from cavern to North Junction
      { ax: cx, az: cz - 12, bx: cx, bz: cz - 42, w: 8.2, h: 6.8 },
      // West Shaft (Copper gallery)
      { ax: cx, az: cz - 42, bx: cx - 32, bz: cz - 42, w: 7.8, h: 6.4 },
      // Deep Northwest Shaft (Iron gallery)
      { ax: cx - 32, az: cz - 42, bx: cx - 32, bz: cz - 76, w: 7.8, h: 6.8 },
      // Deep North Gold Shaft (tall ceiling for 2nd-floor climb!)
      { ax: cx - 32, az: cz - 76, bx: cx + 34, bz: cz - 76, w: 8.4, h: 13.5 },
      // East Shaft (tall 2nd-floor gallery!)
      { ax: cx + 34, az: cz - 76, bx: cx + 34, bz: cz - 34, w: 8.2, h: 13.5 },
      // Southeast Return Shaft back into the grand cavern (tall for upper bridge!)
      { ax: cx + 34, az: cz - 34, bx: cx + 11, bz: cz - 6, w: 8.2, h: 13.5 },
      // Extra abandoned cross-tunnel connecting North Junction to East Shaft
      { ax: cx, az: cz - 42, bx: cx + 34, bz: cz - 42, w: 7.2, h: 6.0 }
    ];

    const cobwebMat = new THREE.MeshBasicMaterial({
      map: createCobwebTexture(),
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const addCobweb = (x, y, z, rotY, size = 2.1, flipX = false) => {
      const web = new THREE.Mesh(new THREE.PlaneGeometry(size, size), cobwebMat);
      web.position.set(x, y, z);
      web.rotation.y = rotY;
      if (flipX) web.scale.x = -1;
      g.scene.add(web);
    };

    const addTimberFrame = (x, z, rotY, w, h, withLantern, withWeb) => {
      const grp = new THREE.Group();
      grp.position.set(x, by, z);
      grp.rotation.y = rotY;
      const hw = w / 2 - 0.35;
      // Left & right wooden posts
      [-hw, hw].forEach(px => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, h, 0.42), timberMat);
        post.position.set(px, h / 2, 0);
        grp.add(post);
      });
      // Top crossbeam
      const beam = new THREE.Mesh(new THREE.BoxGeometry(w, 0.45, 0.48), timberMat);
      beam.position.set(0, h - 0.22, 0);
      grp.add(beam);
      // Diagonal corner braces
      [-1, 1].forEach(side => {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.6, 0.28), timberMat);
        brace.position.set(side * (hw - 0.55), h - 0.85, 0);
        brace.rotation.z = side * 0.78;
        grp.add(brace);
      });
      if (withLantern) {
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lanternMat);
        lamp.position.set(hw - 0.35, h - 1.1, 0.35);
        grp.add(lamp);
      }
      this.staticGroup.add(grp);

      // Hanging cobwebs in the upper corners of the timber frames
      if (withWeb) {
        const nx = Math.cos(rotY);
        const nz = -Math.sin(rotY);
        const webSide = withWeb > 0 ? 1 : -1;
        const off = hw - 0.85;
        addCobweb(x + nx * webSide * off, by + h - 1.35, z + nz * webSide * off, rotY, 1.9, webSide > 0);
      }
    };

    shafts.forEach((sh, sIdx) => {
      const dx = sh.bx - sh.ax;
      const dz = sh.bz - sh.az;
      const len = Math.hypot(dx, dz);
      const mx = (sh.ax + sh.bx) * 0.5;
      const mz = (sh.az + sh.bz) * 0.5;
      const rotY = Math.atan2(dx, dz);
      const nx = Math.cos(rotY);
      const nz = -Math.sin(rotY);

      // Floor strip
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(sh.w + 3, len + 8), floorMat);
      fl.rotation.x = -Math.PI / 2;
      fl.rotation.z = -rotY;
      fl.position.set(mx, by + 0.04, mz);
      fl.receiveShadow = true;
      this.staticGroup.add(fl);

      // Solid rock ceiling slab (wider & longer so zero sky gaps show)
      const ceil = new THREE.Mesh(new THREE.BoxGeometry(sh.w + 5.5, 2.8, len + 9), darkRockMat);
      ceil.position.set(mx, by + sh.h + 1.2, mz);
      ceil.rotation.y = rotY;
      this.staticGroup.add(ceil);

      // Continuous solid rock tunnel walls on both sides (fills every gap so tunnels feel enclosed!)
      const wallLen = Math.max(4, len - 7.4);
      [-1, 1].forEach(side => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(2.4, sh.h + 2.2, wallLen), darkRockMat);
        wall.position.set(mx + nx * side * (sh.w / 2 + 1.15), by + sh.h * 0.5, mz + nz * side * (sh.w / 2 + 1.15));
        wall.rotation.y = rotY;
        this.staticGroup.add(wall);
      });

      // Timber support frames along the shaft + organic protruding rocks + crates + cobwebs
      const count = Math.max(2, Math.floor(len / 5.5));
      for (let i = 1; i < count; i++) {
        const u = i / count;
        const fx = sh.ax + dx * u;
        const fz = sh.az + dz * u;
        const webDir = (i + sIdx) % 2 === 0 ? (i % 4 === 0 ? 1 : -1) : 0;
        addTimberFrame(fx, fz, rotY, sh.w, sh.h, i % 2 === 1, webDir);

        // Organic rock protrusions along the solid walls so they look natural & rugged
        [-1, 1].forEach(side => {
          const wx = fx + nx * side * (sh.w / 2 + 1.1);
          const wz = fz + nz * side * (sh.w / 2 + 1.1);
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 0), darkRockMat);
          rock.scale.set(0.8, 1.45, 1.35);
          rock.position.set(wx, by + sh.h * 0.45, wz);
          rock.rotation.y = rotY;
          this.staticGroup.add(rock);
        });

        // Occasional abandoned crates/barrels + cobweb tucked along the walls
        if ((i + sIdx) % 3 === 0) {
          const side = i % 2 === 0 ? 1 : -1;
          const cxCrate = fx + nx * side * (sh.w / 2 - 0.85);
          const czCrate = fz + nz * side * (sh.w / 2 - 0.85);
          const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), crateMat);
          crate.position.set(cxCrate, by + 0.48, czCrate);
          crate.rotation.y = rotY + 0.25;
          this.staticGroup.add(crate);
          addCobweb(cxCrate, by + 1.35, czCrate, rotY + Math.PI / 2, 1.3, side > 0);
        }
      }
    });

    // Seal outer corners & cavern back flanks so no gaps look out into the open snow
    [
      // Cavern back wall left & right of Main North Shaft entrance
      { x: cx - 9.0, z: cz - 14.2, sx: 10.5, sy: 16, sz: 3.2 },
      { x: cx + 9.2, z: cz - 14.2, sx: 10.0, sy: 16, sz: 3.2 },
      // Outer corner rock plugs at all tunnel bends
      { x: cx - 37.5, z: cz - 42, sx: 4.0, sy: 9.0, sz: 11.0 },
      { x: cx - 32, z: cz - 36.8, sx: 11.0, sy: 9.0, sz: 3.6 },
      { x: cx - 37.5, z: cz - 76, sx: 4.0, sy: 15.0, sz: 12.0 },
      { x: cx - 32, z: cz - 81.5, sx: 12.0, sy: 15.0, sz: 4.0 },
      { x: cx + 39.5, z: cz - 76, sx: 4.0, sy: 16.0, sz: 12.0 },
      { x: cx + 34, z: cz - 81.5, sx: 12.0, sy: 16.0, sz: 4.0 },
      { x: cx + 39.5, z: cz - 34, sx: 4.0, sy: 16.0, sz: 12.0 },
      { x: cx, z: cz - 47.5, sx: 11.0, sy: 9.0, sz: 3.6 }
    ].forEach(b => {
      const plug = new THREE.Mesh(new THREE.BoxGeometry(b.sx, b.sy, b.sz), darkRockMat);
      plug.position.set(b.x, by + b.sy * 0.5, b.z);
      this.staticGroup.add(plug);
    });

    // Extra atmospheric cobwebs in the grand cavern upper corners
    addCobweb(cx - 10.2, by + 6.5, cz + 11.5, 0.3, 2.8, false);
    addCobweb(cx + 10.2, by + 6.5, cz + 11.5, -0.3, 2.8, true);
    addCobweb(cx - 8.5, by + 5.0, cz - 10.5, 0.4, 2.5, false);
    addCobweb(cx + 4.5, by + 5.2, cz - 12.2, 0.1, 2.4, true);

    // Warm mine junction lights so all tunnels are atmospheric & readable
    [
      [cx, cz - 42, 0xffc66d],
      [cx - 30, cz - 42, 0xffb35c],
      [cx - 30, cz - 72, 0x8ce2ff],
      [cx, cz - 72, 0xffd75e],
      [cx + 30, cz - 72, 0xffd75e],
      [cx + 30, cz - 38, 0x8ce2ff]
    ].forEach(([lx, lz, col]) => {
      const pt = new THREE.PointLight(col, 1.9, 30);
      pt.position.set(lx, by + 4.4, lz);
      g.scene.add(pt);
    });

    // Outer perimeter rock colliders around the grand cavern left wall (right/north open to shafts, south open entrance)
    g.colliders.push(
      { type: 'box', minX: cx - caveW / 2 - 2.5, maxX: cx - caveW / 2 + 1.0, minZ: cz - caveD / 2 - 2, maxZ: cz + caveD / 2 + 1, minY: by - 1, maxY: by + caveH }
    );
  }

  // ---------- 5. Pickaxe Chest at the cave entrance ----------
  buildPickaxeChest() {
    const g = this.game;
    const x = WINTER_CAVE.x - 5.8;
    const z = WINTER_CAVE.z + 10.2;
    const y = FLOOR_Y;
    this.chestPos = new THREE.Vector3(x, y, z);

    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = 0.45;

    const wood = new THREE.MeshLambertMaterial({ color: 0x8c552b, flatShading: true });
    const gold = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x6b4c00, emissiveIntensity: 0.45 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 1.0), wood);
    base.position.y = 0.42;
    base.castShadow = true;
    grp.add(base);

    const band = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 1.06), gold);
    band.position.y = 0.78;
    grp.add(band);

    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.14), gold);
    lock.position.set(0, 0.72, 0.52);
    grp.add(lock);

    // Hinged lid
    this.chestLid = new THREE.Group();
    this.chestLid.position.set(0, 0.85, -0.5);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.34, 1.04), wood);
    lidMesh.position.set(0, 0.16, 0.5);
    this.chestLid.add(lidMesh);
    grp.add(this.chestLid);

    // Floating label above chest
    const label = new THREE.Sprite(new THREE.SpriteMaterial({
      map: signTexture('🧰 Kiste: Spitzhacke'),
      transparent: true,
      depthWrite: false
    }));
    label.scale.set(3.2, 0.72, 1);
    label.position.set(0, 2.05, 0);
    grp.add(label);

    g.scene.add(grp);
    this.chestGroup = grp;
    if (g.inventory && g.inventory.count('pickaxe') > 0) {
      this.chestOpened = true;
      this.chestLid.rotation.x = -1.1;
    }
  }

  openPickaxeChest() {
    const g = this.game;
    if (g.inventory.count('pickaxe') > 0) {
      g.showToast('⛏️ Du hast die Spitzhacke bereits in deiner Tasche!', 2800);
      return;
    }
    this.chestOpened = true;
    this.chestLid.rotation.x = -1.15;
    g.inventory.add('pickaxe', 1, true);
    sfx.victory();
    g.fx.burst(this.chestPos.clone().setY(FLOOR_Y + 1.2), [new THREE.Color(2.4, 2.0, 0.6), new THREE.Color(1.0, 2.2, 2.6)], 40, { speed: 4.5, up: 3.2, size: 0.38, gravity: 3 });
    g.showToast('⛏️ Spitzhacke gefunden! Damit kannst du jetzt Eisen, Kupfer & Gold in den Minenschächten abbauen!', 5000);
  }

  // ---------- 6. Connected rail loop through all mine shafts + accelerating minecart ----------
  buildRailsAndMinecart() {
    const g = this.game;
    const cx = WINTER_CAVE.x;
    const cz = WINTER_CAVE.z;
    const ry = FLOOR_Y + 0.08;

    // Closed 3D spline: 1st floor through the shafts -> climb ramp -> 2nd floor upper gallery & high cavern bridge -> thrilling drop back down!
    const uy = FLOOR_Y + 8.0; // 2nd floor elevation!
    const pts = [
      new THREE.Vector3(cx, ry, cz + 8),                  // Station right inside cave entrance (1st floor)
      new THREE.Vector3(cx, ry, cz - 14),                 // Entering Main North Shaft
      new THREE.Vector3(cx, ry, cz - 38),                 // Approaching North Junction
      new THREE.Vector3(cx - 8, ry, cz - 42),             // Turning into West Shaft
      new THREE.Vector3(cx - 28, ry, cz - 42),            // West Shaft (Copper)
      new THREE.Vector3(cx - 32, ry, cz - 50),            // Turning into Northwest Shaft
      new THREE.Vector3(cx - 32, ry, cz - 72),            // Deep Northwest Shaft (Iron)
      new THREE.Vector3(cx - 22, ry + 1.2, cz - 76),      // Starting climb into Deep Gold Shaft
      new THREE.Vector3(cx - 4, ry + 4.4, cz - 76),       // Climbing higher along the Gold Shaft
      new THREE.Vector3(cx + 16, uy - 0.6, cz - 76),      // Reaching the 2nd floor!
      new THREE.Vector3(cx + 32, uy, cz - 72),            // 2nd Floor Northeast curve
      new THREE.Vector3(cx + 34, uy, cz - 52),            // 2nd Floor East Gallery (high above!)
      new THREE.Vector3(cx + 32, uy, cz - 34),            // 2nd Floor Southeast turn
      new THREE.Vector3(cx + 22, uy - 0.4, cz - 20),      // High Return Trestle entering Cavern
      new THREE.Vector3(cx + 9, uy - 0.8, cz - 6),        // High Sky-Bridge crossing the grand cavern (2nd floor!)
      new THREE.Vector3(cx - 6, ry + 5.2, cz - 3),        // Sweeping roller-coaster drop inside the cavern
      new THREE.Vector3(cx - 9, ry + 2.0, cz + 4),        // Diving down past the cave entrance
      new THREE.Vector3(cx - 5, ry + 0.3, cz + 9)         // Leveling back out into the station
    ];

    this.railCurve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.38);
    this.railLength = this.railCurve.getLength();

    const tieMat = new THREE.MeshLambertMaterial({ color: 0x6b4528, flatShading: true });
    const trestleMat = new THREE.MeshLambertMaterial({ color: 0x5c3c22, flatShading: true });
    const railMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1, emissive: 0x1e293b, emissiveIntensity: 0.3 });

    const tieCount = Math.floor(this.railLength / 1.35);
    const up = new THREE.Vector3(0, 1, 0);
    const left = new THREE.Vector3();

    for (let i = 0; i < tieCount; i++) {
      const u = i / tieCount;
      const p = this.railCurve.getPointAt(u);
      const tan = this.railCurve.getTangentAt(u).normalize();
      const yaw = Math.atan2(tan.x, tan.z);
      const pitch = -Math.asin(Math.max(-0.85, Math.min(0.85, tan.y)));

      // Wooden sleeper / tie aligned to 3D slope
      const tie = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.26), tieMat);
      tie.position.set(p.x, p.y, p.z);
      tie.rotation.order = 'YXZ';
      tie.rotation.set(pitch, yaw, 0);
      this.staticGroup.add(tie);

      // Left & right steel rail segments aligned to 3D slope
      left.crossVectors(up, tan).normalize();
      const segLen = (this.railLength / tieCount) + 0.12;
      [-0.56, 0.56].forEach(side => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, segLen), railMat);
        rail.position.set(p.x + left.x * side, p.y + 0.08, p.z + left.z * side);
        rail.rotation.order = 'YXZ';
        rail.rotation.set(pitch, yaw, 0);
        this.staticGroup.add(rail);
      });

      // Wooden trestle support pillars underneath the elevated 2nd-floor track!
      const elev = p.y - FLOOR_Y;
      if (elev > 0.65 && i % 4 === 0) {
        const h = elev;
        [-0.75, 0.75].forEach(side => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, h, 0.28), trestleMat);
          post.position.set(p.x + left.x * side, FLOOR_Y + h / 2, p.z + left.z * side);
          this.staticGroup.add(post);
        });
        const cross = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.28), trestleMat);
        cross.position.set(p.x, p.y - 0.16, p.z);
        cross.rotation.y = yaw;
        this.staticGroup.add(cross);
      }
    }

    // Build the Minecart mesh (inner body tilts into turns, wheels spin!)
    const cart = new THREE.Group();
    const cartBody = new THREE.Group();
    cart.add(cartBody);
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x475569, flatShading: true });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8, flatShading: true });
    const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const headLampMat = new THREE.MeshBasicMaterial({ color: 0xfff3a3 });

    // Cart tub (hollow walls + floor so sister visibly sits inside)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.14, 1.75), bodyMat);
    floor.position.y = 0.34;
    cartBody.add(floor);
    [-0.6, 0.6].forEach(sx => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 1.8), bodyMat);
      side.position.set(sx, 0.72, 0);
      cartBody.add(side);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 1.86), trimMat);
      rim.position.set(sx, 1.08, 0);
      cartBody.add(rim);
    });
    [-0.86, 0.86].forEach(sz => {
      const end = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.72, 0.1), bodyMat);
      end.position.set(0, 0.72, sz);
      cartBody.add(end);
    });
    // 4 spinning wheels with spoke markers
    this.cartWheels = [];
    [[-0.58, -0.58], [0.58, -0.58], [-0.58, 0.58], [0.58, 0.58]].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 8), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.22, wz);
      cart.add(wheel);
      this.cartWheels.push(wheel);
    });
    // Front headlamp + dynamic tunnel headlight
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), headLampMat);
    lamp.position.set(0, 0.85, 0.94);
    cartBody.add(lamp);
    this.cartLight = new THREE.PointLight(0xffeaa0, 2.4, 24);
    this.cartLight.position.set(0, 1.3, 1.8);
    cartBody.add(this.cartLight);

    this.cart = cart;
    this.cartBody = cartBody;
    this.positionCartAt(0);
    g.scene.add(cart);
  }

  buildCartHUD() {
    const fx = document.createElement('div');
    fx.id = 'minecart-speed-fx';
    fx.className = 'minecart-speed-fx';
    document.body.appendChild(fx);
    this.cartSpeedFx = fx;

    const hud = document.createElement('div');
    hud.id = 'minecart-hud';
    hud.className = 'minecart-hud';
    hud.innerHTML =
      '<div class="minecart-hud-top"><span class="minecart-hud-icon">🚃</span><span id="minecart-kmh">23 km/h</span><span class="minecart-hud-hint">F / Space = Aussteigen</span></div>' +
      '<div class="minecart-bar"><div class="minecart-bar-fill" id="minecart-bar-fill"></div></div>';
    document.body.appendChild(hud);
    this.cartHud = hud;
    this.cartKmhEl = hud.querySelector('#minecart-kmh');
    this.cartBarEl = hud.querySelector('#minecart-bar-fill');
  }

  positionCartAt(u) {
    const t = ((u % 1) + 1) % 1;
    const p = this.railCurve.getPointAt(t);
    const tan = this.railCurve.getTangentAt(t).normalize();
    const yaw = Math.atan2(tan.x, tan.z);
    const pitch = -Math.asin(Math.max(-0.85, Math.min(0.85, tan.y)));
    this.cart.position.set(p.x, p.y + 0.06, p.z);
    this.cart.rotation.order = 'YXZ';
    this.cart.rotation.set(pitch, yaw, 0);
    this.cartTan.copy(tan);
    return { p, tan };
  }

  enterCart() {
    const g = this.game;
    this.ridingCart = true;
    this.cartRideTime = 0;
    this.cartSpeed = 6.5;
    this.cartBank = 0;
    this.railTickAcc = 0;
    if (g.moveVel) g.moveVel.set(0, 0, 0);
    if (this.cartHud) this.cartHud.classList.add('active');
    if (this.cartSpeedFx) this.cartSpeedFx.classList.add('active');
    // Cool launch ring & burst animation!
    const p = this.cart.position;
    g.fx.ringWave(p.clone(), new THREE.Color(1.0, 2.2, 2.8), 4.2, 0.55);
    g.fx.burst(p.clone().setY(p.y + 0.9), [new THREE.Color(1.2, 2.4, 2.8), new THREE.Color(2.6, 2.1, 0.8)], 28, { speed: 4, up: 2.5, size: 0.34, gravity: 2.5 });
    sfx.magicSkill(1);
    g.showToast('🚃 Los geht’s! Je länger du fährst, desto schneller wirst du! (F oder Space zum Aussteigen)', 4200);
  }

  exitCart() {
    if (!this.ridingCart) return;
    const g = this.game;
    this.ridingCart = false;
    this.cartRideTime = 0;
    this.cartSpeed = 6.5;
    this.cartBank = 0;
    if (this.cartBody) {
      this.cartBody.rotation.z = 0;
      this.cartBody.position.y = 0;
    }
    if (this.cartHud) this.cartHud.classList.remove('active');
    if (this.cartSpeedFx) {
      this.cartSpeedFx.classList.remove('active');
      this.cartSpeedFx.style.opacity = '0';
    }
    // Place player safely right beside the minecart (or gently drop if exiting on the 2nd floor)
    const side = new THREE.Vector3(Math.cos(this.cart.rotation.y), 0, -Math.sin(this.cart.rotation.y));
    const px = this.cart.position.x + side.x * 1.65;
    const pz = this.cart.position.z + side.z * 1.65;
    const py = Math.max(FLOOR_Y, this.cart.position.y);
    g.playerGroup.position.set(px, py, pz);
    g.playerVelY = 0;
    g.isGrounded = py <= FLOOR_Y + 0.2;
    sfx.jump();
    g.showToast('🚃 Aus dem Minecart ausgestiegen!', 2200);
  }

  // Smooth auto-zoomed chase camera while riding the minecart so tunnels & turns are crystal clear
  updateCartCamera(delta) {
    const g = this.game;
    const p = this.cart.position;
    const tan = this.cartTan;
    const spRatio = Math.min(1, Math.max(0, (this.cartSpeed - 6.5) / 24));

    // Automatically zoom in comfortably behind the cart (follows 3D slope up to 2nd floor & down!)
    const backDist = 4.6 - spRatio * 0.45;
    const upHeight = 2.45 - spRatio * 0.15;
    const desiredCam = new THREE.Vector3(
      p.x - tan.x * backDist,
      p.y + upHeight - tan.y * 1.2,
      p.z - tan.z * backDist
    );
    const desiredTarget = new THREE.Vector3(
      p.x + tan.x * 5.5,
      p.y + 1.5 + tan.y * 3.2,
      p.z + tan.z * 5.5
    );

    const k = Math.min(1, delta * 7.5);
    g.camera.position.lerp(desiredCam, k);
    g.controls.target.lerp(desiredTarget, Math.min(1, delta * 9.5));
    g.camera.lookAt(g.controls.target);

    // Dynamic speed FOV boost (60° -> 76°) for an exciting roller-coaster feel
    const wantFov = 60 + spRatio * 16;
    if (Math.abs(g.camera.fov - wantFov) > 0.05) {
      g.camera.fov += (wantFov - g.camera.fov) * Math.min(1, delta * 5);
      g.camera.updateProjectionMatrix();
    }
  }

  // ---------- 7. Minable Iron, Copper & Gold ore veins ----------
  buildOreNodes() {
    const g = this.game;
    const cx = WINTER_CAVE.x;
    const cz = WINTER_CAVE.z;
    const by = FLOOR_Y;

    const specs = [
      // Entrance cavern edges (rich Copper, Iron & first Gold right away!)
      { x: cx - 9.5, z: cz + 7, type: 'copper' },
      { x: cx - 9.8, z: cz + 2, type: 'iron' },
      { x: cx - 9.5, z: cz - 4, type: 'copper' },
      { x: cx - 8.8, z: cz - 9, type: 'iron' },
      { x: cx + 9.2, z: cz + 7, type: 'copper' },
      { x: cx + 9.6, z: cz + 2, type: 'gold' },
      // Main North Shaft
      { x: cx - 3.1, z: cz - 15, type: 'copper' },
      { x: cx + 3.1, z: cz - 19, type: 'iron' },
      { x: cx - 3.1, z: cz - 23, type: 'iron' },
      { x: cx + 3.1, z: cz - 27, type: 'copper' },
      { x: cx - 3.1, z: cz - 31, type: 'copper' },
      { x: cx + 3.1, z: cz - 35, type: 'iron' },
      { x: cx - 3.1, z: cz - 38, type: 'gold' },
      // West Shaft (Copper & Iron gallery)
      { x: cx - 8, z: cz - 39.2, type: 'copper' },
      { x: cx - 12, z: cz - 44.8, type: 'iron' },
      { x: cx - 16, z: cz - 39.2, type: 'copper' },
      { x: cx - 20, z: cz - 44.8, type: 'copper' },
      { x: cx - 24, z: cz - 39.2, type: 'iron' },
      { x: cx - 28, z: cz - 44.8, type: 'copper' },
      { x: cx - 31, z: cz - 39.2, type: 'gold' },
      // Deep Northwest Shaft (Rich Iron gallery)
      { x: cx - 34.8, z: cz - 48, type: 'iron' },
      { x: cx - 29.2, z: cz - 52, type: 'copper' },
      { x: cx - 34.8, z: cz - 56, type: 'iron' },
      { x: cx - 29.2, z: cz - 60, type: 'iron' },
      { x: cx - 34.8, z: cz - 64, type: 'iron' },
      { x: cx - 29.2, z: cz - 68, type: 'gold' },
      { x: cx - 34.8, z: cz - 72, type: 'iron' },
      // Deep North Gold Shaft (Treasure Gold veins!)
      { x: cx - 24, z: cz - 78.8, type: 'gold' },
      { x: cx - 18, z: cz - 73.0, type: 'iron' },
      { x: cx - 12, z: cz - 78.8, type: 'gold' },
      { x: cx - 6, z: cz - 73.0, type: 'gold' },
      { x: cx, z: cz - 78.8, type: 'gold' },
      { x: cx + 6, z: cz - 73.0, type: 'iron' },
      { x: cx + 12, z: cz - 78.8, type: 'gold' },
      { x: cx + 18, z: cz - 73.0, type: 'gold' },
      { x: cx + 24, z: cz - 78.8, type: 'gold' },
      { x: cx + 29, z: cz - 73.0, type: 'gold' },
      // East Shaft (Gold, Iron & Copper)
      { x: cx + 36.8, z: cz - 68, type: 'gold' },
      { x: cx + 31.2, z: cz - 62, type: 'iron' },
      { x: cx + 36.8, z: cz - 56, type: 'gold' },
      { x: cx + 31.2, z: cz - 50, type: 'copper' },
      { x: cx + 36.8, z: cz - 44, type: 'gold' },
      { x: cx + 31.2, z: cz - 38, type: 'iron' },
      // Cross tunnel
      { x: cx + 7, z: cz - 39.4, type: 'copper' },
      { x: cx + 13, z: cz - 44.6, type: 'iron' },
      { x: cx + 19, z: cz - 39.4, type: 'gold' },
      { x: cx + 25, z: cz - 44.6, type: 'copper' },
      // Return Shaft
      { x: cx + 28, z: cz - 29, type: 'iron' },
      { x: cx + 24, z: cz - 23, type: 'gold' },
      { x: cx + 20, z: cz - 18, type: 'copper' },
      { x: cx + 16, z: cz - 13, type: 'iron' },
      { x: cx + 12, z: cz - 9, type: 'gold' }
    ];

    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x475569, flatShading: true });

    specs.forEach(sp => {
      const def = ORE_DEFS[sp.type];
      const oreMat = new THREE.MeshPhongMaterial({
        color: def.color,
        emissive: def.emissive,
        emissiveIntensity: 0.6,
        shininess: 100,
        flatShading: true
      });
      const grp = new THREE.Group();
      grp.position.set(sp.x, by, sp.z);

      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), stoneMat);
      rock.scale.set(1.1, 0.85, 1.0);
      rock.position.y = 0.65;
      grp.add(rock);

      // 4 gleaming ore nuggets embedded in the boulder
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + this.rng() * 0.6;
        const nugget = new THREE.Mesh(new THREE.OctahedronGeometry(0.32 + this.rng() * 0.14, 0), oreMat);
        nugget.position.set(Math.cos(a) * 0.58, 0.55 + this.rng() * 0.55, Math.sin(a) * 0.58);
        nugget.rotation.set(this.rng(), this.rng(), this.rng());
        grp.add(nugget);
      }

      g.scene.add(grp);
      this.ores.push({ x: sp.x, y: by, z: sp.z, type: sp.type, def, group: grp, minedAt: 0, alive: true });
    });
  }

  mineOre(ore) {
    const g = this.game;
    if (!g.inventory || g.inventory.count('pickaxe') <= 0) {
      g.showToast('⛏️ Du brauchst eine Spitzhacke! Öffne zuerst die Kiste am Eingang der Höhle.', 4000);
      return;
    }
    ore.alive = false;
    ore.minedAt = g.clock.elapsedTime;
    ore.group.visible = false;

    const amount = ore.type === 'gold' ? 1 : (Math.random() < 0.45 ? 2 : 1);
    g.inventory.add(ore.def.id, amount, true);
    if (g.progression) g.progression.addXp(ore.def.xp, `${ore.def.name} abgebaut`);
    sfx.hit();
    sfx.collect();
    const pos = new THREE.Vector3(ore.x, ore.y + 0.9, ore.z);
    const col = new THREE.Color(ore.def.color).multiplyScalar(1.6);
    g.fx.burst(pos, [col, new THREE.Color(2.2, 2.2, 2.2)], 24, { speed: 4, up: 3, size: 0.32, gravity: 3.5 });
    g.showFloatingText(`+${amount} ${ore.def.icon} ${ore.def.name}!`, pos, '#ffe066');
  }

  // ---------- Interact-key provider (chest, minecart, ores) ----------
  getInteraction() {
    const g = this.game;
    if (g.isDowned) return null;

    if (this.ridingCart) {
      const kmh = Math.round(this.cartSpeed * 3.6);
      return { dist: 0.1, label: `🚃 Aussteigen (${kmh} km/h)`, action: () => this.exitCart() };
    }

    const pp = g.playerGroup.position;
    let best = null;
    const consider = (dist, label, action) => {
      if (!best || dist < best.dist) best = { dist, label, action };
    };

    // Pickaxe chest at cave entrance
    if (this.chestPos) {
      const dc = Math.hypot(pp.x - this.chestPos.x, pp.z - this.chestPos.z);
      if (dc < 2.8) {
        const hasPick = g.inventory && g.inventory.count('pickaxe') > 0;
        consider(dc, hasPick ? '🧰 Minenkiste (leer)' : '🧰 Minenkiste öffnen (⛏️ Spitzhacke)', () => this.openPickaxeChest());
      }
    }

    // Collectible snowballs (3 for the big snowman!)
    for (let i = 0; i < this.snowballs.length; i++) {
      const sb = this.snowballs[i];
      if (sb.collected) continue;
      const d = Math.hypot(pp.x - sb.x, pp.z - sb.z);
      if (d < 2.6) {
        consider(d, `❄️ Schneekugel aufheben (${this.snowballsCollected + 1}/3)`, () => this.collectSnowball(sb));
      }
    }

    // Snowman build spot
    if (this.snowmanSpot && !this.snowmanBuilt) {
      const ds = Math.hypot(pp.x - this.snowmanSpot.x, pp.z - this.snowmanSpot.z);
      if (ds < 3.4) {
        const label = this.snowballsCollected >= 3
          ? '⛄ Großen Schneemann bauen!'
          : `⛄ Schneemann-Bauplatz (${this.snowballsCollected}/3 Schneekugeln)`;
        consider(ds, label, () => this.tryBuildSnowman());
      }
    }

    // Minecart
    if (this.cart) {
      const dm = Math.hypot(pp.x - this.cart.position.x, pp.z - this.cart.position.z);
      if (dm < 3.0) {
        consider(dm, '🚃 Ins Minecart einsteigen', () => this.enterCart());
      }
    }

    // Minable ores (Eisen, Kupfer, Gold)
    const hasPick = g.inventory && g.inventory.count('pickaxe') > 0;
    for (let i = 0; i < this.ores.length; i++) {
      const o = this.ores[i];
      if (!o.alive) continue;
      const d = Math.hypot(pp.x - o.x, pp.z - o.z);
      if (d < 2.7) {
        consider(d, hasPick ? `⛏️ ${o.def.icon} ${o.def.name} abbauen` : `🔒 ${o.def.name} (Spitzhacke benötigt)`, () => this.mineOre(o));
      }
    }
    return best;
  }

  // ---------- 8a. Frozen Waterfall pouring into the frozen lake ----------
  buildFrozenWaterfall() {
    const g = this.game;
    const wx = WINTER_LAKE.x - WINTER_LAKE.r - 1.5; // -48.5
    const wz = WINTER_LAKE.z - 4;                   // -204
    const by = LAKE_Y;

    const cliffMat = new THREE.MeshLambertMaterial({ color: 0x6f859e, flatShading: true });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf6fbff, flatShading: false });
    const iceFallMat = new THREE.MeshPhongMaterial({
      color: 0xbef2ff,
      emissive: 0x3b9cd9,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.88,
      shininess: 120,
      flatShading: true
    });

    // Snowy cliff rock backing the frozen waterfall (facing +X toward the frozen lake)
    const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(8.5, 1), cliffMat);
    cliff.scale.set(0.85, 1.55, 1.25);
    cliff.position.set(wx - 4.5, by + 6.5, wz);
    this.staticGroup.add(cliff);

    const cliffSnow = new THREE.Mesh(
      new THREE.SphereGeometry(7.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      snowMat
    );
    cliffSnow.scale.set(0.95, 0.45, 1.25);
    cliffSnow.position.set(wx - 4.2, by + 13.8, wz);
    this.staticGroup.add(cliffSnow);

    // Multi-layered frozen ice cascade plunging into the lake
    for (let i = -2; i <= 2; i++) {
      const h = 13.5 - Math.abs(i) * 1.1;
      const rTop = 1.05 - Math.abs(i) * 0.1;
      const rBot = 1.55 - Math.abs(i) * 0.12;
      const stream = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 8), iceFallMat);
      stream.position.set(wx + 0.4 + Math.abs(i) * 0.15, by + h / 2, wz + i * 1.45);
      stream.rotation.z = -0.14;
      this.staticGroup.add(stream);
    }

    // Sparkling frozen splash mound & icicles at top and base
    const splash = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.85, 8, 18), iceFallMat);
    splash.rotation.x = Math.PI / 2;
    splash.position.set(wx + 1.8, by + 0.3, wz);
    this.staticGroup.add(splash);

    for (let i = 0; i < 9; i++) {
      const len = 1.6 + this.rng() * 2.2;
      const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.28, len, 5), iceFallMat);
      icicle.rotation.x = Math.PI;
      icicle.position.set(wx + 1.1, by + 12.6 - len / 2, wz - 3.2 + i * 0.8);
      this.staticGroup.add(icicle);
    }

    const wfLight = new THREE.PointLight(0x88e5ff, 2.0, 26);
    wfLight.position.set(wx + 3.2, by + 6.5, wz);
    g.scene.add(wfLight);

    g.colliders.push({ type: 'cylinder', x: wx - 2.5, z: wz, radius: 6.2, minY: by - 1, maxY: by + 14 });
  }

  // ---------- 8b. Helper to build a cute snowman ----------
  createSnowmanMesh(scale = 1, scarfColor = 0xe63946) {
    const grp = new THREE.Group();
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf8fbff, flatShading: false });
    const coalMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const carrotMat = new THREE.MeshLambertMaterial({ color: 0xff7b00 });
    const scarfMat = new THREE.MeshLambertMaterial({ color: scarfColor });
    const hatMat = new THREE.MeshLambertMaterial({ color: 0x2b2d42 });
    const stickMat = new THREE.MeshLambertMaterial({ color: 0x6d472a });

    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 12), snowMat);
    b1.position.y = 0.72;
    grp.add(b1);
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), snowMat);
    b2.position.y = 1.72;
    grp.add(b2);
    const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12), snowMat);
    b3.position.y = 2.52;
    grp.add(b3);

    // Scarf around neck + hanging end
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.1, 8, 16), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 2.15;
    grp.add(scarf);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.08), scarfMat);
    tail.position.set(0.32, 1.85, 0.36);
    tail.rotation.z = -0.2;
    grp.add(tail);

    // Eyes, buttons & carrot nose
    [-0.14, 0.14].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), coalMat);
      eye.position.set(ex, 2.6, 0.4);
      grp.add(eye);
    });
    [1.55, 1.78, 1.98].forEach(by => {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), coalMat);
      btn.position.set(0, by, 0.59);
      grp.add(btn);
    });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 7), carrotMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 2.5, 0.58);
    grp.add(nose);

    // Top hat with matching ribbon
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 14), hatMat);
    brim.position.y = 2.92;
    grp.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.52, 14), hatMat);
    crown.position.y = 3.2;
    grp.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.36, 0.1, 14), scarfMat);
    band.position.y = 3.0;
    grp.add(band);

    // Stick arms
    [-1, 1].forEach(side => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.05, 6), stickMat);
      arm.position.set(side * 0.85, 1.88, 0);
      arm.rotation.z = side * 0.95;
      grp.add(arm);
    });

    grp.scale.setScalar(scale);
    return grp;
  }

  // ---------- 8c. Three cute little snowmen decorating the snow biome ----------
  buildLittleSnowmen() {
    const g = this.game;
    const spots = [
      { x: -16, z: -152, sc: 0.68, rot: 0.4, scarf: 0xe63946 },
      { x: 14, z: -186, sc: 0.72, rot: -0.6, scarf: 0x9d4edd },
      { x: -8, z: -222, sc: 0.65, rot: 0.8, scarf: 0x06b6d4 }
    ];
    spots.forEach(s => {
      const y = winterHeight(s.x, s.z);
      const sm = this.createSnowmanMesh(s.sc, s.scarf);
      sm.position.set(s.x, y, s.z);
      sm.rotation.y = s.rot;
      this.staticGroup.add(sm);
      g.colliders.push({ type: 'cylinder', x: s.x, z: s.z, radius: 0.7 * s.sc, minY: y - 1, maxY: y + 2.6 });
    });
  }

  // ---------- 8d. 3 Collectible snowballs + interactive big snowman build spot ----------
  buildSnowmanBuilder() {
    const g = this.game;
    const haloTex = createSoftSpriteTexture();
    const ballMat = new THREE.MeshLambertMaterial({ color: 0xf8fbff, emissive: 0x3b82c4, emissiveIntensity: 0.25 });

    const ballSpots = [
      { x: -16, z: -166 },
      { x: 20, z: -175 },
      { x: -2, z: -216 }
    ];
    ballSpots.forEach((sp, idx) => {
      const y = winterHeight(sp.x, sp.z);
      const grp = new THREE.Group();
      grp.position.set(sp.x, y, sp.z);
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 12), ballMat);
      sphere.position.y = 0.52;
      sphere.castShadow = true;
      grp.add(sphere);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTex,
        color: new THREE.Color(1.0, 2.0, 2.8),
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }));
      halo.scale.setScalar(2.2);
      halo.position.y = 0.65;
      grp.add(halo);

      g.scene.add(grp);
      this.snowballs.push({ idx, x: sp.x, y, z: sp.z, group: grp, collected: false });
    });

    // Designated build spot for the giant snowman
    const sx = -10;
    const sz = -176;
    const sy = winterHeight(sx, sz);
    this.snowmanSpot = { x: sx, y: sy, z: sz };

    const marker = new THREE.Group();
    marker.position.set(sx, sy, sz);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.85, 28),
      new THREE.MeshBasicMaterial({ color: 0x9ee8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    marker.add(ring);

    const sign = new THREE.Sprite(new THREE.SpriteMaterial({
      map: signTexture('⛄ Schneemann-Bauplatz (3 Kugeln)'),
      transparent: true,
      depthWrite: false
    }));
    sign.scale.set(4.8, 1.0, 1);
    sign.position.set(0, 2.2, 0);
    marker.add(sign);

    g.scene.add(marker);
    this.snowmanMarker = marker;

    // If the player already earned the forest key in a saved inventory, keep the snowman built!
    if (g.inventory && g.inventory.count('forest_key') > 0) {
      this.snowmanBuilt = true;
      this.snowballsCollected = 3;
      this.snowballs.forEach(sb => { sb.collected = true; sb.group.visible = false; });
      this.snowmanMarker.visible = false;
      const giant = this.createSnowmanMesh(1.55, 0xff4d6d);
      giant.position.set(sx, sy, sz);
      giant.rotation.y = 0.25;
      g.scene.add(giant);
      g.colliders.push({ type: 'cylinder', x: sx, z: sz, radius: 1.3, minY: sy - 1, maxY: sy + 5.2 });
    }
  }

  collectSnowball(sb) {
    if (sb.collected) return;
    const g = this.game;
    sb.collected = true;
    sb.group.visible = false;
    this.snowballsCollected++;
    sfx.collect();
    const pos = new THREE.Vector3(sb.x, sb.y + 0.7, sb.z);
    g.fx.burst(pos, [new THREE.Color(2.2, 2.5, 2.8), new THREE.Color(1.0, 2.0, 2.8)], 24, { speed: 3.5, up: 2.5, size: 0.32 });
    if (this.snowballsCollected >= 3) {
      g.showToast('❄️ Alle 3 Schneekugeln gefunden! Geh zum ⛄ Schneemann-Bauplatz und bau deinen Schneemann!', 5000);
    } else {
      g.showToast(`❄️ Schneekugel eingesammelt (${this.snowballsCollected}/3)!`, 2600);
    }
  }

  tryBuildSnowman() {
    const g = this.game;
    if (this.snowmanBuilt) return;
    if (this.snowballsCollected < 3) {
      g.showToast(`⛄ Dir fehlen noch ${3 - this.snowballsCollected} Schneekugel(n) – schau dich im Schneeland um!`, 3500);
      return;
    }
    this.snowmanBuilt = true;
    if (this.snowmanMarker) this.snowmanMarker.visible = false;
    const { x, y, z } = this.snowmanSpot;
    const giant = this.createSnowmanMesh(1.55, 0xff4d6d);
    giant.position.set(x, y, z);
    giant.rotation.y = 0.25;
    g.scene.add(giant);
    g.colliders.push({ type: 'cylinder', x, z, radius: 1.3, minY: y - 1, maxY: y + 5.2 });
    sfx.victory();
    g.fx.ringWave(new THREE.Vector3(x, y + 0.2, z), new THREE.Color(1.4, 2.4, 2.8), 6.5, 0.8);
    g.fx.burst(new THREE.Vector3(x, y + 2.6, z), [new THREE.Color(2.6, 2.4, 1.0), new THREE.Color(1.4, 2.4, 2.8)], 60, { speed: 6, up: 4, size: 0.4, gravity: 3 });
    if (g.inventory) {
      g.inventory.addCoins(30, 'Schneemann gebaut');
      if (g.inventory.count('forest_key') <= 0) g.inventory.add('forest_key', 1, true);
    }
    if (g.forest) g.forest.checkUnlock();
    if (g.progression) g.progression.addXp(50, 'Großer Schneemann');
    g.showToast('⛄ Juhu! Der Schneemann schenkt dir den 🗝️ Zauberwald-Schlüssel! Das Portal zum Zauberwald ist jetzt offen!', 6500);
  }

  // ---------- 8e. Giant illuminated Christmas Tree with ornaments, lights & gifts ----------
  buildChristmasTree() {
    const g = this.game;
    const tx = 6;
    const tz = -188;
    const ty = winterHeight(tx, tz);
    this.christmasTreePos = { x: tx, y: ty, z: tz };

    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5c3e26, flatShading: true });
    const pineMat = new THREE.MeshLambertMaterial({ color: 0x1b5e3c, flatShading: true });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf7fbff, flatShading: true });
    const starMat = new THREE.MeshLambertMaterial({ color: 0xffe45e, emissive: 0xffb703, emissiveIntensity: 1.7 });
    const ornamentMats = [0xff3b5c, 0xffd166, 0x4cc9f0, 0xc77dff, 0xff70a6].map(c =>
      new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.75 })
    );
    const fairyLightMat = new THREE.MeshLambertMaterial({ color: 0xfff3b0, emissive: 0xffd166, emissiveIntensity: 1.8 });

    const tree = new THREE.Group();
    tree.position.set(tx, ty, tz);
    tree.scale.setScalar(1.28); // Taller and grander than every other tree in the biome!

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.9, 2.4, 8), trunkMat);
    trunk.position.y = 1.2;
    tree.add(trunk);

    // 5 lush snow-dusted evergreen tiers
    const tiers = [
      { y: 3.4, r: 4.2, h: 3.2 },
      { y: 5.4, r: 3.4, h: 2.9 },
      { y: 7.2, r: 2.6, h: 2.6 },
      { y: 8.8, r: 1.85, h: 2.3 },
      { y: 10.2, r: 1.15, h: 1.9 }
    ];
    tiers.forEach((tr, idx) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(tr.r, tr.h, 10), pineMat);
      cone.position.y = tr.y;
      cone.castShadow = true;
      tree.add(cone);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(tr.r * 0.82, tr.h * 0.42, 10), snowMat);
      cap.position.y = tr.y + tr.h * 0.28;
      tree.add(cap);

      // Colorful glowing ornaments + warm fairy lights around every tier
      const orbCount = Math.max(5, 12 - idx * 2);
      for (let k = 0; k < orbCount; k++) {
        const a = (k / orbCount) * Math.PI * 2 + idx * 0.6;
        const rad = tr.r * 0.78;
        const oy = tr.y - tr.h * 0.25 + (k % 2) * 0.45;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), ornamentMats[(k + idx) % ornamentMats.length]);
        orb.position.set(Math.cos(a) * rad, oy, Math.sin(a) * rad);
        tree.add(orb);

        const lightBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), fairyLightMat);
        const la = a + Math.PI / orbCount;
        lightBulb.position.set(Math.cos(la) * (rad * 0.96), oy + 0.22, Math.sin(la) * (rad * 0.96));
        tree.add(lightBulb);
      }
    });

    // Radiant golden star on top of the tree
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), starMat);
    star.position.y = 11.65;
    star.scale.set(1, 1.25, 0.55);
    tree.add(star);

    // Colorful gift boxes underneath the tree
    const giftColors = [0xff4d6d, 0x4cc9f0, 0x9d4edd, 0xffb703, 0x52b788];
    const ribbonMat = new THREE.MeshLambertMaterial({ color: 0xffe66d });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      const dist = 2.0 + (i % 2) * 1.1;
      const sz = 0.75 + (i % 3) * 0.22;
      const gx = Math.cos(a) * dist;
      const gz = Math.sin(a) * dist;
      const box = new THREE.Mesh(new THREE.BoxGeometry(sz, sz * 0.85, sz), new THREE.MeshLambertMaterial({ color: giftColors[i % giftColors.length] }));
      box.position.set(gx, sz * 0.42, gz);
      box.rotation.y = a;
      tree.add(box);
      const rib = new THREE.Mesh(new THREE.BoxGeometry(sz + 0.04, sz * 0.88, 0.14), ribbonMat);
      rib.position.set(gx, sz * 0.42, gz);
      rib.rotation.y = a;
      tree.add(rib);
    }

    this.staticGroup.add(tree);

    // Warm golden glow light that ALWAYS shines around the Christmas tree
    const treeLight = new THREE.PointLight(0xffd275, 3.6, 48);
    treeLight.position.set(tx, ty + 8.5, tz);
    g.scene.add(treeLight);
    this.treeLight = treeLight;

    // Soft magical halo sprite around the top star
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: createSoftSpriteTexture(),
      color: new THREE.Color(2.6, 2.2, 0.9),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    halo.scale.setScalar(6.8);
    halo.position.set(tx, ty + 14.9, tz);
    g.scene.add(halo);
    this.treeHalo = halo;

    g.colliders.push({ type: 'cylinder', x: tx, z: tz, radius: 1.8, minY: ty - 1, maxY: ty + 14 });
  }

  // ---------- 8e2. Cozy glowing igloos, snow benches & festive lanterns ----------
  buildIgloosAndDetails() {
    const g = this.game;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f2f8ff';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#b4d2ee';
    ctx.lineWidth = 3;
    for (let row = 0; row < 6; row++) {
      const y = row * 21 + 10;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
      for (let col = 0; col < 8; col++) {
        const x = col * 32 + (row % 2) * 16;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 21); ctx.stroke();
      }
    }
    const iglooTex = new THREE.CanvasTexture(c);
    iglooTex.colorSpace = THREE.SRGBColorSpace;
    iglooTex.wrapS = THREE.RepeatWrapping;

    const iglooMat = new THREE.MeshLambertMaterial({ map: iglooTex, flatShading: false });
    const warmDoorMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x7c502e, flatShading: true });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf7fbff, flatShading: true });
    const lampMat = new THREE.MeshLambertMaterial({ color: 0xffe999, emissive: 0xffb703, emissiveIntensity: 1.3 });

    // 2 cozy glowing igloos nestled near the Christmas tree & lake
    const igloos = [
      { x: 24, z: -172, rot: -0.95 },
      { x: -34, z: -168, rot: 0.7 }
    ];
    igloos.forEach(ig => {
      const y = winterHeight(ig.x, ig.z);
      const grp = new THREE.Group();
      grp.position.set(ig.x, y - 0.1, ig.z);
      grp.rotation.y = ig.rot;

      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.9, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), iglooMat);
      dome.castShadow = true;
      dome.receiveShadow = true;
      grp.add(dome);

      const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.9, 14, 1, false, 0, Math.PI), iglooMat);
      tunnel.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      tunnel.position.set(0, 0, 2.75);
      grp.add(tunnel);

      // Warm cozy interior light glowing from the igloo doorway
      const door = new THREE.Mesh(new THREE.CircleGeometry(0.88, 16, 0, Math.PI), warmDoorMat);
      door.position.set(0, 0.02, 3.72);
      grp.add(door);

      // Little lantern post beside the igloo entrance
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.1, 6), woodMat);
      post.position.set(1.65, 1.05, 3.1);
      grp.add(post);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lampMat);
      orb.position.set(1.65, 2.2, 3.1);
      grp.add(orb);

      this.staticGroup.add(grp);
      const pt = new THREE.PointLight(0xffcb69, 1.6, 16);
      pt.position.set(ig.x + Math.sin(ig.rot) * 3.8, y + 1.4, ig.z + Math.cos(ig.rot) * 3.8);
      g.scene.add(pt);
      g.colliders.push({ type: 'cylinder', x: ig.x, z: ig.z, radius: 3.1, minY: y - 1, maxY: y + 3.2 });
    });

    // Cute snow-dusted wooden benches facing the frozen lake & Christmas tree
    [
      { x: -4, z: -186, rot: -1.1 },
      { x: 14, z: -195, rot: -1.8 },
      { x: -12, z: -214, rot: -0.4 }
    ].forEach(bn => {
      const y = winterHeight(bn.x, bn.z);
      const b = new THREE.Group();
      b.position.set(bn.x, y, bn.z);
      b.rotation.y = bn.rot;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.7), woodMat);
      seat.position.y = 0.55;
      b.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.65, 0.14), woodMat);
      back.position.set(0, 0.95, -0.3);
      back.rotation.x = -0.15;
      b.add(back);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.08, 0.2), snowMat);
      cap.position.set(0, 1.28, -0.34);
      b.add(cap);
      [-0.85, 0.85].forEach(lx => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.62), woodMat);
        leg.position.set(lx, 0.27, 0);
        b.add(leg);
      });
      this.staticGroup.add(b);
    });

    // Festive lantern posts ringing the Christmas tree plaza
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      const lx = 6 + Math.cos(a) * 10.5;
      const lz = -188 + Math.sin(a) * 10.5;
      const ly = winterHeight(lx, lz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.8, 6), woodMat);
      post.position.set(lx, ly + 1.4, lz);
      this.staticGroup.add(post);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), lampMat);
      orb.position.set(lx, ly + 2.95, lz);
      this.staticGroup.add(orb);
    }
  }

  // ---------- 8f. Cute hopping snow bunnies ----------
  buildSnowBunnies() {
    const g = this.game;
    const spots = [
      { x: -6, z: -162 }, { x: 12, z: -170 }, { x: -2, z: -198 },
      { x: 18, z: -206 }, { x: -12, z: -228 }, { x: 8, z: -158 }
    ];
    spots.forEach((sp, i) => {
      const y = winterHeight(sp.x, sp.z);
      const mesh = createCritterLite('bunny', {
        scale: 0.72,
        colors: { body: 0xfbfdff, belly: 0xffffff, iris: i % 2 ? 0x5f86ff : 0xff70a6 },
        glow: 0.2
      });
      mesh.position.set(sp.x, y, sp.z);
      mesh.userData.baseY = y;
      mesh.rotation.y = this.rng() * Math.PI * 2;
      g.scene.add(mesh);
      this.bunnies.push({
        mesh,
        homeX: sp.x,
        homeZ: sp.z,
        tx: sp.x,
        tz: sp.z,
        wait: this.rng() * 3,
        seed: this.rng() * 10,
        hop: 0
      });
    });
  }

  // ---------- 8g. Magical low ground mist drifting across the snow biome ----------
  buildMagicMist() {
    const count = 130;
    this.mistBase = [];
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const r = 6 + Math.sqrt(this.rng()) * (WINTER.r - 12);
      const x = WINTER.x + Math.cos(a) * r;
      const z = WINTER.z + Math.sin(a) * r;
      const y = winterHeight(x, z) + 0.55 + this.rng() * 0.9;
      this.mistBase.push({ x, y, z, ph: this.rng() * 100, sp: 0.25 + this.rng() * 0.35 });
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.mistMat = new THREE.PointsMaterial({
      map: createSoftSpriteTexture(),
      color: new THREE.Color(0.82, 0.93, 1.0),
      size: 9.5,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.mist = new THREE.Points(geo, this.mistMat);
    this.mist.frustumCulled = false;
    this.game.scene.add(this.mist);
  }

  // ---------- 8. Snow-covered fir trees (placed loosely so the plain stays wide & open) ----------
  okDecorSpot(x, z, pad = 2.5) {
    const r = Math.hypot(x - WINTER.x, z - WINTER.z);
    if (r > WINTER.r - 8) return false;
    // Keep frozen lake, Christmas tree, igloos, waterfall & snowman spot open
    if (Math.hypot(x - WINTER_LAKE.x, z - WINTER_LAKE.z) < WINTER_LAKE.r + pad + 2) return false;
    if (this.christmasTreePos && Math.hypot(x - this.christmasTreePos.x, z - this.christmasTreePos.z) < 12 + pad) return false;
    if (this.snowmanSpot && Math.hypot(x - this.snowmanSpot.x, z - this.snowmanSpot.z) < 7 + pad) return false;
    if (Math.hypot(x - 24, z - (-172)) < 7 + pad || Math.hypot(x - (-34), z - (-168)) < 7 + pad) return false;
    if (Math.hypot(x - (WINTER_LAKE.x - WINTER_LAKE.r - 3), z - (WINTER_LAKE.z - 4)) < 12 + pad) return false;
    if (inMineArea(x, z)) return false;
    if (Math.hypot(x - WINTER_CAVE.x, z - (WINTER_CAVE.z + 16)) < 18 + pad) return false;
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

  // ---------- 9. Glowing ice crystal clusters ----------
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

  // ---------- 10. Gentle snowfall over the winterland (outside the cave) ----------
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

  // ---------- Frame update (minecart physics, ore respawn, snowfall) ----------
  update(delta = 0.016) {
    const g = this.game;
    const t = g.clock.elapsedTime;
    const cam = g.camera.position;

    // 1. Snowfall outside the mine cave
    const inZone = cam.z < -112 && Math.abs(cam.x) < 130 && !inMineArea(cam.x, cam.z);
    this.flakes.visible = inZone;
    if (inZone) {
      const fade = smoothstep(-112, -135, cam.z);
      this.snowMat.uniforms.uTime.value = t;
      this.snowMat.uniforms.uCenter.value.copy(cam);
      this.snowMat.uniforms.uOpacity.value = fade * 0.85;
    }

    // 2. Ore respawn after ORE_RESPAWN seconds
    for (let i = 0; i < this.ores.length; i++) {
      const o = this.ores[i];
      if (!o.alive && t - o.minedAt > ORE_RESPAWN) {
        o.alive = true;
        o.group.visible = true;
      }
    }

    // 3. Accelerating Minecart ride through all shafts!
    if (this.ridingCart) {
      if (g.isDowned) {
        this.exitCart();
        return;
      }
      this.cartRideTime += delta;
      // The longer you ride, the faster the minecart gets!
      this.cartSpeed = Math.min(34, 6.5 + this.cartRideTime * 1.5);
      const spRatio = Math.min(1, Math.max(0, (this.cartSpeed - 6.5) / 27.5));
      const distStep = this.cartSpeed * delta;
      this.cartT = (this.cartT + distStep / this.railLength) % 1;
      const { p, tan } = this.positionCartAt(this.cartT);

      // Compute turn curvature for cool roller-coaster banking
      const nextTan = this.railCurve.getTangentAt((this.cartT + 0.015) % 1).normalize();
      const crossY = tan.x * nextTan.z - tan.z * nextTan.x;
      const targetBank = Math.max(-0.34, Math.min(0.34, crossY * (1.8 + spRatio * 2.4)));
      this.cartBank += (targetBank - this.cartBank) * Math.min(1, delta * 8);

      // Animate cart body tilt, subtle rail bounce, and spinning wheels
      const bounce = Math.sin(t * (14 + spRatio * 18)) * (0.018 + spRatio * 0.02);
      if (this.cartBody) {
        this.cartBody.rotation.z = this.cartBank;
        this.cartBody.position.y = bounce;
      }
      if (this.cartWheels) {
        const spin = distStep / 0.22;
        this.cartWheels.forEach(w => { w.rotation.x += spin; });
      }

      // Seat the sister nicely inside the minecart facing forward (follows 3D height up to 2nd floor!)
      g.playerGroup.position.set(p.x, p.y + 0.34 + bounce, p.z);
      g.playerGroup.rotation.y = Math.atan2(tan.x, tan.z);

      // Update live speedometer HUD & speed-glow vignette
      if (this.cartKmhEl) this.cartKmhEl.textContent = `${Math.round(this.cartSpeed * 3.6)} km/h${spRatio > 0.55 ? ' ⚡' : ''}`;
      if (this.cartBarEl) this.cartBarEl.style.width = `${Math.round(15 + spRatio * 85)}%`;
      if (this.cartSpeedFx) this.cartSpeedFx.style.opacity = String((spRatio * 0.85).toFixed(2));

      // Rhythmic rail clack sound + flying wheel sparks that intensify with speed
      this.railTickAcc += distStep;
      if (this.railTickAcc >= 2.8) {
        this.railTickAcc = 0;
        sfx.step('stone');
        if (this.cartSpeed > 10.5) {
          const sparkCount = this.cartSpeed > 20 ? 10 : 5;
          const left = new THREE.Vector3(-tan.z, 0, tan.x);
          [-0.58, 0.58].forEach(side => {
            g.fx.burst(
              new THREE.Vector3(p.x + left.x * side, p.y + 0.12, p.z + left.z * side),
              [new THREE.Color(2.6, 2.0, 0.7), new THREE.Color(1.4, 2.4, 2.8)],
              sparkCount,
              { speed: 2.2 + spRatio * 2.5, up: 1.2, size: 0.22, life: 0.38, gravity: 3.5 }
            );
          });
        }
      }
    }

    // 4. Gently drifting magical ground mist & shimmering Christmas tree
    if (this.mist && cam.z < -95) {
      const pos = this.mist.geometry.attributes.position.array;
      for (let i = 0; i < this.mistBase.length; i++) {
        const m = this.mistBase[i];
        pos[i * 3] = m.x + Math.sin(t * m.sp + m.ph) * 2.2;
        pos[i * 3 + 1] = m.y + Math.sin(t * 0.6 + m.ph) * 0.25;
        pos[i * 3 + 2] = m.z + Math.cos(t * m.sp * 0.8 + m.ph) * 2.2;
      }
      this.mist.geometry.attributes.position.needsUpdate = true;
    }
    if (this.treeHalo) {
      const nightBoost = g.dayNight ? g.dayNight.night : 0;
      const pulse = 5.0 + Math.sin(t * 2.5) * 0.7 + nightBoost * 2.2;
      this.treeHalo.scale.setScalar(pulse);
      this.treeHalo.material.opacity = 0.55 + nightBoost * 0.38 + Math.sin(t * 3.1) * 0.08;
    }

    // 5. Hopping snow bunnies
    if (cam.z < -95 && this.bunnies.length) {
      this.bunnies.forEach(b => {
        const m = b.mesh;
        b.wait -= delta;
        const dx = b.tx - m.position.x;
        const dz = b.tz - m.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.3) {
          const step = Math.min(dist, 2.2 * delta);
          m.position.x += (dx / dist) * step;
          m.position.z += (dz / dist) * step;
          m.rotation.y = Math.atan2(dx, dz);
          b.hop += delta * 11;
          m.position.y = winterHeight(m.position.x, m.position.z) + Math.abs(Math.sin(b.hop)) * 0.35;
        } else {
          m.position.y = winterHeight(m.position.x, m.position.z);
          if (b.wait <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 2 + Math.random() * 8;
            b.tx = b.homeX + Math.cos(ang) * rad;
            b.tz = b.homeZ + Math.sin(ang) * rad;
            b.wait = 2.0 + Math.random() * 3.5;
          }
          animateCritter(m, t, b.seed);
        }
        if (m.userData.face) blinkFace(m.userData.face, t + b.seed);
      });
    }
  }
}
