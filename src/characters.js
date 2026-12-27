// ==========================================
// CHIBI SISTERS: procedural anime characters with big eyes, per-sister hairstyles,
// outfits matching the intro artwork, and walk / jump / swim / idle animation
// ==========================================
import * as THREE from 'three';

// Looks taken from the intro artwork
export const SISTER_STYLES = [
  { // Luna: lavender long hair, blue-white moon dress
    hair: 0xc6b6ff, hairShade: 0x9f8cf2, dress: 0xb4c8ff, bodice: 0xe8eeff, trim: 0x3d4fa8,
    boots: 0xf4f1ff, skin: 0xffe4d2, iris: 0x7b6cf6, emblem: 'moon', hairStyle: 'long'
  },
  { // Stella: golden hair, white & gold star dress
    hair: 0xffd35c, hairShade: 0xf2b53a, dress: 0xfff6ea, bodice: 0xffffff, trim: 0xf2b400,
    boots: 0xfffaf0, skin: 0xffe4d2, iris: 0x5f86ff, emblem: 'star', hairStyle: 'bun'
  },
  { // Sol: orange twin tails, sunny outfit, sun-kissed skin
    hair: 0xff9a1f, hairShade: 0xff6f00, dress: 0xffa51f, bodice: 0xffc24d, trim: 0xffe08a,
    boots: 0xd98b1a, skin: 0xf0c098, iris: 0xff6b35, emblem: 'sun', hairStyle: 'twintails'
  },
  { // Planeta: violet flowing hair, galaxy dress
    hair: 0x8e44d8, hairShade: 0x6a2bb0, dress: 0x5b2a9e, bodice: 0x7a3cc4, trim: 0xc77dff,
    boots: 0x4a2382, skin: 0xffe0d0, iris: 0xb07cff, emblem: 'planet', hairStyle: 'flowing'
  }
];

// Unlockable outfits per sister (index 0 = the standard style above); only the listed colors change
export const SKIN_VARIANTS = [
  [
    null,
    { name: 'Mondgala', dress: 0x6f7fe8, bodice: 0xffe9a8, trim: 0xffd166 },
    { name: 'Mitternachtsmond', dress: 0x1b1f5c, bodice: 0x3a3f9c, trim: 0xa5b4ff, hair: 0x8f7bff, hairShade: 0x6a58d6 }
  ],
  [
    null,
    { name: 'Zuckerstern', dress: 0xffc1e3, bodice: 0xfff0f8, trim: 0xff7eb6 },
    { name: 'Sternennacht', dress: 0x24305e, bodice: 0x2f3f7d, trim: 0xffd35c, boots: 0xe9dfc4 }
  ],
  [
    null,
    { name: 'Abendrot', dress: 0xff5f6d, bodice: 0xff9b73, trim: 0xffe08a },
    { name: 'Glutkönigin', dress: 0x7a1f2b, bodice: 0xb0324a, trim: 0xffb84d, hair: 0xff5a1f, hairShade: 0xd63f00, boots: 0x4a1017 }
  ],
  [
    null,
    { name: 'Ringnebel', dress: 0x2cb8c9, bodice: 0x5fdbe6, trim: 0xd7fbff },
    { name: 'Dunkle Materie', dress: 0x111133, bodice: 0x2b1b66, trim: 0xff8ad8, hair: 0x5b2bb0, hairShade: 0x3f1c85, boots: 0x1a1240 }
  ]
];

// ---------- Patterned skirt textures (white base multiplied by M.dress.color + crisp sister motifs!) ----------
const skirtTexCache = new Map();
function getSkirtPatternTex(idx) {
  if (skirtTexCache.has(idx)) return skirtTexCache.get(idx);
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // Pure white base so M.dress.color tints the fabric naturally
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical pleated shading stripes
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(60,40,100,0.06)';
    ctx.fillRect(i * (W / 16), 0, W / 16, H);
  }

  // Ornate bottom lace & motif border (Lathe UV v=0 is bottom hem, v=1 is waist; Canvas y=H is v=0!)
  const hemY = H - 38;
  ctx.strokeStyle = idx === 0 ? '#5c6bc0' : idx === 1 ? '#f2b400' : idx === 2 ? '#ffe08a' : '#e0aaff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 32) {
    ctx.arc(x + 16, H - 14, 16, Math.PI, 0);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, hemY - 12);
  ctx.lineTo(W, hemY - 12);
  ctx.stroke();

  const drawStar = (cx, cy, r, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = k % 2 === 0 ? r : r * 0.45;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  };

  if (idx === 0) {
    // Luna: crescent moons + twinkling starlight dots
    for (let i = 0; i < 8; i++) {
      const cx = i * 64 + 32;
      const cy = H - 78 - (i % 2) * 34;
      ctx.fillStyle = '#4c5bd4';
      ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(cx + 5, cy - 3, 11, 0, Math.PI * 2); ctx.fill();
      drawStar(cx + 18, cy - 16, 6, '#ffe066');
    }
  } else if (idx === 1) {
    // Stella: golden 5-pointed stars & delicate starlight sparkles
    for (let i = 0; i < 10; i++) {
      const cx = i * 51 + 25;
      const cy = H - 72 - (i % 2) * 44;
      drawStar(cx, cy, 13, '#f2b400');
      drawStar(cx + 22, cy - 28, 7, '#5f86ff');
    }
  } else if (idx === 2) {
    // Sol: golden sunbursts & flame filigree
    for (let i = 0; i < 8; i++) {
      const cx = i * 64 + 32;
      const cy = H - 76 - (i % 2) * 36;
      ctx.fillStyle = '#ffea75';
      ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff6b00';
      ctx.lineWidth = 2.5;
      for (let r = 0; r < 8; r++) {
        const a = (r / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12);
        ctx.lineTo(cx + Math.cos(a) * 19, cy + Math.sin(a) * 19);
        ctx.stroke();
      }
    }
  } else {
    // Planeta: mini ringed planets & shimmering galaxy constellations
    for (let i = 0; i < 8; i++) {
      const cx = i * 64 + 32;
      const cy = H - 76 - (i % 2) * 38;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e0aaff';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy, 19, 6, -0.3, 0, Math.PI * 2); ctx.stroke();
      drawStar(cx + 22, cy - 22, 6, '#ffffff');
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  skirtTexCache.set(idx, tex);
  return tex;
}

// ---------- Painted anime eye (one textured plane instead of 7 meshes) ----------
const eyeTexCache = new Map();
export function getEyeTexture(iris, brows = false, side = 1) {
  const key = `${iris}-${brows}-${side}`;
  if (eyeTexCache.has(key)) return eyeTexCache.get(key);
  const W = 128;
  const H = 176;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const c = new THREE.Color(iris);
  const css = (col, k = 1) => `rgb(${Math.min(255, col.r * 255 * k)}, ${Math.min(255, col.g * 255 * k)}, ${Math.min(255, col.b * 255 * k)})`;
  const cy = H * 0.56;
  // Sclera
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(W / 2, cy, W * 0.42, H * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  // Iris: dark top -> bright bottom
  const g = ctx.createLinearGradient(0, cy - H * 0.3, 0, cy + H * 0.3);
  g.addColorStop(0, css(c, 0.35));
  g.addColorStop(0.55, css(c, 1));
  g.addColorStop(1, css(c, 1.45));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(W / 2, cy + H * 0.02, W * 0.33, H * 0.31, 0, 0, Math.PI * 2);
  ctx.fill();
  // Pupil
  ctx.fillStyle = '#1b1433';
  ctx.beginPath();
  ctx.ellipse(W / 2, cy, W * 0.15, H * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  // Highlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(W / 2 - side * W * 0.14, cy - H * 0.12, W * 0.12, H * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(W / 2 + side * W * 0.13, cy + H * 0.14, W * 0.06, H * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  // Upper lash line with a little flick
  ctx.strokeStyle = '#2a1d3d';
  ctx.lineWidth = W * 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(W / 2, cy, W * 0.42, H * 0.36, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.beginPath();
  const fx = W / 2 + side * W * 0.4;
  ctx.moveTo(fx, cy - H * 0.14);
  ctx.lineTo(fx + side * W * 0.06, cy - H * 0.22);
  ctx.stroke();
  if (brows) {
    ctx.lineWidth = W * 0.08;
    ctx.beginPath();
    ctx.moveTo(W / 2 - side * W * 0.34, H * 0.1);
    ctx.lineTo(W / 2 + side * W * 0.3, H * 0.2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  eyeTexCache.set(key, tex);
  return tex;
}

function createEyePlane(size, iris, brows, side) {
  const mat = new THREE.MeshBasicMaterial({ map: getEyeTexture(iris, brows, side), alphaTest: 0.5 });
  mat.userData.noNightGlow = true;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(size * 2.0, size * 2.75), mat);
  plane.position.y = size * 0.25;
  return plane;
}

const HEAD_Y = 1.78;
const HEAD_R = 0.44;

export class ChibiRig {
  constructor() {
    this.group = new THREE.Group();
    this.time = 0;
    this.walkPhase = 0;
    this.blinkTimer = 2 + Math.random() * 2;
    this.blinkT = 0;
    this.hairSway = 0;
    this.sisterIdx = 0;

    const lambert = (c) => new THREE.MeshLambertMaterial({ color: c });
    this.mats = {
      skin: lambert(0xffe4d2),
      hair: lambert(0xc6b6ff),
      hairShade: lambert(0x9f8cf2),
      dress: lambert(0xb4c8ff),
      bodice: lambert(0xe8eeff),
      trim: new THREE.MeshLambertMaterial({ color: 0x3d4fa8, emissive: 0x000000 }),
      boots: lambert(0xf4f1ff),
      emblem: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 0.6) }),
      white: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      iris: new THREE.MeshBasicMaterial({ color: 0x7b6cf6 }),
      irisDark: new THREE.MeshBasicMaterial({ color: 0x3a2f8f }),
      pupil: new THREE.MeshBasicMaterial({ color: 0x1b1433 }),
      shine: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.3, 1.3) }),
      lash: new THREE.MeshBasicMaterial({ color: 0x2a1d3d }),
      blush: new THREE.MeshBasicMaterial({ color: 0xff8fb1, transparent: true, opacity: 0.55, depthWrite: false }),
      mouth: new THREE.MeshBasicMaterial({ color: 0xd9546f })
    };

    // Characters keep their own lighting at night (no extra night glow)
    Object.values(this.mats).forEach(m => { m.userData.noNightGlow = true; });

    this.buildBody();
    this.buildHead();
    this.downAmt = 0;
    this.setStyle(0);
  }

  mesh(geo, mat, parent, x = 0, y = 0, z = 0, shadow = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    parent.add(m);
    return m;
  }

  buildBody() {
    const M = this.mats;
    // Hips pivot (bobs while walking)
    this.hips = new THREE.Group();
    this.group.add(this.hips);

    // Legs pivot at the hip joints, boots below
    this.legs = [-1, 1].map(side => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.12, 0.66, 0);
      this.hips.add(pivot);
      this.mesh(new THREE.CapsuleGeometry(0.075, 0.34, 4, 8), M.skin, pivot, 0, -0.26, 0);
      this.mesh(new THREE.CapsuleGeometry(0.095, 0.2, 4, 8), M.boots, pivot, 0, -0.46, 0.0);
      const foot = this.mesh(new THREE.SphereGeometry(0.1, 10, 8), M.boots, pivot, 0, -0.6, 0.06);
      foot.scale.set(1, 0.7, 1.5);
      return pivot;
    });

    // Bell skirt pivoted at waist so the whole skirt, hem, ruffle & back bow animate smoothly!
    this.skirtGroup = new THREE.Group();
    this.skirtGroup.position.set(0, 0.98, 0);
    this.hips.add(this.skirtGroup);
    // Bottom -> top so the lathe faces point outwards
    const skirtProfile = [
      new THREE.Vector2(0.5, -0.02), new THREE.Vector2(0.56, 0.0), new THREE.Vector2(0.52, 0.06),
      new THREE.Vector2(0.4, 0.25), new THREE.Vector2(0.28, 0.4), new THREE.Vector2(0.22, 0.46)
    ];
    this.skirtMesh = this.mesh(new THREE.LatheGeometry(skirtProfile, 20), M.dress, this.skirtGroup, 0, -0.46, 0);
    this.skirt = this.skirtGroup;
    const hem = this.mesh(new THREE.TorusGeometry(0.535, 0.025, 6, 24), M.trim, this.skirtGroup, 0, -0.45, 0);
    hem.rotation.x = Math.PI / 2;
    // Cute layered petticoat frill peeking underneath the skirt hem
    const frill = this.mesh(new THREE.TorusGeometry(0.49, 0.036, 6, 20), M.bodice, this.skirtGroup, 0, -0.48, 0);
    frill.rotation.x = Math.PI / 2;
    // Decorative waist bow at the back with fluttering ribbon tails
    const bowCenter = this.mesh(new THREE.SphereGeometry(0.065, 8, 8), M.trim, this.skirtGroup, 0, -0.02, -0.24);
    bowCenter.scale.set(1.1, 0.85, 0.7);
    [-1, 1].forEach(side => {
      const loop = this.mesh(new THREE.SphereGeometry(0.11, 8, 8), M.trim, this.skirtGroup, side * 0.12, -0.01, -0.26);
      loop.scale.set(1.3, 0.72, 0.42);
      loop.rotation.z = side * -0.22;
    });
    this.ribbonTails = [-1, 1].map(side => {
      const tailPivot = new THREE.Group();
      tailPivot.position.set(side * 0.06, -0.05, -0.26);
      this.skirtGroup.add(tailPivot);
      const ribbon = this.mesh(new THREE.BoxGeometry(0.065, 0.34, 0.02), M.trim, tailPivot, side * 0.02, -0.17, 0);
      ribbon.rotation.z = side * 0.18;
      return tailPivot;
    });
    this.skirtSwayX = 0;
    this.skirtSwayZ = 0;
    this.skirtFlare = 1;

    // Torso: bodice, belt, emblem, puff sleeves
    this.torso = new THREE.Group();
    this.torso.position.y = 0.98;
    this.hips.add(this.torso);
    this.mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.4, 14), M.bodice, this.torso, 0, 0.18, 0);
    const belt = this.mesh(new THREE.TorusGeometry(0.225, 0.04, 6, 20), M.trim, this.torso, 0, 0.02, 0);
    belt.rotation.x = Math.PI / 2;
    this.emblemGroup = new THREE.Group();
    this.emblemGroup.position.set(0, 0.24, 0.2);
    this.torso.add(this.emblemGroup);
    // Optional royal cape pivot at upper back (used by Sol!)
    this.capeGroup = new THREE.Group();
    this.capeGroup.position.set(0, 0.36, -0.18);
    this.torso.add(this.capeGroup);
    // Dedicated sister-specific orbiting aura & halo group!
    this.auraGroup = new THREE.Group();
    this.hips.add(this.auraGroup);
    this.auraItems = [];
    this.mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 8), M.skin, this.torso, 0, 0.42, 0);

    this.arms = [-1, 1].map(side => {
      this.mesh(new THREE.SphereGeometry(0.11, 10, 8), M.bodice, this.torso, side * 0.24, 0.33, 0);
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.26, 0.33, 0);
      this.torso.add(pivot);
      this.mesh(new THREE.CapsuleGeometry(0.06, 0.3, 4, 8), M.skin, pivot, side * 0.03, -0.2, 0);
      this.mesh(new THREE.SphereGeometry(0.075, 8, 8), M.skin, pivot, side * 0.04, -0.4, 0);
      const cuff = this.mesh(new THREE.TorusGeometry(0.065, 0.02, 6, 12), M.trim, pivot, side * 0.035, -0.32, 0);
      cuff.rotation.x = Math.PI / 2;
      pivot.userData.side = side;
      return pivot;
    });
  }

  buildHead() {
    const M = this.mats;
    this.head = new THREE.Group();
    this.head.position.y = HEAD_Y - 0.98;
    this.torso.add(this.head);

    const skull = this.mesh(new THREE.SphereGeometry(HEAD_R, 24, 18), M.skin, this.head);
    skull.scale.set(1, 0.95, 0.94);

    // Big anime eyes: one painted plane each (iris color swaps with the sister)
    this.eyes = [-1, 1].map(side => {
      const eye = new THREE.Group();
      eye.position.set(side * 0.155, -0.04, HEAD_R * 0.9);
      eye.rotation.y = side * 0.34;
      this.head.add(eye);
      eye.userData.plane = createEyePlane(0.095, 0x7b6cf6, false, side);
      eye.userData.side = side;
      eye.add(eye.userData.plane);
      return eye;
    });

    [-1, 1].forEach(side => {
      const blush = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), M.blush);
      blush.position.set(side * 0.26, -0.15, HEAD_R * 0.78);
      blush.rotation.y = side * 0.62;
      blush.scale.set(1.3, 0.7, 1);
      this.head.add(blush);
    });
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 4, 12, Math.PI), M.mouth);
    mouth.position.set(0, -0.2, HEAD_R * 0.88);
    mouth.rotation.z = Math.PI;
    this.head.add(mouth);

    // Hair: cap, back, bangs + per-sister style group
    const cap = this.mesh(new THREE.SphereGeometry(HEAD_R + 0.035, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), M.hair, this.head, 0, 0.02, -0.01);
    cap.scale.set(1.02, 1, 1);
    const back = this.mesh(new THREE.SphereGeometry(HEAD_R + 0.04, 20, 16, Math.PI, Math.PI, 0, Math.PI * 0.8), M.hair, this.head, 0, 0.0, -0.02);
    back.scale.set(1.04, 1.02, 1.06);
    // Layered anime bangs (8 fine strands) + cute bouncing ahoge strand on top
    for (let i = 0; i < 8; i++) {
      const t = (i / 7) * 2 - 1;
      const bang = this.mesh(
        new THREE.ConeGeometry(0.085, 0.26 - Math.abs(t) * 0.04, 6),
        i % 3 === 0 ? M.hairShade : M.hair,
        this.head,
        t * 0.31,
        0.19 - Math.abs(t) * 0.06,
        0.35 - Math.abs(t) * 0.11
      );
      bang.scale.set(1.05, 1.0, 0.55);
      bang.rotation.set(Math.PI + 0.32, t * 0.45, t * 0.28);
    }
    this.ahoge = new THREE.Group();
    this.ahoge.position.set(0.03, HEAD_R + 0.02, 0.04);
    this.head.add(this.ahoge);
    const ahogeStrand = this.mesh(new THREE.ConeGeometry(0.045, 0.22, 6), M.hair, this.ahoge, 0.03, 0.09, 0);
    ahogeStrand.rotation.z = -0.38;
    ahogeStrand.rotation.x = 0.15;

    this.hairStyleGroup = new THREE.Group();
    this.head.add(this.hairStyleGroup);

    // Existing accessory slot (moon, star & bow, sun, planet rings) sits on the head
    this.accessorySlot = new THREE.Group();
    this.accessorySlot.position.set(0, 0.62, 0);
    this.accessorySlot.scale.setScalar(0.75);
    this.head.add(this.accessorySlot);
  }

  clearGroup(g) {
    while (g.children.length) {
      const c = g.children.pop();
      c.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }
  }

  buildHairStyle(style) {
    const M = this.mats;
    const g = this.hairStyleGroup;
    this.clearGroup(g);
    this.hairBack = new THREE.Group();
    this.hairBack.position.set(0, -0.05, -0.2);
    g.add(this.hairBack);
    this.sideLocks = [];

    const lock = (parent, x, y, z, r, len, rx = 0, rz = 0, mat = M.hair) => {
      const m = this.mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat, parent, x, y, z);
      m.rotation.set(rx, 0, rz);
      return m;
    };

    // Animated layered face-framing side strands (2 per side for every sister!)
    [-1, 1].forEach(side => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.36, 0.04, 0.12);
      g.add(pivot);
      lock(pivot, 0, -0.28, 0, 0.072, 0.44, 0.08, side * 0.06, M.hair);
      lock(pivot, side * 0.04, -0.22, -0.05, 0.055, 0.36, 0.1, side * 0.14, M.hairShade);
      // Tapered tip
      const tip = this.mesh(new THREE.ConeGeometry(0.055, 0.18, 6), M.hair, pivot, side * 0.01, -0.56, 0.02);
      tip.rotation.x = Math.PI;
      this.sideLocks.push({ pivot, side });
    });

    if (style === 'bun') {
      // Stella: neat tucked nape hair + cute high Hair Bun (Dutt) + Big Golden Star + 2 Japanese Kanzashi Hairsticks in her eye color (#5f86ff)!
      const nape = this.mesh(new THREE.SphereGeometry(0.32, 12, 10), M.hairShade, this.hairBack, 0, -0.06, 0.06);
      nape.scale.set(1.15, 0.9, 0.72);
      const bunGrp = new THREE.Group();
      bunGrp.position.set(0, 0.46, -0.14);
      g.add(bunGrp);
      const bun = this.mesh(new THREE.SphereGeometry(0.24, 14, 12), M.hair, bunGrp, 0, 0, 0);
      bun.scale.set(1.08, 0.96, 1.0);
      const bunRing = this.mesh(new THREE.TorusGeometry(0.21, 0.036, 8, 20), M.trim, bunGrp, 0, -0.08, 0);
      bunRing.rotation.x = Math.PI / 2;

      // Big glowing Golden Star nestled prominently on Stella's bun!
      const bigStar = this.mesh(new THREE.OctahedronGeometry(0.17, 0), M.emblem, bunGrp, 0.16, 0.04, 0.14);
      bigStar.scale.set(1.15, 1.15, 0.42);
      bigStar.rotation.z = 0.25;
      const bigStar2 = this.mesh(new THREE.OctahedronGeometry(0.13, 0), M.emblem, bunGrp, 0.16, 0.04, 0.14);
      bigStar2.scale.set(1.15, 1.15, 0.42);
      bigStar2.rotation.z = 0.25 + Math.PI / 4;

      // Two crossed Japanese Hairsticks (Kanzashi Stäbchen) in Stella's sapphire eye color (#5f86ff) with glowing pearl tips!
      const stickMat = new THREE.MeshLambertMaterial({ color: 0x5f86ff, emissive: 0x2644b8, emissiveIntensity: 0.45 });
      stickMat.userData.noNightGlow = true;
      const pearlMat = new THREE.MeshBasicMaterial({ color: 0xd8ecff });
      pearlMat.userData.noNightGlow = true;
      [-1, 1].forEach(side => {
        const stick = new THREE.Group();
        stick.position.set(0, 0.02, -0.02);
        stick.rotation.z = side * 0.62;
        stick.rotation.x = 0.12;
        const shaft = this.mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.82, 8), stickMat, stick, 0, 0, 0, false);
        shaft.position.y = 0.04;
        this.mesh(new THREE.SphereGeometry(0.046, 10, 8), pearlMat, stick, 0, 0.46, 0, false);
        this.mesh(new THREE.SphereGeometry(0.03, 8, 6), M.emblem, stick, 0, 0.39, 0, false);
        bunGrp.add(stick);
      });
    } else if (style === 'long' || style === 'wavy' || style === 'flowing') {
      const length = style === 'flowing' ? 0.98 : 0.84;
      // 7 layered overlapping back hair strands for rich anime volume
      for (let i = -3; i <= 3; i++) {
        const edge = Math.abs(i) / 3;
        const strandLen = length * (1.0 - edge * 0.18);
        const strandMat = Math.abs(i) % 2 === 1 ? M.hairShade : M.hair;
        const st = lock(
          this.hairBack,
          i * 0.115,
          -0.48 - (1 - edge) * 0.08,
          -0.08 + edge * 0.07,
          0.11 - edge * 0.015,
          strandLen,
          0.12 + edge * 0.04,
          i * -0.055,
          strandMat
        );
        st.scale.set(1.05, 1, 0.65);
        // Tapered pointed anime hair tips
        const tip = this.mesh(new THREE.ConeGeometry(0.085, 0.22, 6), strandMat, this.hairBack, i * 0.12, -0.52 - strandLen * 0.56, -0.06 + edge * 0.07);
        tip.rotation.x = Math.PI + 0.12;
      }

      if (style === 'long') {
        // Luna hair accessories: crescent moon hair clip + pearl hair chain + tiny side bow
        const clip = this.mesh(new THREE.TorusGeometry(0.075, 0.02, 6, 14, Math.PI * 1.35), M.emblem, g, -0.34, 0.18, 0.24);
        clip.rotation.set(0.2, -0.6, 0.8);
        for (let p = 0; p < 5; p++) {
          const ang = -0.7 + p * 0.35;
          this.mesh(new THREE.SphereGeometry(0.032, 8, 8), M.bodice, g, Math.sin(ang) * 0.44, 0.28 + Math.cos(ang) * 0.08, Math.cos(ang) * 0.22);
        }
        const bow = this.mesh(new THREE.SphereGeometry(0.055, 8, 8), M.trim, g, 0.35, 0.16, 0.22);
        bow.scale.set(1.4, 0.7, 0.5);
      }

      if (style === 'wavy') {
        // Extra bouncy curl tips for Stella
        for (let i = 0; i < 6; i++) {
          const wave = this.mesh(new THREE.SphereGeometry(0.12, 10, 8), i % 2 ? M.hair : M.hairShade, this.hairBack, (i - 2.5) * 0.13, -0.98 - Math.abs(i - 2.5) * 0.04, -0.06);
          wave.scale.set(1, 0.85, 0.72);
        }
        // Stella hair accessories: golden star hairpins + starry headband
        const band = this.mesh(new THREE.TorusGeometry(HEAD_R + 0.04, 0.022, 6, 22, Math.PI), M.trim, g, 0, 0.06, 0.04);
        band.rotation.x = -0.32;
        [-1, 1].forEach(side => {
          const star = this.mesh(new THREE.OctahedronGeometry(0.065, 0), M.emblem, g, side * 0.33, 0.2, 0.25);
          star.scale.set(1, 1, 0.45);
          star.rotation.y = side * 0.55;
        });
        const miniStar = this.mesh(new THREE.OctahedronGeometry(0.05, 0), M.emblem, g, 0.24, 0.27, 0.29);
        miniStar.scale.set(1, 1, 0.45);
      }

      if (style === 'flowing') {
        // Extra swirling galaxy strands for Planeta
        const swirl = lock(this.hairBack, 0.46, -0.76, -0.05, 0.13, 0.72, 0.2, -0.48, M.hairShade);
        swirl.scale.set(1, 1, 0.75);
        const swirlL = lock(this.hairBack, -0.42, -0.7, -0.05, 0.11, 0.62, 0.18, 0.42, M.hair);
        swirlL.scale.set(1, 1, 0.75);
        // Planeta hair accessories: mini ringed planet hair clip + glowing galaxy beads in the hair
        const pGroup = new THREE.Group();
        pGroup.position.set(0.35, 0.19, 0.22);
        pGroup.rotation.y = 0.6;
        g.add(pGroup);
        this.mesh(new THREE.SphereGeometry(0.052, 10, 8), M.emblem, pGroup, 0, 0, 0);
        const pRing = this.mesh(new THREE.TorusGeometry(0.09, 0.014, 6, 18), M.trim, pGroup, 0, 0, 0);
        pRing.rotation.x = 1.25;
        [[-0.22, -0.45], [0.18, -0.62], [-0.08, -0.78], [0.28, -0.35]].forEach(([bx, by]) => {
          this.mesh(new THREE.OctahedronGeometry(0.042, 0), M.emblem, this.hairBack, bx, by, -0.14);
        });
      }
    } else if (style === 'twintails') {
      // Sol: golden sun headband + glowing sun hair ties with ribbons + fuller layered twin tails
      const band = this.mesh(new THREE.TorusGeometry(HEAD_R + 0.042, 0.024, 6, 22, Math.PI), M.emblem, g, 0, 0.08, 0.04);
      band.rotation.x = -0.28;
      [-1, 1].forEach(side => {
        // Sun-beaded hair tie + little ribbon bows
        this.mesh(new THREE.SphereGeometry(0.085, 8, 8), M.trim, g, side * 0.4, 0.12, -0.08);
        const sunGem = this.mesh(new THREE.OctahedronGeometry(0.06, 0), M.emblem, g, side * 0.43, 0.16, 0.0);
        sunGem.scale.set(1, 1, 0.5);
        const tail = new THREE.Group();
        tail.position.set(side * 0.45, 0.1, -0.1);
        tail.rotation.z = side * 0.55;
        this.hairBack.add(tail);
        const t1 = lock(tail, 0, -0.35, 0, 0.13, 0.52, 0, 0, M.hair);
        t1.scale.set(1, 1, 0.8);
        lock(tail, side * 0.07, -0.42, -0.05, 0.085, 0.46, 0.08, side * -0.16, M.hairShade);
        lock(tail, side * 0.04, -0.78, 0, 0.09, 0.36, 0, side * -0.3, M.hairShade);
        const tip = this.mesh(new THREE.ConeGeometry(0.075, 0.22, 6), M.hair, tail, side * 0.1, -1.04, 0);
        tip.rotation.set(Math.PI, 0, side * 0.3);
        tail.position.sub(this.hairBack.position);
      });
      // Layered fiery crown strands
      for (let i = 0; i < 7; i++) {
        const off = i - 3;
        const spike = this.mesh(new THREE.ConeGeometry(0.065, 0.24, 6), i % 2 ? M.hairShade : M.hair, g, off * 0.095, 0.44 - Math.abs(off) * 0.025, -0.02);
        spike.rotation.z = off * -0.28;
      }
    }
  }

  buildEmblem(kind) {
    const g = this.emblemGroup;
    this.clearGroup(g);
    const M = this.mats;
    if (kind === 'moon') {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 14, Math.PI * 1.3), M.emblem);
      m.rotation.z = 0.9;
      g.add(m);
    } else if (kind === 'star') {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), M.emblem);
      m.scale.set(1, 1, 0.4);
      g.add(m);
    } else if (kind === 'sun') {
      g.add(new THREE.Mesh(new THREE.CircleGeometry(0.06, 14), M.emblem));
      const rays = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.1, 8, 1), M.emblem);
      g.add(rays);
    } else {
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M.emblem));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 4, 20), M.emblem);
      ring.rotation.x = 1.2;
      g.add(ring);
    }
  }

  buildSisterAura(idx) {
    const M = this.mats;
    this.clearGroup(this.capeGroup);
    this.clearGroup(this.auraGroup);
    this.auraItems = [];
    this.solSun = null;
    this.planetaRingHalo = null;
    this.lunaHalo = null;

    if (idx === 0) {
      // 🌙 LUNA: Detailed ornate Moon Halo above/behind head + orbiting mini-moons & circular glowing particles!
      const halo = new THREE.Group();
      halo.position.set(0, 2.28, -0.18);
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.025, 8, 28), new THREE.MeshBasicMaterial({ color: 0xd8d0ff }));
      halo.add(outerRing);
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.018, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
      halo.add(innerRing);
      const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.065, 8, 20, Math.PI * 1.35), new THREE.MeshBasicMaterial({ color: 0xfff4b8 }));
      crescent.rotation.z = 0.7;
      halo.add(crescent);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshBasicMaterial({ color: 0x90e0ef }));
      gem.position.set(0.05, 0.02, 0);
      halo.add(gem);
      this.auraGroup.add(halo);
      this.lunaHalo = halo;

      // Orbiting mini crescent moons + circular glowing particles around Luna!
      for (let i = 0; i < 12; i++) {
        const isMoon = i % 3 === 0;
        const m = isMoon
          ? new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 6, 14, Math.PI * 1.3), new THREE.MeshBasicMaterial({ color: 0xffe699 }))
          : new THREE.Mesh(new THREE.SphereGeometry(0.052 + (i % 2) * 0.02, 8, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xc6b6ff : 0xffffff }));
        this.auraGroup.add(m);
        this.auraItems.push({ mesh: m, r: 0.78 + (i % 3) * 0.18, y: 0.55 + (i / 12) * 1.55, sp: (i % 2 ? 1 : -1) * 1.15, ph: i * 0.85, spin: isMoon });
      }
    } else if (idx === 1) {
      // ⭐ STELLA: Orbiting little golden 3D stars & shimmering starlight particles around her!
      for (let i = 0; i < 14; i++) {
        const isStar = i % 2 === 0;
        const m = isStar
          ? new THREE.Mesh(new THREE.OctahedronGeometry(0.078, 0), new THREE.MeshBasicMaterial({ color: 0xffe066 }))
          : new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0x8cb4ff : 0xffffff }));
        if (isStar) m.scale.set(1, 1, 0.45);
        this.auraGroup.add(m);
        this.auraItems.push({ mesh: m, r: 0.75 + (i % 3) * 0.2, y: 0.48 + (i / 14) * 1.65, sp: (i % 2 ? 1.3 : -1.1), ph: i * 0.72, spin: true });
      }
    } else if (idx === 2) {
      // ☀️ SOL: Radiant 3D Sun behind her head + Flowing Royal Cape (Umhang) + golden sun particles!
      const sun = new THREE.Group();
      sun.position.set(0, 1.85, -0.46);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0xffb703, side: THREE.DoubleSide }));
      sun.add(disc);
      const core = new THREE.Mesh(new THREE.CircleGeometry(0.28, 18), new THREE.MeshBasicMaterial({ color: 0xfff3b0, side: THREE.DoubleSide }));
      core.position.z = 0.015;
      sun.add(core);
      for (let r = 0; r < 12; r++) {
        const a = (r / 12) * Math.PI * 2;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.065, r % 2 === 0 ? 0.34 : 0.22, 4), new THREE.MeshBasicMaterial({ color: r % 2 === 0 ? 0xff9a1f : 0xffe066 }));
        ray.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0);
        ray.rotation.z = a - Math.PI / 2;
        sun.add(ray);
      }
      this.auraGroup.add(sun);
      this.solSun = sun;

      // Flowing Royal Solar Cape (Umhang) draped from her shoulders!
      const capeMat = new THREE.MeshLambertMaterial({ color: 0xff6b00, emissive: 0x7a2600, emissiveIntensity: 0.35, side: THREE.DoubleSide, flatShading: true });
      capeMat.userData.noNightGlow = true;
      const capeTrimMat = new THREE.MeshBasicMaterial({ color: 0xffe066, side: THREE.DoubleSide });
      capeTrimMat.userData.noNightGlow = true;
      const capeShape = new THREE.CylinderGeometry(0.24, 0.62, 1.18, 10, 1, true, Math.PI * 0.68, Math.PI * 0.64);
      const cape = new THREE.Mesh(capeShape, capeMat);
      cape.position.set(0, -0.58, -0.04);
      cape.rotation.x = 0.22;
      this.capeGroup.add(cape);
      const capeTrim = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.028, 6, 18, Math.PI * 0.64), capeTrimMat);
      capeTrim.rotation.set(Math.PI / 2 + 0.22, 0, Math.PI * 0.68);
      capeTrim.position.set(0, -1.14, -0.18);
      this.capeGroup.add(capeTrim);

      // Shimmering golden-amber particles around Sol
      for (let i = 0; i < 12; i++) {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffe066 : 0xff7b00 }));
        this.auraGroup.add(m);
        this.auraItems.push({ mesh: m, r: 0.8 + (i % 3) * 0.2, y: 0.5 + (i / 12) * 1.65, sp: 1.2, ph: i * 0.8, spin: true });
      }
    } else {
      // 🪐 PLANETA: Large slowly rotating Planet-Ring Halo around her + shimmering galaxy particles!
      const halo = new THREE.Group();
      halo.position.set(0, 1.32, 0);
      halo.rotation.set(0.42, 0, -0.26);
      const mainRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.12, 0.045, 8, 44),
        new THREE.MeshBasicMaterial({ color: 0xd896ff, transparent: true, opacity: 0.88 })
      );
      mainRing.rotation.x = Math.PI / 2;
      halo.add(mainRing);
      const goldRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.26, 0.022, 6, 44),
        new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.82 })
      );
      goldRing.rotation.x = Math.PI / 2;
      halo.add(goldRing);
      // 4 little orbiting moons/stars mounted right on her Planet-Ring Halo!
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const sat = new THREE.Mesh(
          k % 2 === 0 ? new THREE.SphereGeometry(0.08, 10, 8) : new THREE.OctahedronGeometry(0.085, 0),
          new THREE.MeshBasicMaterial({ color: k % 2 === 0 ? 0xffde59 : 0xff85c0 })
        );
        sat.position.set(Math.cos(a) * 1.18, 0, Math.sin(a) * 1.18);
        halo.add(sat);
      }
      this.auraGroup.add(halo);
      this.planetaRingHalo = halo;

      // Shimmering violet-pink galaxy particles around Planeta
      for (let i = 0; i < 12; i++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xe0aaff : 0xff85c0 }));
        this.auraGroup.add(m);
        this.auraItems.push({ mesh: m, r: 0.82 + (i % 3) * 0.22, y: 0.45 + (i / 12) * 1.65, sp: -0.95, ph: i * 0.85, spin: false });
      }
    }
  }

  setStyle(idx, variant = 0) {
    this.sisterIdx = idx;
    const st = { ...SISTER_STYLES[idx], ...(SKIN_VARIANTS[idx][variant] || {}) };
    const M = this.mats;
    M.skin.color.setHex(st.skin);
    // Soft self-light keeps anime faces bright even on the shadow side
    M.skin.emissive = new THREE.Color(st.skin).multiplyScalar(0.32);
    M.hair.emissive = new THREE.Color(st.hair).multiplyScalar(0.12);
    M.hair.color.setHex(st.hair);
    M.hairShade.color.setHex(st.hairShade);
    M.dress.color.setHex(st.dress);
    M.dress.map = getSkirtPatternTex(idx);
    M.dress.needsUpdate = true;
    M.bodice.color.setHex(st.bodice);
    M.trim.color.setHex(st.trim);
    M.boots.color.setHex(st.boots);
    this.eyes.forEach(e => { e.userData.plane.material.map = getEyeTexture(st.iris, false, e.userData.side); });
    // Planeta's galaxy dress twinkles faintly
    M.dress.emissive = new THREE.Color(idx === 3 ? 0x2a0a55 : 0x000000);
    this.buildHairStyle(st.hairStyle);
    this.buildEmblem(st.emblem);
    this.buildSisterAura(idx);
  }

  setOpacity(alpha) {
    const eyeMats = this.eyes.map(e => e.userData.plane.material);
    [...Object.values(this.mats), ...eyeMats].forEach(m => {
      if (m === this.mats.blush) return;
      m.transparent = alpha < 1;
      m.opacity = alpha;
      m.needsUpdate = true;
    });
  }

  // state: { moving, grounded, swimming, velY }
  update(delta, state) {
    this.time += delta;
    const t = this.time;

    // Expressive natural blinking (with occasional cute double-blink & wink support!)
    this.blinkTimer -= delta;
    if (this.blinkTimer <= 0) {
      this.blinkT = 0.22;
      // 30% chance for a quick cute double-blink
      if (!this.doubleBlink && Math.random() < 0.3) {
        this.doubleBlink = true;
        this.blinkTimer = 0.36;
      } else {
        this.doubleBlink = false;
        this.blinkTimer = 2.0 + Math.random() * 2.6;
      }
    }
    this.blinkT = Math.max(0, this.blinkT - delta);
    const blinkPhase = this.blinkT > 0 ? Math.sin((this.blinkT / 0.22) * Math.PI) : 0;
    const baseLid = 1 - blinkPhase * 0.94;
    this.eyes.forEach(e => {
      const targetLid = (this.winkSide && e.userData.side === this.winkSide) ? 0.08 : baseLid;
      e.scale.y += (targetLid - e.scale.y) * Math.min(1, delta * 26);
    });
    this.winkSide = 0; // pose can set this each frame

    let legSwing = 0;
    let armSwing = 0;
    let armLift = 0.12;
    let bob = 0;
    let lean = 0;
    let legTuck = 0;
    let hipYaw = 0;
    let hipRoll = 0;
    let headTiltZ = Math.sin(t * 1.3) * 0.04;
    let headTurnY = 0;
    let headPitchX = 0;

    if (state.ridingCart) {
      // Extra cool roller-coaster minecart ride animation: arms cheering up, leaning into turns!
      const sp = Math.min(1, Math.max(0, ((state.cartSpeed || 6.5) - 6.5) / 22));
      armLift = 0.85 + sp * 1.55 + Math.sin(t * (6 + sp * 7)) * (0.12 + sp * 0.16);
      armSwing = Math.sin(t * (5 + sp * 6)) * (0.18 + sp * 0.25);
      legTuck = 0.85;
      legSwing = 0;
      bob = Math.sin(t * (14 + sp * 16)) * 0.025;
      lean = -0.1 - sp * 0.14;
      hipRoll = (state.cartBank || 0) * 1.15;
      hipYaw = (state.cartBank || 0) * 0.4;
      headTiltZ = -(state.cartBank || 0) * 0.55 + Math.sin(t * 7) * 0.05;
    } else if (state.swimming) {
      const s = t * 5;
      armSwing = Math.sin(s) * 0.9;
      armLift = 1.2 + Math.cos(s) * 0.3;
      legSwing = Math.sin(s * 1.6) * 0.4;
      lean = 0.35;
    } else if (!state.grounded) {
      armLift = state.velY > 0 ? 2.3 : 1.5;
      legTuck = state.velY > 0 ? 0.5 : 0.2;
      lean = -0.08;
    } else if (state.moving) {
      if (this.sisterIdx === 1) {
        // Stella: deutlich erkennbare, fröhliche kleine Hüpfschritte (Hoppel-Sprung bei jedem Schritt!)
        this.walkPhase += delta * 17.5;
        const hop = Math.abs(Math.sin(this.walkPhase));
        legSwing = Math.sin(this.walkPhase) * 0.44;
        armSwing = -Math.sin(this.walkPhase) * 0.85;
        armLift = 0.52 + hop * 0.34;
        bob = hop * 0.26;
        legTuck = hop * 0.36;
        lean = 0.16;
        hipRoll = Math.sin(this.walkPhase) * 0.11;
        headTiltZ = Math.sin(this.walkPhase) * 0.14;
      } else if (this.sisterIdx === 2) {
        // Sol: deutliches, magisches Schweben in Flug-Haltung über dem Boden!
        this.walkPhase += delta * 5.8;
        legSwing = Math.sin(this.walkPhase) * 0.12;
        legTuck = -0.28 + Math.sin(this.walkPhase) * 0.06; // Beine anmutig nach hinten schwebend
        armSwing = Math.sin(this.walkPhase * 1.4) * 0.18;
        armLift = 0.95 + Math.sin(this.walkPhase * 1.6) * 0.18;
        bob = 0.36 + Math.sin(this.walkPhase * 2) * 0.08;
        lean = 0.30;
        hipRoll = Math.sin(this.walkPhase) * 0.07;
        headPitchX = -0.18; // Kopf schaut geradeaus nach vorn trotz Flugneigung
      } else if (this.sisterIdx === 3) {
        // Planeta: eleganter, stolzer, zügiger Schreitschritt (weite Schritte, aufrechte royale Haltung)
        this.walkPhase += delta * 14.0;
        legSwing = Math.sin(this.walkPhase) * 0.88;
        armSwing = -Math.sin(this.walkPhase) * 0.35;
        armLift = 0.14;
        bob = Math.abs(Math.sin(this.walkPhase)) * 0.032;
        lean = 0.04;
        hipYaw = Math.sin(this.walkPhase) * 0.10;
        headTiltZ = 0.02;
      } else {
        // Luna: markanter Gyaru-Laufstil (betonter Hüftschwung, keckes Kopfneigen, lässige Arme!)
        this.walkPhase += delta * 10.5;
        legSwing = Math.sin(this.walkPhase) * 0.68;
        armSwing = -Math.sin(this.walkPhase) * 0.82;
        armLift = 0.42 + Math.sin(this.walkPhase * 0.5) * 0.14;
        bob = Math.abs(Math.sin(this.walkPhase)) * 0.085;
        lean = 0.07;
        hipYaw = Math.sin(this.walkPhase) * 0.32;
        hipRoll = Math.sin(this.walkPhase) * 0.14;
        headTiltZ = Math.sin(this.walkPhase * 0.5) * 0.19;
        headTurnY = Math.sin(this.walkPhase * 0.5) * 0.12;
      }
    } else {
      // Lebendige, charakter-typische Idle-Animationen im Stand (Umschauen, Wiegen, Schweben, Wippen)
      const look = Math.sin(t * 0.65) * 0.24 * Math.max(0, Math.sin(t * 0.35));
      headTurnY = look;
      if (this.sisterIdx === 2) {
        // Sol schwebt auch im Stehen deutlich und sanft
        bob = 0.26 + Math.sin(t * 2.8) * 0.06;
        armSwing = Math.sin(t * 1.8) * 0.08;
        armLift = 0.62 + Math.sin(t * 2.2) * 0.12;
        legTuck = -0.12;
        headTiltZ = Math.sin(t * 1.4) * 0.06;
      } else if (this.sisterIdx === 1) {
        // Stella wippt fröhlich im Stand
        bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
        armSwing = Math.sin(t * 3.4) * 0.12;
        armLift = 0.24 + Math.abs(Math.sin(t * 3.4)) * 0.08;
        headTiltZ = Math.sin(t * 1.8) * 0.09;
      } else if (this.sisterIdx === 3) {
        // Planeta: ruhige, elegante Haltung mit sanftem Atem
        bob = Math.sin(t * 2.0) * 0.014;
        armLift = 0.14;
        headTiltZ = Math.sin(t * 1.1) * 0.035;
      } else {
        // Luna: entspannte, leicht wiegende Gyaru-Standpose
        bob = Math.sin(t * 2.3) * 0.018;
        armSwing = Math.sin(t * 1.8) * 0.07;
        armLift = 0.22 + Math.sin(t * 1.6) * 0.05;
        hipRoll = 0.05 + Math.sin(t * 1.4) * 0.04;
        headTiltZ = 0.07 + Math.sin(t * 1.5) * 0.06;
      }
      this.walkPhase = 0;
    }

    // Knocked out: lie down on the back with limp arms and legs
    if (state.downed) {
      legSwing = 0;
      armSwing = 0;
      armLift = 0.35;
      legTuck = 0;
      lean = 0;
      bob = 0;
      hipYaw = 0;
      hipRoll = 0;
      headTiltZ = 0;
      headTurnY = 0;
      headPitchX = 0;
    }
    this.downAmt += ((state.downed ? 1 : 0) - this.downAmt) * Math.min(1, delta * 8);
    this.group.rotation.x = -1.45 * this.downAmt;
    this.group.position.y = 0.32 * this.downAmt;

    this.hips.position.y = bob;
    this.hips.rotation.x += (lean - this.hips.rotation.x) * 0.2;
    this.hips.rotation.y += (hipYaw - this.hips.rotation.y) * 0.22;
    this.hips.rotation.z += (hipRoll - this.hips.rotation.z) * 0.22;
    this.legs[0].rotation.x = legSwing - legTuck;
    this.legs[1].rotation.x = -legSwing - legTuck * 0.6;
    this.arms.forEach((arm, i) => {
      const dir = i === 0 ? 1 : -1;
      arm.rotation.x = armSwing * dir;
      const targetZ = arm.userData.side * armLift;
      arm.rotation.z += (targetZ - arm.rotation.z) * 0.25;
    });
    this.torso.scale.y = 1 + Math.sin(t * 2.2) * 0.015;
    this.head.rotation.x += (headPitchX - this.head.rotation.x) * 0.2;
    this.head.rotation.y += (headTurnY - this.head.rotation.y) * 0.16;
    this.head.rotation.z += (headTiltZ - this.head.rotation.z) * 0.2;

    // Hair trails behind strongly in the wind when riding the minecart or moving
    const cartWind = state.ridingCart ? 0.65 + Math.min(0.6, ((state.cartSpeed || 6.5) - 6.5) / 30) : 0;
    const sway = cartWind || ((state.moving || state.swimming ? 0.25 : 0) + (!state.grounded ? -0.2 : 0));
    this.hairSway += (sway - this.hairSway) * 0.1;
    if (this.hairBack) this.hairBack.rotation.x = this.hairSway + Math.sin(t * 2) * 0.03;

    // Animated ahoge & face-framing side strands
    if (this.ahoge) {
      this.ahoge.rotation.z = Math.sin(t * (state.moving ? 10 : 3.2)) * (state.moving ? 0.18 : 0.06);
      this.ahoge.rotation.x = this.hairSway * 0.5;
    }
    if (this.sideLocks) {
      this.sideLocks.forEach(({ pivot, side }) => {
        pivot.rotation.x = this.hairSway * 0.45 + Math.sin(t * 4 + side) * 0.04;
        pivot.rotation.z = side * (0.04 + Math.abs(Math.sin(this.walkPhase)) * (state.moving ? 0.09 : 0));
      });
    }

    // Dynamic skirt & back-ribbon animation (tailored to walking, hopping, floating, jumping & minecart)
    if (this.skirtGroup) {
      let targetSkirtX = 0;
      let targetSkirtZ = 0;
      let targetFlare = 1.0;

      if (state.downed) {
        targetSkirtX = 0;
        targetSkirtZ = 0;
        targetFlare = 1.0;
      } else if (state.ridingCart) {
        const sp = Math.min(1, Math.max(0, ((state.cartSpeed || 6.5) - 6.5) / 22));
        targetSkirtX = 0.22 + sp * 0.22 + Math.sin(t * 14) * 0.04;
        targetSkirtZ = -(state.cartBank || 0) * 0.6;
        targetFlare = 1.06 + sp * 0.08;
      } else if (!state.grounded) {
        // Parachute-like flare while jumping or falling
        targetSkirtX = state.velY > 0 ? -0.1 : 0.16;
        targetFlare = state.velY > 0 ? 1.06 : 1.15;
      } else if (state.moving) {
        if (this.sisterIdx === 1) {
          // Stella: bouncy hop-skirt flare on every little jump step
          const hop = Math.abs(Math.sin(this.walkPhase));
          targetSkirtX = 0.12 + hop * 0.1;
          targetSkirtZ = Math.sin(this.walkPhase) * 0.16;
          targetFlare = 1.0 + hop * 0.12;
        } else if (this.sisterIdx === 2) {
          // Sol: airy floating breeze under the skirt
          targetSkirtX = 0.14 + Math.sin(t * 4.5) * 0.06;
          targetSkirtZ = Math.sin(t * 3.2) * 0.08;
          targetFlare = 1.08 + Math.sin(t * 5) * 0.05;
        } else if (this.sisterIdx === 3) {
          // Planeta: sleek, brisk trailing flow
          targetSkirtX = 0.18 + Math.abs(Math.sin(this.walkPhase)) * 0.05;
          targetSkirtZ = Math.sin(this.walkPhase) * 0.11;
          targetFlare = 1.04;
        } else {
          // Luna: playful swaying hip-to-skirt swing
          targetSkirtX = 0.1 + Math.abs(Math.sin(this.walkPhase)) * 0.06;
          targetSkirtZ = Math.sin(this.walkPhase) * 0.19;
          targetFlare = 1.03 + Math.abs(Math.sin(this.walkPhase)) * 0.05;
        }
      } else {
        // Gentle idle breeze (Sol's skirt gently floats even while hovering in place)
        targetSkirtX = this.sisterIdx === 2 ? 0.06 + Math.sin(t * 3.0) * 0.05 : Math.sin(t * 1.9) * 0.025;
        targetSkirtZ = Math.sin(t * 1.5) * 0.025;
        targetFlare = this.sisterIdx === 2 ? 1.06 + Math.sin(t * 3.2) * 0.03 : 1.0;
      }

      const sk = Math.min(1, delta * 10);
      this.skirtSwayX += (targetSkirtX - this.skirtSwayX) * sk;
      this.skirtSwayZ += (targetSkirtZ - this.skirtSwayZ) * sk;
      this.skirtFlare += (targetFlare - this.skirtFlare) * sk;

      this.skirtGroup.rotation.x = this.skirtSwayX;
      this.skirtGroup.rotation.z = this.skirtSwayZ;
      this.skirtGroup.scale.set(this.skirtFlare, 1 / Math.sqrt(this.skirtFlare), this.skirtFlare);

      // Fluttering back bow ribbons
      if (this.ribbonTails) {
        this.ribbonTails.forEach((tail, idx) => {
          const flutter = Math.sin(t * (state.moving || state.ridingCart ? 11 : 3.2) + idx * 1.4);
          tail.rotation.x = 0.18 + this.hairSway * 0.85 + flutter * (state.moving || state.ridingCart ? 0.2 : 0.06);
        });
      }
    }

    // Animate Sol's flowing Cape, Sol's Sun, Luna's detailed Moon Halo, Planeta's rotating Planet-Ring Halo & shimmering Aura Particles!
    if (this.capeGroup && this.capeGroup.children.length) {
      this.capeGroup.rotation.x = 0.14 + this.hairSway * 1.15 + Math.sin(t * (state.moving ? 8 : 2.6)) * 0.08;
    }
    if (this.solSun) {
      this.solSun.rotation.z = t * 0.65;
    }
    if (this.lunaHalo) {
      this.lunaHalo.position.y = 2.28 + Math.sin(t * 2.4) * 0.06;
      this.lunaHalo.rotation.y = Math.sin(t * 1.1) * 0.35;
    }
    if (this.planetaRingHalo) {
      this.planetaRingHalo.rotation.y = t * 0.72; // gentle continuous planet-ring rotation!
    }
    if (this.auraItems && this.auraItems.length) {
      this.auraItems.forEach(item => {
        const a = t * item.sp + item.ph;
        item.mesh.position.set(Math.cos(a) * item.r, item.y + Math.sin(t * 2.4 + item.ph) * 0.12, Math.sin(a) * item.r);
        if (item.spin) item.mesh.rotation.y = t * 2.6;
      });
    }
  }
}

// ==========================================
// ANIME FACE for creatures: big glossy eyes, blush & mouth on a head sphere
// ==========================================
const faceMatCache = new Map();
function faceMats(iris) {
  if (!faceMatCache.has(iris)) {
    faceMatCache.set(iris, {
      white: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      iris: new THREE.MeshBasicMaterial({ color: iris }),
      irisDark: new THREE.MeshBasicMaterial({ color: new THREE.Color(iris).multiplyScalar(0.45) }),
      pupil: new THREE.MeshBasicMaterial({ color: 0x1b1433 }),
      shine: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.3, 1.3) }),
      lash: new THREE.MeshBasicMaterial({ color: 0x2a1d3d }),
      blush: new THREE.MeshBasicMaterial({ color: 0xff8fb1, transparent: true, opacity: 0.55, depthWrite: false }),
      mouth: new THREE.MeshBasicMaterial({ color: 0xd9546f })
    });
  }
  return faceMatCache.get(iris);
}

// Places a face on a sphere (center/radius in the parent's space), looking along +Z
export function addAnimeFace(parent, { center, radius, spread = 0.38, eyeSize = 0.2, iris = 0x6c5ce7, blush = true, mouth = true, brows = false }) {
  const M = faceMats(iris);
  const face = new THREE.Group();
  face.position.copy(center);
  parent.add(face);
  const onSphere = (theta, phi, lift = 0.01) => new THREE.Vector3(
    Math.sin(theta) * Math.cos(phi) * (radius + lift),
    Math.sin(phi) * (radius + lift),
    Math.cos(theta) * Math.cos(phi) * (radius + lift)
  );
  const k = eyeSize / 0.095;
  const eyes = [-1, 1].map(side => {
    const eye = new THREE.Group();
    eye.position.copy(onSphere(side * spread, 0.05));
    eye.rotation.set(-0.05, side * spread, 0);
    eye.scale.setScalar(k);
    eye.add(createEyePlane(0.095, iris, brows, side));
    face.add(eye);
    return eye;
  });
  if (blush) {
    [-1, 1].forEach(side => {
      const b = new THREE.Mesh(new THREE.CircleGeometry(eyeSize * 0.65, 14), M.blush);
      b.position.copy(onSphere(side * (spread + 0.42), -0.22, 0.012));
      b.rotation.set(0.2, side * (spread + 0.42), 0);
      b.scale.set(1.3, 0.7, 1);
      face.add(b);
    });
  }
  if (mouth) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(eyeSize * 0.45, eyeSize * 0.12, 4, 12, Math.PI), M.mouth);
    m.position.copy(onSphere(0, -0.32, 0.012));
    m.rotation.set(0.32, 0, Math.PI);
    face.add(m);
  }
  face.userData.eyes = eyes;
  face.userData.blinkSeed = Math.random() * 10;
  return face;
}

// Occasional blinks for creature faces
export function blinkFace(face, time) {
  const cycle = (time * 0.31 + face.userData.blinkSeed) % 4.2;
  const lid = cycle < 0.13 ? 0.12 : 1;
  face.userData.eyes.forEach(e => { e.scale.y += (lid * e.scale.x - e.scale.y) * 0.5; });
}
