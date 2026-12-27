// ==========================================
// SAKURA SUMMIT MARKET: 6 uniquely decorated, labelled & interactive shops on the
// big flat summit plateau of Sakura Mountain, each with its own custom animal vendor:
//  1. Blumenshop (Hase im Gärtner-Outfit & Blumen-Hut)
//  2. Essen-Shop (Hund im Koch-Outfit mit Löffel; Burger, Fisch & Suppe auf der Theke)
//  3. Baumaterialien-Shop (Biber im Bauarbeiter-Outfit, Hammer im Helm; im Aufbau!)
//  4. Möbel-Shop (Panda im dunkelblauen Anzug, Brille, Klemmbrett; pink-weiß & Ausstellung)
//  5. Waffen-Shop (Ziege mit Schürze & Hammer; sehr bunt & fancy, Amboss in der Mitte)
//  6. Tränke-Shop (Schwarze Katze mit Hexenhut & Kleid; dunkler, Kessel, 4 Regale, Spinne im Netz)
// ==========================================
import * as THREE from 'three';
import { ITEMS } from './inventory.js';
import { addAnimeFace, blinkFace } from './characters.js';
import { sfx } from './game/shared.js';
import { SAKURA_MOUNTAIN } from './sakuramountain.js';

const RANGE = 4.4;

function pinkPavingTex() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  const cx = 512, cy = 512;

  // Soft rose-cream mortar bed
  ctx.fillStyle = '#e7bed2';
  ctx.fillRect(0, 0, 1024, 1024);

  const stoneCols = ['#ffb3d6', '#ff9ec9', '#ffc6e0', '#f78ec0', '#ffd4e9', '#f29bc6'];
  let seed = 42;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // Concentric rings of handcrafted pink cobblestones
  const ringStep = 28;
  for (let r = 64; r <= 496; r += ringStep) {
    const count = Math.max(12, Math.round((2 * Math.PI * r) / 34));
    const offset = ((r / ringStep) % 2) * (Math.PI / count);
    for (let i = 0; i < count; i++) {
      const a0 = offset + (i / count) * Math.PI * 2;
      const a1 = offset + ((i + 1) / count) * Math.PI * 2;
      const padA = 0.012 * (260 / Math.max(120, r));
      const rIn = r - ringStep * 0.44;
      const rOut = r + ringStep * 0.44;

      ctx.beginPath();
      ctx.arc(cx, cy, rOut, a0 + padA, a1 - padA);
      ctx.arc(cx, cy, rIn, a1 - padA, a0 + padA, true);
      ctx.closePath();

      // Highlight border rings in richer pink
      const isBorderRing = r > 462 || (r > 130 && r < 164);
      ctx.fillStyle = isBorderRing
        ? (i % 2 === 0 ? '#ff6fae' : '#ff99c8')
        : stoneCols[Math.floor(rand() * stoneCols.length)];
      ctx.fill();

      // Subtle bevel highlight & stone edge
      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Decorative pink sakura rosette center under the fountain
  ctx.fillStyle = '#ff8ec2';
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fill();
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    ctx.fillStyle = '#ffe2f0';
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32, 16, 8, a, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function shopSignTex(title, subtitle, bg = '#fff4fa', border = '#ff66a3', fg = '#7a1c4b') {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 104;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(6, 6, 372, 92, 18);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = '800 32px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 192, 40);
  ctx.font = '600 20px "Segoe UI", sans-serif';
  ctx.globalAlpha = 0.85;
  ctx.fillText(subtitle, 192, 74);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function awningTex(colors) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  const w = 256 / colors.length;
  colors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(i * w, 0, w + 1, 64);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function cobwebTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(235, 244, 255, 0.82)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 122, Math.sin(a) * 122);
    ctx.stroke();
  }
  ctx.lineWidth = 1.2;
  for (let r = 22; r <= 112; r += 20) {
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * (Math.PI * 0.5);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SakuraShops {
  constructor(game) {
    this.game = game;
    this.shops = [];
    this.vendors = [];
    this.spider = null;
    this.cauldronBubbles = [];
    this.fountainDrops = [];
    this.fountainRipples = [];
    this.fountainPetals = [];
    this.fountainCrown = null;
    this.openShopDef = null;

    this.cx = SAKURA_MOUNTAIN.x; // -4
    this.cz = SAKURA_MOUNTAIN.z; // 84
    this.floorY = game.getTerrainHeight(this.cx, this.cz);
    this.plazaTopY = this.floorY + 0.08;

    this.buildPlaza();
    this.buildFountain();
    this.buildAllSixShops();
    this.buildShopUI();
  }

  // ---------- Flat pink-cobblestone paved plaza on the summit plateau ----------
  buildPlaza() {
    const g = this.game;
    const paveTex = pinkPavingTex();
    const topMat = new THREE.MeshLambertMaterial({ map: paveTex });
    const sideMat = new THREE.MeshLambertMaterial({ color: 0xe688b4, flatShading: true });

    // Solid flat circular stone terrace (100% level pink-stone paving)
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(16.6, 16.9, 0.16, 48),
      [sideMat, topMat, sideMat]
    );
    plaza.position.set(this.cx, this.floorY, this.cz);
    plaza.receiveShadow = true;
    g.scene.add(plaza);

    // Individual 3D pink curb stones around the circular edge
    const curbCols = [0xff85bc, 0xffaad1, 0xf272ad, 0xffc2df];
    const curbMats = curbCols.map(col => new THREE.MeshLambertMaterial({ color: col, flatShading: true }));
    const curbCount = 44;
    for (let i = 0; i < curbCount; i++) {
      const a = (i / curbCount) * Math.PI * 2;
      const sx = this.cx + Math.sin(a) * 16.45;
      const sz = this.cz + Math.cos(a) * 16.45;
      const stone = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.18, 0.58), curbMats[i % curbMats.length]);
      stone.position.set(sx, this.plazaTopY + 0.04, sz);
      stone.rotation.y = a;
      g.scene.add(stone);
    }
  }

  // ---------- Detailed multi-tiered Sakura Marble Fountain in the center ----------
  buildFountain() {
    const g = this.game;
    const fg = new THREE.Group();
    fg.position.set(this.cx, this.plazaTopY, this.cz);

    const marble = new THREE.MeshLambertMaterial({ color: 0xfff5fa, flatShading: true });
    const roseStone = new THREE.MeshLambertMaterial({ color: 0xffb3d6, flatShading: true });
    const deepPink = new THREE.MeshLambertMaterial({ color: 0xff6fae, flatShading: true });
    const gold = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x664400, emissiveIntensity: 0.25 });
    const waterMat = new THREE.MeshLambertMaterial({
      color: 0x6ce5ff,
      emissive: 0x1b7ca8,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.88
    });

    // 1. Two stepped circular marble & pink-quartz plinths
    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 4.0, 0.2, 24), roseStone);
    step1.position.y = 0.1;
    step1.receiveShadow = true;
    fg.add(step1);

    const step2 = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.55, 0.22, 24), marble);
    step2.position.y = 0.31;
    step2.receiveShadow = true;
    fg.add(step2);

    // 2. Sculpted outer basin wall + rounded seating rim
    const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(3.18, 3.05, 0.72, 24, 1, true), marble);
    basinOuter.position.y = 0.78;
    basinOuter.castShadow = true;
    fg.add(basinOuter);

    const basinInner = new THREE.Mesh(
      new THREE.CylinderGeometry(2.88, 2.88, 0.72, 24, 1, true),
      new THREE.MeshLambertMaterial({ color: 0xd9f7ff, side: THREE.BackSide })
    );
    basinInner.position.y = 0.78;
    fg.add(basinInner);

    const basinFloor = new THREE.Mesh(new THREE.CircleGeometry(2.9, 24), new THREE.MeshLambertMaterial({ color: 0x7fd8f5 }));
    basinFloor.rotation.x = -Math.PI / 2;
    basinFloor.position.y = 0.44;
    fg.add(basinFloor);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.04, 0.17, 10, 32), roseStone);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.14;
    fg.add(rim);

    // 12 decorative pink-stone medallions & golden orbs around the basin wall
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.68, 0.22), roseStone);
      pilaster.position.set(Math.sin(a) * 3.16, 0.76, Math.cos(a) * 3.16);
      pilaster.rotation.y = a;
      fg.add(pilaster);

      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), i % 2 === 0 ? deepPink : gold);
      gem.position.set(Math.sin(a) * 3.28, 0.8, Math.cos(a) * 3.28);
      fg.add(gem);
    }

    // Lower sparkling water surface
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.92, 28), waterMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.96;
    fg.add(pool);

    // Expanding ripple rings on the lower pool
    for (let r = 0; r < 3; r++) {
      const rip = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.56, 24),
        new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
      );
      rip.rotation.x = -Math.PI / 2;
      rip.position.y = 0.985;
      fg.add(rip);
      this.fountainRipples.push({ mesh: rip, ph: r / 3 });
    }

    // Floating pink sakura petals drifting on the water
    const petalMat = new THREE.MeshBasicMaterial({ color: 0xffa6d0, side: THREE.DoubleSide });
    for (let p = 0; p < 10; p++) {
      const pet = new THREE.Mesh(new THREE.CircleGeometry(0.12, 6), petalMat);
      pet.rotation.x = -Math.PI / 2;
      const a = (p / 10) * Math.PI * 2;
      const rad = 1.4 + (p % 3) * 0.42;
      pet.position.set(Math.sin(a) * rad, 0.99, Math.cos(a) * rad);
      fg.add(pet);
      this.fountainPetals.push({ mesh: pet, a, rad, speed: 0.18 + (p % 3) * 0.06 });
    }

    // 3. Fluted central marble column + 4 carved lotus buttresses
    const baseCol = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.92, 1.35, 16), marble);
    baseCol.position.y = 1.15;
    fg.add(baseCol);

    const goldRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.06, 8, 20), gold);
    goldRing1.rotation.x = Math.PI / 2;
    goldRing1.position.y = 1.78;
    fg.add(goldRing1);

    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const scroll = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.95, 0.52), roseStone);
      scroll.position.set(Math.sin(a) * 0.78, 1.25, Math.cos(a) * 0.78);
      scroll.rotation.y = a;
      fg.add(scroll);
    }

    // 4. Middle scalloped basin (tier 2)
    const tier2Shell = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 0.65, 0.52, 20), marble);
    tier2Shell.position.y = 2.02;
    fg.add(tier2Shell);
    const tier2Rim = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.11, 8, 24), roseStone);
    tier2Rim.rotation.x = Math.PI / 2;
    tier2Rim.position.y = 2.28;
    fg.add(tier2Rim);
    const tier2Water = new THREE.Mesh(new THREE.CircleGeometry(1.64, 20), waterMat);
    tier2Water.rotation.x = -Math.PI / 2;
    tier2Water.position.y = 2.26;
    fg.add(tier2Water);

    // 5. Upper fluted column & top lotus basin (tier 3)
    const upperCol = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.5, 1.05, 14), marble);
    upperCol.position.y = 2.75;
    fg.add(upperCol);
    const tier3Shell = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.35, 0.38, 16), roseStone);
    tier3Shell.position.y = 3.35;
    fg.add(tier3Shell);
    const tier3Water = new THREE.Mesh(new THREE.CircleGeometry(0.86, 16), waterMat);
    tier3Water.rotation.x = -Math.PI / 2;
    tier3Water.position.y = 3.53;
    fg.add(tier3Water);

    // 6. Blooming pink crystal Sakura Lotus finial at the very top
    const crown = new THREE.Group();
    crown.position.y = 3.78;
    const lotusMat = new THREE.MeshLambertMaterial({
      color: 0xff85c0,
      emissive: 0xff4d94,
      emissiveIntensity: 0.45,
      flatShading: true
    });
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      const pet = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.52, 5), lotusMat);
      pet.position.set(Math.sin(a) * 0.24, 0.12, Math.cos(a) * 0.24);
      pet.rotation.set(Math.cos(a) * 0.65, 0, -Math.sin(a) * 0.65);
      crown.add(pet);
    }
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x80ecff, emissiveIntensity: 0.85 })
    );
    crystal.position.y = 0.35;
    crown.add(crystal);
    fg.add(crown);
    this.fountainCrown = crown;

    // 7. Sparkling animated water-arc streams (from top & middle tiers)
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xd9f8ff, transparent: true, opacity: 0.85 });
    // 8 streams from middle tier to lower pool (3 drops per stream)
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      for (let d = 0; d < 3; d++) {
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), dropMat);
        fg.add(drop);
        this.fountainDrops.push({
          mesh: drop,
          a,
          r0: 1.68,
          r1: 2.48,
          y0: 2.28,
          y1: 0.98,
          arc: 0.42,
          ph: (d / 3) + s * 0.11,
          speed: 0.95
        });
      }
    }
    // 6 streams from top lotus crown to middle tier (3 drops per stream)
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2 + 0.25;
      for (let d = 0; d < 3; d++) {
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), dropMat);
        fg.add(drop);
        this.fountainDrops.push({
          mesh: drop,
          a,
          r0: 0.18,
          r1: 1.28,
          y0: 4.18,
          y1: 2.28,
          arc: 0.55,
          ph: (d / 3) + s * 0.17,
          speed: 1.05
        });
      }
    }

    // Soft aqua-pink glow illuminating the fountain
    const fLight = new THREE.PointLight(0x9ff3ff, 2.0, 18);
    fLight.position.set(0, 2.8, 0);
    fg.add(fLight);

    g.scene.add(fg);
    g.colliders.push({ type: 'cylinder', x: this.cx, z: this.cz, radius: 3.35, minY: this.plazaTopY - 1, maxY: this.plazaTopY + 4.5 });
  }

  // ---------- Helper: base wooden/themed stall frame ----------
  makeStallBase(group, { w = 4.6, d = 2.6, h = 3.2, woodCol = 0x9b6b43, counterCol = 0xc9925c, awningCols = ['#ffffff', '#ff99c8'], roof = true, walls = false, dark = false }) {
    const wood = new THREE.MeshLambertMaterial({ color: woodCol, flatShading: true });
    const counterMat = new THREE.MeshLambertMaterial({ color: counterCol, flatShading: true });
    // Counter
    const counter = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 1.0, 1.0), wood);
    counter.position.set(0, 0.5, d / 2 - 0.45);
    counter.castShadow = true;
    group.add(counter);

    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 1.18), counterMat);
    top.position.set(0, 1.05, d / 2 - 0.45);
    group.add(top);

    // 4 Corner posts
    [[-w / 2 + 0.12, d / 2 - 0.12], [w / 2 - 0.12, d / 2 - 0.12], [-w / 2 + 0.12, -d / 2 + 0.12], [w / 2 - 0.12, -d / 2 + 0.12]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, h, 7), wood);
      post.position.set(px, h / 2, pz);
      group.add(post);
    });

    if (walls) {
      const wallMat = new THREE.MeshLambertMaterial({ color: dark ? 0x261a38 : 0xffeef6, flatShading: true });
      const backW = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), wallMat);
      backW.position.set(0, h / 2, -d / 2 + 0.08);
      group.add(backW);
      [-w / 2 + 0.08, w / 2 - 0.08].forEach(sx => {
        const sideW = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, d), wallMat);
        sideW.position.set(sx, h / 2, 0);
        group.add(sideW);
      });
    }

    if (roof) {
      const awning = new THREE.Mesh(
        new THREE.PlaneGeometry(w + 0.5, d + 0.8),
        new THREE.MeshLambertMaterial({ map: awningTex(awningCols), side: THREE.DoubleSide })
      );
      awning.position.set(0, h + 0.05, 0.1);
      awning.rotation.x = -Math.PI / 2 + 0.22;
      group.add(awning);
    }
  }

  addSign(group, title, subtitle, y, z, style = {}) {
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({
      map: shopSignTex(title, subtitle, style.bg, style.border, style.fg),
      transparent: true,
      depthWrite: false
    }));
    sign.scale.set(3.8, 1.0, 1);
    sign.position.set(0, y, z);
    group.add(sign);
  }

  // ---------- Helper: base humanoid-chibi animal vendor ----------
  makeVendor({ bodyCol, headCol, outfitCol, iris = 0x2b2d42 }) {
    const grp = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: outfitCol, flatShading: true });
    const furMat = new THREE.MeshLambertMaterial({ color: bodyCol, flatShading: true });
    const headMat = new THREE.MeshLambertMaterial({ color: headCol || bodyCol, flatShading: true });

    // Torso / Outfit
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.72, 12), bodyMat);
    torso.position.y = 0.62;
    grp.add(torso);

    // Legs
    [-0.14, 0.14].forEach(lx => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 8), furMat);
      leg.position.set(lx, 0.17, 0);
      grp.add(leg);
    });

    // Arms (right arm pivot returned so vendor can hold spoon/clipboard/hammer!)
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.34, 0.88, 0);
    const la = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.32, 4, 8), bodyMat);
    la.position.set(-0.04, -0.18, 0.06);
    la.rotation.z = 0.25;
    leftArm.add(la);
    grp.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.34, 0.88, 0);
    const ra = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.32, 4, 8), bodyMat);
    ra.position.set(0.04, -0.15, 0.14);
    ra.rotation.set(-0.65, 0, -0.25);
    rightArm.add(ra);
    grp.add(rightArm);

    // Head with cute anime face
    const head = new THREE.Group();
    head.position.set(0, 1.32, 0);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 14), headMat);
    head.add(skull);
    const face = addAnimeFace(skull, { center: new THREE.Vector3(0, 0, 0), radius: 0.39, spread: 0.38, eyeSize: 0.11, iris });
    grp.add(head);

    grp.userData = { head, rightArm, leftArm, face, baseY: 0, phase: Math.random() * 10 };
    return grp;
  }

  // ---------- Place all 6 bigger custom shops closely together in a circle around the central fountain ----------
  buildAllSixShops() {
    const r = 10.6;
    const shopScale = 1.24;
    // 6 shops evenly arranged in a tight, welcoming circle around the fountain
    // (the north gap at 180° opens straight onto the Torii gate & stairs)
    const angles = [
      -5 * Math.PI / 6, // 1. Blumenshop (Nord-West)
      -Math.PI / 2,     // 2. Essen-Shop (West)
      -Math.PI / 6,     // 3. Baumaterialien-Shop (Süd-West)
       Math.PI / 6,     // 4. Möbel-Shop (Süd-Ost)
       Math.PI / 2,     // 5. Waffen-Shop (Ost)
       5 * Math.PI / 6  // 6. Tränke-Shop (Nord-Ost)
    ];

    const builders = [
      (g) => this.buildFlowerShop(g),
      (g) => this.buildFoodShop(g),
      (g) => this.buildMaterialShop(g),
      (g) => this.buildFurnitureShop(g),
      (g) => this.buildWeaponShop(g),
      (g) => this.buildPotionShop(g)
    ];

    angles.forEach((ang, i) => {
      const sx = this.cx + Math.sin(ang) * r;
      const sz = this.cz + Math.cos(ang) * r;
      const sy = this.plazaTopY;
      const face = Math.atan2(this.cx - sx, this.cz - sz);

      const group = new THREE.Group();
      group.position.set(sx, sy, sz);
      group.rotation.y = face;
      group.scale.setScalar(shopScale);

      const meta = builders[i](group);
      this.game.scene.add(group);
      this.game.colliders.push({ type: 'cylinder', x: sx, z: sz, radius: 2.75, minY: sy - 1, maxY: sy + 5 });

      const front = new THREE.Vector3(sx + Math.sin(face) * 3.1, sy, sz + Math.cos(face) * 3.1);
      this.shops.push({ ...meta, x: sx, z: sz, front, group });
    });
  }

  // ==========================================
  // SHOP 1: BLUMENSHOP (Hase im Gärtner-Outfit & Blumen-Hut)
  // ==========================================
  buildFlowerShop(grp) {
    this.makeStallBase(grp, { w: 4.8, d: 2.6, woodCol: 0x8d6346, counterCol: 0xf4e4d4, awningCols: ['#ffb7d5', '#a8e6cf', '#ffffff'] });
    this.addSign(grp, '🌸 Blütenzauber', 'Blumenshop · Hase Hoppel', 3.95, 1.0, { bg: '#fff0f7', border: '#52b788', fg: '#2d6a4f' });

    // Bunny gardener vendor
    const bunny = this.makeVendor({ bodyCol: 0xfbf8f4, outfitCol: 0x40916c, iris: 0xff70a6 });
    const head = bunny.userData.head;
    const fur = new THREE.MeshLambertMaterial({ color: 0xfbf8f4 });
    const innerEar = new THREE.MeshLambertMaterial({ color: 0xffb3c6 });
    // Long bunny ears
    [-0.14, 0.14].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.42, 4, 8), fur);
      ear.position.set(ex, 0.56, -0.04);
      ear.rotation.z = ex > 0 ? -0.15 : 0.15;
      head.add(ear);
      const ie = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.3, 4, 6), innerEar);
      ie.position.set(ex, 0.54, 0.02);
      ie.rotation.z = ex > 0 ? -0.15 : 0.15;
      head.add(ie);
    });
    // Gardener overalls straps
    const strapMat = new THREE.MeshLambertMaterial({ color: 0x2d6a4f });
    [-0.14, 0.14].forEach(sx => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.32), strapMat);
      strap.position.set(sx, 0.78, 0.04);
      bunny.add(strap);
    });
    // Straw sunhat with colorful flower crown all around the brim!
    const straw = new THREE.MeshLambertMaterial({ color: 0xf4d35e });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.65, 0.06, 16), straw);
    brim.position.y = 0.28;
    head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.22, 14), straw);
    crown.position.y = 0.4;
    head.add(crown);
    const fCols = [0xff4d6d, 0xffd166, 0xc77dff, 0xff85b8, 0x4cc9f0, 0xffffff];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 7), new THREE.MeshLambertMaterial({ color: fCols[i % fCols.length] }));
      fl.position.set(Math.cos(a) * 0.44, 0.34, Math.sin(a) * 0.44);
      head.add(fl);
    }
    bunny.position.set(0, 0, -0.15);
    grp.add(bunny);
    this.vendors.push(bunny);

    // Flower pots, bouquets & watering can on and beside the counter
    const potMat = new THREE.MeshLambertMaterial({ color: 0xd97b4a });
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x40916c });
    [-1.6, -0.8, 0.8, 1.6].forEach((fx, idx) => {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.32, 8), potMat);
      pot.position.set(fx, 1.28, 0.85);
      grp.add(pot);
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * Math.PI * 2;
        const bl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), new THREE.MeshLambertMaterial({ color: fCols[(idx + b) % fCols.length] }));
        bl.position.set(fx + Math.cos(a) * 0.14, 1.56 + (b % 2) * 0.08, 0.85 + Math.sin(a) * 0.14);
        grp.add(bl);
      }
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), leafMat);
      bush.position.set(fx, 1.44, 0.85);
      grp.add(bush);
    });
    // Watering can
    const canMat = new THREE.MeshLambertMaterial({ color: 0x4cc9f0 });
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.28, 10), canMat);
    can.position.set(0, 1.26, 0.95);
    grp.add(can);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.32, 6), canMat);
    spout.position.set(0.2, 1.32, 0.95);
    spout.rotation.z = -0.7;
    grp.add(spout);

    return {
      name: 'Blütenzauber',
      owner: 'Hase Hoppel',
      icon: '🌸',
      greeting: 'Frische Kirschblüten und Gartenblumen, frisch gepflückt!',
      items: ['flower_bouquet', 'plant', 'berries', 'apple']
    };
  }

  // ==========================================
  // SHOP 2: ESSEN-SHOP (Hund im Koch-Outfit mit Löffel; Burger, Fisch & Suppe)
  // ==========================================
  buildFoodShop(grp) {
    this.makeStallBase(grp, { w: 4.8, d: 2.6, woodCol: 0xa45a3d, counterCol: 0xfff4e6, awningCols: ['#ff595e', '#ffffff'] });
    this.addSign(grp, '🍔 Sternenküche', 'Essen-Shop · Koch Bello', 3.95, 1.0, { bg: '#fff8eb', border: '#ff595e', fg: '#9b2226' });

    // Dog chef vendor
    const dog = this.makeVendor({ bodyCol: 0xd49b63, outfitCol: 0xffffff, iris: 0x4a2c17 });
    const head = dog.userData.head;
    const earMat = new THREE.MeshLambertMaterial({ color: 0x8d5524 });
    // Floppy dog ears + snout
    [-0.36, 0.36].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.28, 4, 8), earMat);
      ear.position.set(ex, 0.02, -0.02);
      ear.rotation.z = ex > 0 ? -0.25 : 0.25;
      head.add(ear);
    });
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshLambertMaterial({ color: 0xf4d8b8 }));
    snout.scale.set(1.1, 0.75, 1.1);
    snout.position.set(0, -0.08, 0.34);
    head.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshLambertMaterial({ color: 0x1e1e1e }));
    nose.position.set(0, -0.04, 0.48);
    head.add(nose);
    // Tall white chef hat (toque) + red neckerchief
    const chefMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14), chefMat);
    hatBand.position.y = 0.42;
    head.add(hatBand);
    const hatPuff = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), chefMat);
    hatPuff.scale.set(1.05, 0.8, 1.05);
    hatPuff.position.y = 0.62;
    head.add(hatPuff);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 14), new THREE.MeshLambertMaterial({ color: 0xe63946 }));
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.96;
    dog.add(scarf);
    // Wooden cooking spoon held in right hand!
    const spoonMat = new THREE.MeshLambertMaterial({ color: 0x9c6644 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.52, 6), spoonMat);
    handle.position.set(0.08, -0.1, 0.34);
    handle.rotation.x = 0.45;
    dog.userData.rightArm.add(handle);
    const bowlSp = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), spoonMat);
    bowlSp.scale.set(1, 0.45, 1.3);
    bowlSp.position.set(0.08, 0.14, 0.46);
    dog.userData.rightArm.add(bowlSp);

    dog.position.set(0, 0, -0.15);
    grp.add(dog);
    this.vendors.push(dog);

    // Counter centerpiece: Plate with Burger (left), Bowl with Soup (center), Plate with cooked Fish (right)!
    const plateMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const cy = 1.15;
    const cz = 0.92;

    // 1) Left plate: juicy Burger
    const plateL = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.3, 0.06, 16), plateMat);
    plateL.position.set(-1.15, cy, cz);
    grp.add(plateL);
    const bunMat = new THREE.MeshLambertMaterial({ color: 0xe9a94f });
    const bBot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.08, 12), bunMat);
    bBot.position.set(-1.15, cy + 0.07, cz);
    grp.add(bBot);
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.09, 12), new THREE.MeshLambertMaterial({ color: 0x5c2c16 }));
    patty.position.set(-1.15, cy + 0.15, cz);
    grp.add(patty);
    const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.42), new THREE.MeshLambertMaterial({ color: 0xffd166 }));
    cheese.position.set(-1.15, cy + 0.2, cz);
    cheese.rotation.y = 0.4;
    grp.add(cheese);
    const lettuce = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 12), new THREE.MeshLambertMaterial({ color: 0x52b788 }));
    lettuce.rotation.x = Math.PI / 2;
    lettuce.position.set(-1.15, cy + 0.23, cz);
    grp.add(lettuce);
    const bTop = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), bunMat);
    bTop.position.set(-1.15, cy + 0.23, cz);
    grp.add(bTop);

    // 2) Center between the plates: Bowl of Soup!
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.22, 0.24, 14), new THREE.MeshLambertMaterial({ color: 0xe63946 }));
    bowl.position.set(0, cy + 0.1, cz);
    grp.add(bowl);
    const soup = new THREE.Mesh(new THREE.CircleGeometry(0.32, 14), new THREE.MeshLambertMaterial({ color: 0xffb703, emissive: 0x5c3600, emissiveIntensity: 0.25 }));
    soup.rotation.x = -Math.PI / 2;
    soup.position.set(0, cy + 0.21, cz);
    grp.add(soup);
    const soupLadle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 6), new THREE.MeshLambertMaterial({ color: 0xd9d9d9 }));
    soupLadle.position.set(0.16, cy + 0.28, cz);
    soupLadle.rotation.z = -0.55;
    grp.add(soupLadle);

    // 3) Right plate: Prepared cooked Fish with lemon slice!
    const plateR = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.32, 0.06, 16), plateMat);
    plateR.position.set(1.15, cy, cz);
    grp.add(plateR);
    const fishMat = new THREE.MeshLambertMaterial({ color: 0xd4843b, flatShading: true });
    const fishBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), fishMat);
    fishBody.scale.set(1.45, 0.55, 0.8);
    fishBody.position.set(1.1, cy + 0.12, cz);
    grp.add(fishBody);
    const fishTail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 5), fishMat);
    fishTail.rotation.z = Math.PI / 2;
    fishTail.position.set(1.44, cy + 0.12, cz);
    grp.add(fishTail);
    const lemon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10), new THREE.MeshLambertMaterial({ color: 0xffe600 }));
    lemon.position.set(1.1, cy + 0.21, cz + 0.04);
    grp.add(lemon);

    return {
      name: 'Sternenküche',
      owner: 'Koch Bello',
      icon: '🍔',
      greeting: 'Wuff! Frisch vom Herd: Burger, gebratener Fisch und warme Suppe!',
      items: ['burger', 'roast_fish', 'soup', 'cake', 'bread']
    };
  }

  // ==========================================
  // SHOP 3: BAUMATERIALIEN-SHOP (Biber-Bauarbeiter mit Hammer im Helm; im Aufbau!)
  // ==========================================
  buildMaterialShop(grp) {
    // Half-built stall (no finished roof yet -> looks like it is currently under construction!)
    this.makeStallBase(grp, { w: 4.8, d: 2.6, woodCol: 0xb07d4f, counterCol: 0xd4a373, roof: false });
    this.addSign(grp, '🪵 Biber-Bau', 'Baumaterial · Im Aufbau!', 3.95, 1.0, { bg: '#fff3d6', border: '#f77f00', fg: '#6b3e00' });

    const woodLight = new THREE.MeshLambertMaterial({ color: 0xd4a373, flatShading: true });
    const woodDark = new THREE.MeshLambertMaterial({ color: 0x8c5a32, flatShading: true });
    const brickMat = new THREE.MeshLambertMaterial({ color: 0xb5533c, flatShading: true });
    const coneMat = new THREE.MeshLambertMaterial({ color: 0xff6b00 });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });

    // Half-finished roof beams + crooked planks & rolled tarp
    [-1.4, 0, 1.4].forEach((rx, idx) => {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 3.0), woodDark);
      rafter.position.set(rx, 3.25, 0);
      rafter.rotation.x = 0.14;
      grp.add(rafter);
      if (idx < 2) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 2.8), woodLight);
        plank.position.set(rx + 0.4, 3.36, -0.1);
        plank.rotation.set(0.14, 0.08 * idx, 0);
        grp.add(plank);
      }
    });
    // Leaning unfinished wooden boards & wooden ladder
    const leaning = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.55), woodLight);
    leaning.position.set(-2.5, 1.2, 0.4);
    leaning.rotation.z = -0.28;
    grp.add(leaning);

    [-2.1, -1.55].forEach(lx => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.4, 0.08), woodDark);
      rail.position.set(lx, 1.65, -1.45);
      rail.rotation.x = 0.25;
      grp.add(rail);
    });
    for (let r = 0; r < 6; r++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.06), woodLight);
      rung.position.set(-1.82, 0.45 + r * 0.5, -1.75 + r * 0.12);
      grp.add(rung);
    }

    // Stacks of logs, bricks & orange-white traffic cones!
    for (let l = 0; l < 3; l++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 8), woodDark);
      log.rotation.z = Math.PI / 2;
      log.position.set(1.4, 1.22 + (l === 2 ? 0.26 : 0), 0.85 + (l === 1 ? 0.32 : l === 2 ? 0.16 : 0));
      grp.add(log);
    }
    const bricks = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.48, 0.55), brickMat);
    bricks.position.set(-1.35, 1.34, 0.9);
    grp.add(bricks);
    [-2.4, 2.4].forEach(cx => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 8), coneMat);
      cone.position.set(cx, 0.32, 1.65);
      grp.add(cone);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.16, 8), whiteMat);
      stripe.position.set(cx, 0.34, 1.65);
      grp.add(stripe);
    });

    // Beaver construction worker vendor (orange safety vest, yellow hardhat with a HAMMER stuck in his helmet!)
    const beaver = this.makeVendor({ bodyCol: 0x7c4d2b, outfitCol: 0xff7b00, iris: 0x3a2010 });
    const head = beaver.userData.head;
    // Cute beaver buck teeth + flat beaver tail
    [-0.04, 0.04].forEach(tx => {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.04), whiteMat);
      tooth.position.set(tx, -0.18, 0.37);
      head.add(tooth);
    });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.65), new THREE.MeshLambertMaterial({ color: 0x4a2f1d }));
    tail.position.set(0, 0.35, -0.45);
    tail.rotation.x = -0.35;
    beaver.add(tail);
    // Yellow safety stripes on vest
    const vestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.42), new THREE.MeshLambertMaterial({ color: 0xffe600 }));
    vestStripe.position.set(0, 0.58, 0.04);
    beaver.add(vestStripe);
    // Yellow hard hat + hammer tucked right into the helmet!
    const hatMat = new THREE.MeshLambertMaterial({ color: 0xffd166 });
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hatMat);
    helmet.position.y = 0.18;
    head.add(helmet);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 14), hatMat);
    visor.position.set(0, 0.2, 0.08);
    head.add(visor);
    // Hammer stuck in helmet strap
    const hHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.48, 6), woodDark);
    hHandle.position.set(0.32, 0.46, 0.05);
    hHandle.rotation.z = -0.45;
    head.add(hHandle);
    const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.11), new THREE.MeshLambertMaterial({ color: 0x64748b }));
    hHead.position.set(0.42, 0.68, 0.05);
    hHead.rotation.z = -0.45;
    head.add(hHead);

    beaver.position.set(0, 0, -0.15);
    grp.add(beaver);
    this.vendors.push(beaver);

    return {
      name: 'Biber-Bau',
      owner: 'Biber Bruno',
      icon: '🪵',
      greeting: 'Hier wird noch gehämmert! Aber Holz, Stein, Eisen & Seil hab ich schon da!',
      items: ['wood', 'stone', 'rope', 'glass', 'cloth', 'iron', 'copper']
    };
  }

  // ==========================================
  // SHOP 4: MÖBEL-SHOP (Panda im dunkelblauen Anzug, Brille, Klemmbrett; sehr ordentlich pink-weiß + Ausstellung)
  // ==========================================
  buildFurnitureShop(grp) {
    this.makeStallBase(grp, { w: 5.2, d: 2.8, woodCol: 0xfff5fa, counterCol: 0xffb3d4, awningCols: ['#ffffff', '#ff99c8'], walls: true });
    this.addSign(grp, '🛋️ Möbel-Studio', 'Möbel-Shop · Herr Panda', 3.95, 1.05, { bg: '#fff5fa', border: '#ff70a6', fg: '#8c1d52' });

    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    const pinkMat = new THREE.MeshLambertMaterial({ color: 0xff8fc0, flatShading: true });
    const softPink = new THREE.MeshLambertMaterial({ color: 0xffd6e8, flatShading: true });

    // Neat showroom rug in front of the stall
    const rug = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.04, 2.2), softPink);
    rug.position.set(0, 0.02, 2.3);
    grp.add(rug);

    // Tidy Furniture Showroom Exhibition: Pink-White Sofa (left), Table + Pink Lamp (right), Chair & Bookshelf!
    // Mini Sofa
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.38, 0.72), pinkMat);
    sofaBase.position.set(-1.55, 0.22, 2.35);
    grp.add(sofaBase);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.16), pinkMat);
    sofaBack.position.set(-1.55, 0.55, 2.04);
    grp.add(sofaBack);
    [-2.24, -0.86].forEach(ax => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.74), whiteMat);
      arm.position.set(ax, 0.36, 2.35);
      grp.add(arm);
    });
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.12), whiteMat);
    pillow.position.set(-1.55, 0.52, 2.22);
    grp.add(pillow);

    // White Table + Pink Lamp (right showroom)
    const tblTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.8), whiteMat);
    tblTop.position.set(1.55, 0.62, 2.35);
    grp.add(tblTop);
    [[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), pinkMat);
      leg.position.set(1.55 + lx, 0.31, 2.35 + lz);
      grp.add(leg);
    });
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.28, 8), whiteMat);
    lampStem.position.set(1.55, 0.78, 2.35);
    grp.add(lampStem);
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.24, 10), new THREE.MeshLambertMaterial({ color: 0xff85b8, emissive: 0xff4d94, emissiveIntensity: 0.5 }));
    lampShade.position.set(1.55, 0.98, 2.35);
    grp.add(lampShade);

    // Neat White-Pink Bookshelf inside the back wall
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.0, 0.42), whiteMat);
    shelf.position.set(-1.6, 1.0, -0.95);
    grp.add(shelf);
    [0.5, 1.0, 1.5].forEach(sy => {
      const row = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.22, 0.34), pinkMat);
      row.position.set(-1.6, sy, -0.88);
      grp.add(row);
    });

    // Neat Chair on right
    const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), pinkMat);
    chairSeat.position.set(1.75, 0.48, 1.48);
    grp.add(chairSeat);
    const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.08), whiteMat);
    chairBack.position.set(1.75, 0.76, 1.24);
    grp.add(chairBack);

    // Panda vendor in dark-blue suit, glasses & holding a clipboard!
    const panda = this.makeVendor({ bodyCol: 0xffffff, headCol: 0xffffff, outfitCol: 0x1b3668, iris: 0x111827 });
    const head = panda.userData.head;
    const blackMat = new THREE.MeshLambertMaterial({ color: 0x1a1a24 });
    // Panda ears & eye patches
    [-0.28, 0.28].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), blackMat);
      ear.position.set(ex, 0.34, 0);
      head.add(ear);
      const patch = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), blackMat);
      patch.scale.set(1.1, 0.85, 0.35);
      patch.position.set(ex * 0.55, 0.02, 0.35);
      head.add(patch);
    });
    // Pink tie on the dark-blue suit!
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.04), pinkMat);
    tie.position.set(0, 0.68, 0.33);
    panda.add(tie);
    // Stylish glasses on Panda's nose!
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    [-0.14, 0.14].forEach(gx => {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 14), glassMat);
      frame.position.set(gx, 0.02, 0.42);
      head.add(frame);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), glassMat);
    bridge.position.set(0, 0.02, 0.42);
    head.add(bridge);
    // Clipboard held in right hand!
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.04), new THREE.MeshLambertMaterial({ color: 0xa47148 }));
    board.position.set(0.1, 0.0, 0.34);
    board.rotation.set(-0.35, -0.25, 0);
    panda.userData.rightArm.add(board);
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.05), whiteMat);
    paper.position.set(0.1, 0.0, 0.345);
    paper.rotation.set(-0.35, -0.25, 0);
    panda.userData.rightArm.add(paper);

    panda.position.set(0, 0, -0.15);
    grp.add(panda);
    this.vendors.push(panda);

    return {
      name: 'Möbel-Studio',
      owner: 'Herr Panda',
      icon: '🛋️',
      greeting: 'Willkommen im geordnetsten Möbel-Studio auf dem Gipfel! Alles in feinstem Pink-Weiß.',
      items: ['sofa', 'table', 'chair', 'lamp', 'shelf', 'picture', 'plant']
    };
  }

  // ==========================================
  // SHOP 5: WAFFEN-SHOP (Ziege mit Schürze & Hammer; sehr bunt & fancy, Amboss in der Mitte!)
  // ==========================================
  buildWeaponShop(grp) {
    this.makeStallBase(grp, {
      w: 5.0, d: 2.8, woodCol: 0x8e5ce6, counterCol: 0xffd166,
      awningCols: ['#ff5ea8', '#ffde59', '#4cc9f0', '#9d4edd', '#52e0a8']
    });
    this.addSign(grp, '⚔️ Bunte Schmiede', 'Fancy Waffen · Ziege Zora', 3.95, 1.05, { bg: '#fff4ff', border: '#c77dff', fg: '#5a189a' });

    // Big shiny Anvil right in the middle of the shop!
    const anvilMat = new THREE.MeshPhongMaterial({ color: 0x7a8ca8, emissive: 0x263147, emissiveIntensity: 0.3, shininess: 100, flatShading: true });
    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.36, 0.56), anvilMat);
    anvilBase.position.set(0, 0.18, 1.95);
    grp.add(anvilBase);
    const anvilWaist = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.38), anvilMat);
    anvilWaist.position.set(0, 0.52, 1.95);
    grp.add(anvilWaist);
    const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.26, 0.56), anvilMat);
    anvilTop.position.set(0, 0.82, 1.95);
    grp.add(anvilTop);
    const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 6), anvilMat);
    anvilHorn.rotation.z = -Math.PI / 2;
    anvilHorn.position.set(0.82, 0.82, 1.95);
    grp.add(anvilHorn);

    // Fancy colorful non-threatening magical weapons displayed on the counter!
    // Pastel Crystal Sword
    const swordBlade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.04), new THREE.MeshLambertMaterial({ color: 0x4cc9f0, emissive: 0x1a759f, emissiveIntensity: 0.5 }));
    swordBlade.position.set(-1.45, 1.62, 0.9);
    swordBlade.rotation.z = 0.25;
    grp.add(swordBlade);
    const swordGuard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.1), new THREE.MeshLambertMaterial({ color: 0xffd166 }));
    swordGuard.position.set(-1.35, 1.24, 0.9);
    swordGuard.rotation.z = 0.25;
    grp.add(swordGuard);

    // Rainbow Star Wand
    const wandStick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), new THREE.MeshLambertMaterial({ color: 0xff70a6 }));
    wandStick.position.set(1.45, 1.55, 0.9);
    wandStick.rotation.z = -0.22;
    grp.add(wandStick);
    const wandStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshLambertMaterial({ color: 0xffe066, emissive: 0xffb703, emissiveIntensity: 0.7 }));
    wandStar.position.set(1.56, 2.02, 0.9);
    grp.add(wandStar);

    // Colorful bunting flags hanging across the front
    const buntingCols = [0xff4d6d, 0xffd166, 0x4cc9f0, 0x9d4edd, 0x52e0a8];
    for (let f = 0; f < 7; f++) {
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 3), new THREE.MeshLambertMaterial({ color: buntingCols[f % buntingCols.length] }));
      flag.rotation.x = Math.PI;
      flag.position.set(-1.8 + f * 0.6, 2.95, 1.38);
      grp.add(flag);
    }

    // Goat blacksmith vendor wearing a colorful apron & holding a hammer!
    const goat = this.makeVendor({ bodyCol: 0xf6f0e6, outfitCol: 0xff70a6, iris: 0x7209b7 });
    const head = goat.userData.head;
    const hornMat = new THREE.MeshLambertMaterial({ color: 0xd4a373 });
    [-0.16, 0.16].forEach(hx => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.36, 6), hornMat);
      horn.position.set(hx, 0.42, -0.06);
      horn.rotation.set(-0.35, 0, hx > 0 ? -0.25 : 0.25);
      head.add(horn);
    });
    // Cute goat beard
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), new THREE.MeshLambertMaterial({ color: 0xf6f0e6 }));
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.34, 0.24);
    head.add(beard);
    // Colorful blacksmith apron panel in front
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.65, 0.08), new THREE.MeshLambertMaterial({ color: 0x4cc9f0 }));
    apron.position.set(0, 0.56, 0.33);
    goat.add(apron);
    // Hammer held in right hand!
    const hHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.56, 6), new THREE.MeshLambertMaterial({ color: 0x8d5a34 }));
    hHandle.position.set(0.08, -0.04, 0.35);
    hHandle.rotation.x = 0.5;
    goat.userData.rightArm.add(hHandle);
    const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.14), new THREE.MeshLambertMaterial({ color: 0xffd166 }));
    hHead.position.set(0.08, 0.2, 0.48);
    goat.userData.rightArm.add(hHead);

    goat.position.set(0, 0, -0.15);
    grp.add(goat);
    this.vendors.push(goat);

    return {
      name: 'Bunte Schmiede',
      owner: 'Ziege Zora',
      icon: '⚔️',
      greeting: 'Mäh! Glitzernde, bunte Zauber-Ausrüstung – frisch vom Sternen-Amboss!',
      items: ['weight', 'candle', 'lantern', 'gold', 'iron']
    };
  }

  // ==========================================
  // SHOP 6: TRÄNKE-SHOP (Schwarze Katze mit Hexenhut & Kleid; dunkler, Kessel, 4 Regale, Spinne im Netz!)
  // ==========================================
  buildPotionShop(grp) {
    this.makeStallBase(grp, {
      w: 5.2, d: 3.0, woodCol: 0x2d1e3e, counterCol: 0x3f2958,
      awningCols: ['#1f1230', '#5a189a', '#2b1644'], walls: true, dark: true
    });
    this.addSign(grp, '🧪 Hexen-Tränke', 'Tränke-Shop · Katze Nyx', 3.95, 1.15, { bg: '#1e1033', border: '#9d4edd', fg: '#e0aaff' });

    // Big bubbling Witch Cauldron!
    const ironMat = new THREE.MeshLambertMaterial({ color: 0x1e1e26, flatShading: true });
    const cauldron = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 12, 0, Math.PI * 2, 0.35, Math.PI * 0.72), ironMat);
    cauldron.position.set(-1.35, 0.65, 2.05);
    grp.add(cauldron);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.08, 8, 16), ironMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(-1.35, 1.12, 2.05);
    grp.add(rim);
    const brew = new THREE.Mesh(
      new THREE.CircleGeometry(0.6, 14),
      new THREE.MeshBasicMaterial({ color: 0x6bff8b })
    );
    brew.rotation.x = -Math.PI / 2;
    brew.position.set(-1.35, 1.08, 2.05);
    grp.add(brew);

    // Rising potion bubbles above the cauldron
    const bubMat = new THREE.MeshBasicMaterial({ color: 0x9bffb3, transparent: true, opacity: 0.85 });
    for (let b = 0; b < 5; b++) {
      const bub = new THREE.Mesh(new THREE.SphereGeometry(0.08 + (b % 2) * 0.04, 8, 8), bubMat);
      bub.position.set(-1.35 + (Math.random() - 0.5) * 0.6, 1.15 + b * 0.18, 2.05 + (Math.random() - 0.5) * 0.6);
      grp.add(bub);
      this.cauldronBubbles.push({ mesh: bub, baseY: 1.15, ph: b * 1.3 });
    }

    // FOUR shelves packed with glowing colorful potion ingredients!
    const shelfWood = new THREE.MeshLambertMaterial({ color: 0x3b254f });
    const bottleCols = [0xff4d94, 0x4cc9f0, 0x6bff8b, 0xffd166, 0xc77dff];
    [
      { x: -1.65, y: 1.45, z: -1.2 },
      { x: -1.65, y: 2.25, z: -1.2 },
      { x: 1.65, y: 1.45, z: -1.2 },
      { x: 1.65, y: 2.25, z: -1.2 }
    ].forEach((sh, sIdx) => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.42), shelfWood);
      plank.position.set(sh.x, sh.y, sh.z);
      grp.add(plank);
      for (let k = 0; k < 4; k++) {
        const bx = sh.x - 0.52 + k * 0.35;
        const bMat = new THREE.MeshLambertMaterial({
          color: bottleCols[(sIdx + k) % bottleCols.length],
          emissive: bottleCols[(sIdx + k) % bottleCols.length],
          emissiveIntensity: 0.55
        });
        const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.28, 8), bMat);
        bottle.position.set(bx, sh.y + 0.19, sh.z);
        grp.add(bottle);
      }
    });

    // Spider building a cobweb in the upper right corner!
    const web = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.55),
      new THREE.MeshBasicMaterial({ map: cobwebTex(), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    );
    web.position.set(1.85, 2.55, 1.15);
    web.scale.x = -1;
    grp.add(web);

    const spiderGrp = new THREE.Group();
    const spMat = new THREE.MeshLambertMaterial({ color: 0x161224 });
    const spBody = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), spMat);
    spiderGrp.add(spBody);
    const spHead = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), spMat);
    spHead.position.set(0, -0.05, 0.12);
    spiderGrp.add(spHead);
    // Cute little glowing eyes on the spider
    [-0.035, 0.035].forEach(ex => {
      const ey = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff85c0 }));
      ey.position.set(ex, -0.04, 0.2);
      spiderGrp.add(ey);
    });
    // 8 spider legs
    for (let l = 0; l < 4; l++) {
      [-1, 1].forEach(side => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 4), spMat);
        leg.position.set(side * 0.18, 0, -0.08 + l * 0.06);
        leg.rotation.z = side * 1.1;
        spiderGrp.add(leg);
      });
    }
    spiderGrp.position.set(1.75, 2.35, 1.2);
    grp.add(spiderGrp);
    this.spider = spiderGrp;

    // Magical purple-green shop light
    const potLight = new THREE.PointLight(0x9d4edd, 2.2, 18);
    potLight.position.set(0, 2.4, 0.8);
    grp.add(potLight);

    // Black Cat witch vendor with pointed witch hat & matching witch dress!
    const cat = this.makeVendor({ bodyCol: 0x181524, outfitCol: 0x3c1361, iris: 0xffd166 });
    const head = cat.userData.head;
    const catBlack = new THREE.MeshLambertMaterial({ color: 0x181524 });
    // Pointed cat ears + curving cat tail
    [-0.22, 0.22].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 5), catBlack);
      ear.position.set(ex, 0.36, 0.02);
      ear.rotation.z = ex > 0 ? -0.25 : 0.25;
      head.add(ear);
    });
    const cTail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.72, 6), catBlack);
    cTail.position.set(0.18, 0.42, -0.38);
    cTail.rotation.set(-0.6, 0, -0.35);
    cat.add(cTail);
    // Pointed Witch Hat with purple band!
    const hatDark = new THREE.MeshLambertMaterial({ color: 0x1c112b });
    const hatBand = new THREE.MeshLambertMaterial({ color: 0x9d4edd });
    const wBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.06, 16), hatDark);
    wBrim.position.y = 0.32;
    head.add(wBrim);
    const wBand = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.14, 14), hatBand);
    wBand.position.y = 0.42;
    head.add(wBand);
    const wCone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 12), hatDark);
    wCone.position.set(0, 0.76, -0.04);
    wCone.rotation.x = -0.15;
    head.add(wCone);
    // Flared witch dress skirt
    const wDress = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.65, 14), new THREE.MeshLambertMaterial({ color: 0x3c1361 }));
    wDress.position.y = 0.34;
    cat.add(wDress);

    cat.position.set(0, 0, -0.15);
    grp.add(cat);
    this.vendors.push(cat);

    return {
      name: 'Hexen-Tränke',
      owner: 'Katze Nyx',
      icon: '🧪',
      greeting: 'Miau… ein Schluck aus meinem Hexenkessel heilt jede Schwester im Nu!',
      items: ['magic_potion', 'lantern', 'candle', 'weight', 'berries']
    };
  }

  // ---------- Interactive Shop Modal (F key) ----------
  getInteraction() {
    const pp = this.game.playerGroup.position;
    let best = null;
    let bd = RANGE;
    this.shops.forEach(s => {
      const d = Math.hypot(pp.x - s.front.x, pp.z - s.front.z);
      if (d < bd) { bd = d; best = s; }
    });
    return best ? { dist: bd, label: `${best.icon} ${best.name} (${best.owner})`, action: () => this.openShop(best) } : null;
  }

  buildShopUI() {
    const modal = document.createElement('div');
    modal.id = 'sakura-shop-modal';
    modal.className = 'album-modal shop-modal';
    const card = document.createElement('div');
    card.className = 'album-card';
    modal.appendChild(card);
    modal.addEventListener('click', (e) => { if (e.target === modal) this.closeShop(); });
    document.body.appendChild(modal);
    this.modal = modal;
    this.card = card;
  }

  openShop(shop) {
    this.openShopDef = shop;
    this.modal.classList.add('open');
    this.renderShop();
  }

  closeShop() {
    this.openShopDef = null;
    this.modal.classList.remove('open');
  }

  buy(id) {
    const g = this.game;
    const it = ITEMS[id];
    if (!it) return;
    if (!g.inventory.spendCoins(it.price)) {
      g.showToast(`🪙 Dir fehlen ${it.price - g.inventory.coins} Sterntaler!`, 3000);
      return;
    }
    g.inventory.add(id, 1, true);
    sfx.collect();
    g.showToast(`${it.icon} ${it.name} gekauft (−${it.price} 🪙)`, 2200);
    this.renderShop();
  }

  renderShop() {
    const shop = this.openShopDef;
    if (!shop) return;
    const inv = this.game.inventory;
    this.card.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'album-head';
    head.innerHTML = `<h2>${shop.icon} ${shop.name} <span class="shop-coins">🪙 ${inv.coins}</span></h2>`;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'album-close clickable';
    close.textContent = '✕';
    close.addEventListener('click', () => this.closeShop());
    head.appendChild(close);
    this.card.appendChild(head);

    const greet = document.createElement('p');
    greet.className = 'shop-greet';
    greet.textContent = `${shop.owner}: „${shop.greeting}“`;
    this.card.appendChild(greet);

    const list = document.createElement('div');
    list.className = 'shop-list';
    shop.items.forEach(id => {
      const it = ITEMS[id];
      if (!it) return;
      const row = document.createElement('div');
      row.className = 'shop-row';
      const have = inv.count(id);
      row.innerHTML =
        `<div class="shop-item-info"><span class="shop-item-icon">${it.icon}</span><div>` +
        `<div class="shop-item-name">${it.name}${have ? ` <span class="shop-have">(${have})</span>` : ''}</div>` +
        `<div class="shop-item-sub">${it.desc || (it.heal ? `Heilt +${it.heal} HP` : 'Material / Deko')}</div>` +
        `</div></div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-buy clickable';
      btn.disabled = inv.coins < it.price;
      btn.textContent = `${it.price} 🪙`;
      btn.addEventListener('click', () => this.buy(id));
      row.appendChild(btn);
      list.appendChild(row);
    });
    this.card.appendChild(list);
  }

  update(delta) {
    const g = this.game;
    const pp = g.playerGroup.position;
    if (Math.hypot(pp.x - this.cx, pp.z - this.cz) > 70) return;
    const t = g.clock.elapsedTime;

    // Gentle idle bob, blinking & hand movement on all 6 animal vendors
    this.vendors.forEach(v => {
      const ph = v.userData.phase;
      v.position.y = Math.abs(Math.sin(t * 2.2 + ph)) * 0.05;
      v.userData.head.rotation.z = Math.sin(t * 1.4 + ph) * 0.06;
      v.userData.rightArm.rotation.x = Math.sin(t * 2.6 + ph) * 0.14;
      if (v.userData.face) blinkFace(v.userData.face, t + ph);
    });

    // Animated spider spinning its web in the potion shop corner!
    if (this.spider) {
      this.spider.position.y = 2.22 + Math.sin(t * 1.8) * 0.24;
      this.spider.position.x = 1.75 + Math.cos(t * 1.2) * 0.12;
      this.spider.rotation.z = Math.sin(t * 2.5) * 0.2;
    }

    // Rising potion bubbles above the witch cauldron
    this.cauldronBubbles.forEach(b => {
      const u = (t * 0.65 + b.ph) % 1;
      b.mesh.position.y = b.baseY + u * 0.85;
      b.mesh.scale.setScalar(1 - u * 0.55);
    });

    // Animated central Sakura fountain (water arcs, ripples, floating petals & spinning crystal lotus)
    if (this.fountainCrown) {
      this.fountainCrown.rotation.y = t * 0.45;
    }
    this.fountainDrops.forEach(d => {
      const u = (t * d.speed + d.ph) % 1;
      const rad = d.r0 + (d.r1 - d.r0) * u;
      const y = d.y0 + (d.y1 - d.y0) * u + Math.sin(u * Math.PI) * d.arc;
      d.mesh.position.set(Math.sin(d.a) * rad, y, Math.cos(d.a) * rad);
      d.mesh.scale.setScalar(0.65 + Math.sin(u * Math.PI) * 0.55);
    });
    this.fountainRipples.forEach(r => {
      const u = (t * 0.45 + r.ph) % 1;
      r.mesh.scale.setScalar(1 + u * 4.2);
      r.mesh.material.opacity = (1 - u) * 0.55;
    });
    this.fountainPetals.forEach(p => {
      const a = p.a + t * p.speed;
      p.mesh.position.x = Math.sin(a) * p.rad;
      p.mesh.position.z = Math.cos(a) * p.rad;
      p.mesh.rotation.z = a * 1.4;
    });

    if (this.openShopDef) {
      if (Math.hypot(pp.x - this.openShopDef.front.x, pp.z - this.openShopDef.front.z) > RANGE + 2) {
        this.closeShop();
      }
    }
  }
}
