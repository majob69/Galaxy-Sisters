// ============================================================================
// CHIBI DEMON SISTER (KIRA ✦): 3D Playable Character Rig for Three.js Games
// Faithfully created from character artwork:
// - Faceted diamond sparkle eyes with black star pupils
// - Demon horns with orbiting glowing halos & stars
// - Arched star antennae
// - Cozy oversized kimono hoodie with bell sleeves & terracotta brick border
// - Six-pointed star talisman (hexagram)
// - Sinuous segmented demon tail with marbled flared fin
// ============================================================================

import * as THREE from 'three';

// 1. Procedural Texture Generators & Geometry Helpers
function createCurvedEyeMesh(sizeX, sizeY, radius, mat) {
  const geo = new THREE.PlaneGeometry(sizeX, sizeY, 8, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const curveZ = -((x * x) / (4.5 * radius) + (y * y) / (5.0 * radius));
    pos.setZ(i, curveZ);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 40;
  return mesh;
}

function createChibiEyeTexture(side = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  // Sclera
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, 175, 210, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  const scleraShadow = ctx.createLinearGradient(0, cy - 210, 0, cy - 40);
  scleraShadow.addColorStop(0, '#d2cfdc');
  scleraShadow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = scleraShadow;
  ctx.fill();
  ctx.restore();

  // Iris
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy + 10, 155, 195, 0, 0, Math.PI * 2);
  ctx.clip();

  const grad = ctx.createLinearGradient(0, cy - 180, 0, cy + 180);
  grad.addColorStop(0, '#353540');
  grad.addColorStop(0.35, '#727280');
  grad.addColorStop(0.7, '#c2c2ce');
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - 200, cy - 200, 400, 400);

  // Facets
  const facetCoords = [
    [-60, -80, -20, -110, -10, -60],
    [-20, -110, 30, -110, 10, -60],
    [30, -110, 70, -80, 50, -50],
    [70, -80, 90, -30, 60, -10],
    [90, -30, 80, 40, 50, 30],
    [80, 40, 50, 90, 20, 60],
    [50, 90, -10, 100, 0, 60],
    [-10, 100, -70, 70, -40, 40],
    [-70, 70, -90, 20, -60, 0],
    [-90, 20, -80, -40, -50, -30],
    [-10, -60, 10, -60, 0, -20],
    [10, -60, 50, -50, 30, -10],
    [50, -50, 60, -10, 30, 10],
    [60, -10, 50, 30, 20, 20],
    [50, 30, 20, 60, 0, 30],
    [20, 60, 0, 60, -20, 30],
    [0, 60, -40, 40, -30, 10],
    [-40, 40, -60, 0, -30, -10],
    [-60, 0, -50, -30, -10, -20]
  ];
  const facetShades = ['#ffffff', '#ebebee', '#d5d5dd', '#babac4', '#8c8c98', '#f9f9fc', '#e6e6ec', '#c6c6d2', '#787884', '#ffffff'];
  facetCoords.forEach((pts, i) => {
    ctx.beginPath();
    ctx.moveTo(cx + pts[0], cy + pts[1]);
    ctx.lineTo(cx + pts[2], cy + pts[3]);
    ctx.lineTo(cx + pts[4], cy + pts[5]);
    ctx.closePath();
    ctx.fillStyle = facetShades[i % facetShades.length];
    ctx.globalAlpha = 0.9;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  });
  ctx.globalAlpha = 1.0;

  // Star pupil in center
  ctx.fillStyle = '#100e16';
  ctx.beginPath();
  const outerR = 52;
  const innerR = 24;
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r + 4;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Highlights
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(cx - 25, cy - 75, 75, 22, -0.15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx + 30, cy + 85, 65, 18, 0.1, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();

  // Eyeliner & wing flick
  ctx.strokeStyle = '#18151f';
  ctx.fillStyle = '#18151f';
  ctx.lineWidth = 32;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, 182, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  const outerX = side === 1 ? cx + 155 : cx - 155;
  const flickTipX = side === 1 ? cx + 230 : cx - 230;
  ctx.beginPath();
  ctx.moveTo(outerX, cy - 90);
  ctx.quadraticCurveTo(flickTipX - (side * 15), cy - 135, flickTipX, cy - 155);
  ctx.lineWidth = 26;
  ctx.stroke();

  const lowerX = side === 1 ? cx - 35 : cx + 35;
  ctx.beginPath();
  ctx.moveTo(lowerX, cy + 185);
  ctx.lineTo(lowerX - (side * 18), cy + 215);
  ctx.stroke();

  ctx.lineWidth = 14;
  ctx.strokeStyle = '#4a2c1a';
  ctx.beginPath();
  ctx.moveTo(cx - (side * 80), cy - 220);
  ctx.quadraticCurveTo(cx, cy - 240, cx + (side * 90), cy - 215);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBrickTrimTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#cc754a';
  ctx.fillRect(0, 0, 256, 128);

  const rows = 2;
  const cols = 8;
  const rh = 128 / rows;
  const cw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw / 2);
    for (let c = -1; c <= cols + 1; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      const grad = ctx.createLinearGradient(x, y, x, y + rh);
      grad.addColorStop(0, '#e58a5e');
      grad.addColorStop(0.3, '#d1784d');
      grad.addColorStop(1, '#a85b34');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
    }
  }

  ctx.strokeStyle = '#28150f';
  ctx.lineWidth = 5;
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * rh);
    ctx.lineTo(256, r * rh);
    ctx.stroke();
  }
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw / 2);
    for (let c = -1; c <= cols + 1; c++) {
      const x = c * cw + offset;
      ctx.beginPath();
      ctx.moveTo(x, r * rh);
      ctx.lineTo(x, (r + 1) * rh);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTailFinTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2d3542';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(215, 222, 235, 0.45)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 70; i++) {
    const y = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(80, y + (Math.random() - 0.5) * 60, 160, y + (Math.random() - 0.5) * 60, 256, y + (Math.random() - 0.5) * 40);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 35; i++) {
    const y = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(90, y + (Math.random() - 0.5) * 30, 180, y + (Math.random() - 0.5) * 30, 256, y + (Math.random() - 0.5) * 20);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarShape(points, outerR, innerR) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

// 2. ChibiDemonRig Class
export class ChibiDemonRig {
  constructor() {
    this.group = new THREE.Group();
    this.time = 0;
    this.walkPhase = 0;
    this.blinkTimer = 2.5 + Math.random() * 2;
    this.blinkT = 0;

    this.brickTex = createBrickTrimTexture();
    this.tailTex = createTailFinTexture();

    const lambert = (c, em = 0x000000, emI = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: em, emissiveIntensity: emI });
    const standard = (c, r = 0.4, m = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

    this.mats = {
      skin: lambert(0xe6a982, 0xa04e30, 0.10),
      hair: standard(0x7b4a2a, 0.5, 0.05),
      hairShade: standard(0x57321b, 0.6, 0.05),
      hairHighlight: standard(0xaa6f45, 0.35, 0.1),
      horn: standard(0x18161d, 0.25, 0.25),
      halo: lambert(0xff7542, 0xff5522, 0.9),
      star: standard(0xff7f50, 0.3, 0.2),
      starGlow: new THREE.MeshBasicMaterial({ color: 0xff8c5a }),
      sweater: standard(0x424a58, 0.65, 0.05),
      trim: new THREE.MeshStandardMaterial({ map: this.brickTex, roughness: 0.5 }),
      talisman: standard(0x1a1820, 0.3, 0.4),
      socks: standard(0x424a58, 0.65, 0.05),
      tail: standard(0x23262d, 0.4, 0.1),
      tailFin: new THREE.MeshStandardMaterial({ map: this.tailTex, roughness: 0.4, side: THREE.DoubleSide }),
      blush: new THREE.MeshBasicMaterial({ color: 0xff7b68, transparent: true, opacity: 0.45, depthWrite: false }),
      whiteShine: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })
    };

    this.halos = [];
    this.tailSegments = [];
    this.buildBody();
    this.buildHead();
  }

  mesh(geo, mat, parent, x = 0, y = 0, z = 0, castShadow = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  buildBody() {
    const M = this.mats;
    this.hips = new THREE.Group();
    this.hips.position.y = 0.85;
    this.group.add(this.hips);

    // Slender legs in slate socks with visible fair thighs
    this.legs = [-1, 1].map(side => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.11, -0.04, 0);
      this.hips.add(pivot);

      // Fair-skinned upper thigh (visible beneath the skirt hem, exactly as in artwork)
      this.mesh(new THREE.CylinderGeometry(0.066, 0.070, 0.16, 14), M.skin, pivot, 0, -0.10, 0);

      // Sock upper brick trim band
      this.mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.06, 16), M.trim, pivot, 0, -0.20, 0);

      // Slender chibi leg in slate socks
      const leg = this.mesh(new THREE.CapsuleGeometry(0.070, 0.26, 6, 12), M.socks, pivot, 0, -0.34, 0);
      leg.rotation.z = side * 0.03;

      // Cute rounded pigeon-toed foot
      const foot = this.mesh(new THREE.SphereGeometry(0.095, 12, 10), M.socks, pivot, 0, -0.52, 0.05);
      foot.scale.set(1.0, 0.75, 1.4);
      foot.rotation.y = side * -0.12;

      pivot.userData.side = side;
      return pivot;
    });

    // Torso / Petite Oversized Kimono Sweater (Slender & Elegant)
    this.torso = new THREE.Group();
    this.torso.position.y = 0.04;
    this.hips.add(this.torso);

    // Sweater bell bottom / skirt shape (Petite silhouette)
    const skirtProfile = [
      new THREE.Vector2(0.28, -0.24),
      new THREE.Vector2(0.33, -0.18),
      new THREE.Vector2(0.31, -0.05),
      new THREE.Vector2(0.25, 0.14),
      new THREE.Vector2(0.19, 0.26),
      new THREE.Vector2(0.16, 0.34)
    ];
    this.skirt = this.mesh(new THREE.LatheGeometry(skirtProfile, 22), M.sweater, this.torso, 0, 0, 0);

    // Sweater Bottom Hem with Terracotta Brick Border
    const hem = this.mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 28), M.trim, this.torso, 0, -0.21, 0);
    hem.rotation.x = Math.PI / 2;

    // Torso Chest Body (Slender chibi bodice)
    this.chest = this.mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.38, 18), M.sweater, this.torso, 0, 0.22, 0);

    // Waist Sash / Brick Border
    const waistSash = this.mesh(new THREE.TorusGeometry(0.225, 0.030, 8, 24), M.trim, this.torso, 0, 0.06, 0);
    waistSash.rotation.x = Math.PI / 2;

    // Short, slender neck (only a small sliver visible, like the 2D artwork)
    this.neck = this.mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.14, 16), M.skin, this.torso, 0, 0.43, 0.01);

    // Throat & upper chest skin visible inside open V-neck
    this.mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.22, 14), M.skin, this.torso, 0, 0.34, 0.11);

    // V-Neck / Kimono Cross Collar Brick Trim (Open neckline showing throat & collarbone)
    const collarLeft = this.mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.28, 8), M.trim, this.torso, -0.062, 0.33, 0.18);
    collarLeft.rotation.set(-0.35, 0.1, 0.65);
    const collarRight = this.mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.28, 8), M.trim, this.torso, 0.062, 0.33, 0.18);
    collarRight.rotation.set(-0.35, -0.1, -0.65);

    // Chest Talisman: Black Six-pointed Star (Hexagram)
    this.talismanGroup = new THREE.Group();
    this.talismanGroup.position.set(0, 0.18, 0.25);
    this.torso.add(this.talismanGroup);

    const hexShape = createStarShape(6, 0.075, 0.04);
    const hexGeo = new THREE.ExtrudeGeometry(hexShape, { depth: 0.015, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005 });
    const hexMesh = new THREE.Mesh(hexGeo, M.talisman);
    hexMesh.rotation.z = Math.PI / 6;
    this.talismanGroup.add(hexMesh);

    // Hanging talisman cords
    const cord = this.mesh(new THREE.TorusGeometry(0.10, 0.010, 6, 16, Math.PI * 0.9), M.talisman, this.torso, 0, 0.28, 0.20);
    cord.rotation.z = Math.PI;

    // Flared Drooping Bell Sleeves ("Sweater Paws") from petite shoulders
    this.arms = [-1, 1].map(side => {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.25, 0.36, 0.01);
      this.torso.add(armPivot);

      // Sleeve Upper
      const sleeveTop = this.mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.28, 16), M.sweater, armPivot, side * 0.04, -0.13, 0);
      sleeveTop.rotation.z = side * -0.18;

      // Sleeve Bell Flared Lower (Drooping over hands)
      const sleeveFlared = this.mesh(new THREE.ConeGeometry(0.18, 0.34, 18, 1, true), M.sweater, armPivot, side * 0.08, -0.34, 0.03);
      sleeveFlared.rotation.set(0.12, 0, side * -0.12);

      // Wide Sleeve Cuff Brick Trim
      const cuff = this.mesh(new THREE.TorusGeometry(0.16, 0.028, 8, 20), M.trim, sleeveFlared, 0, -0.15, 0);
      cuff.rotation.x = Math.PI / 2;

      armPivot.userData.side = side;
      return armPivot;
    });

    this.buildTail();
  }

  buildTail() {
    const M = this.mats;
    this.tailRoot = new THREE.Group();
    this.tailRoot.position.set(-0.06, -0.05, -0.32);
    this.hips.add(this.tailRoot);

    let parentNode = this.tailRoot;
    this.tailSegments = [];

    for (let i = 0; i < 6; i++) {
      const segGroup = new THREE.Group();
      segGroup.position.set(i === 0 ? 0 : -0.1, i === 0 ? 0 : 0.07, -0.08);
      parentNode.add(segGroup);

      const r = 0.065 - (i * 0.007);
      const segMesh = this.mesh(new THREE.CapsuleGeometry(r, 0.12, 6, 8), M.tail, segGroup, 0, 0, 0);
      segMesh.rotation.set(0.7, -0.3, 0);

      this.tailSegments.push(segGroup);
      parentNode = segGroup;
    }

    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.quadraticCurveTo(0.28, 0.15, 0.45, 0.42);
    finShape.quadraticCurveTo(0.2, 0.35, 0.1, 0.52);
    finShape.quadraticCurveTo(-0.05, 0.38, -0.22, 0.48);
    finShape.quadraticCurveTo(-0.18, 0.22, 0, 0);

    const finMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008 }), M.tailFin);
    finMesh.position.set(-0.05, 0.05, 0.02);
    finMesh.scale.set(0.9, 0.9, 0.9);
    finMesh.rotation.set(0.3, -0.6, 0.5);
    parentNode.add(finMesh);
  }

  buildHead() {
    const M = this.mats;
    const HEAD_R = 0.46;

    this.head = new THREE.Group();
    // Head sits low (like the 2D art): only a tiny bit of neck shows above the collar
    this.head.position.set(0, 0.78, 0);
    this.torso.add(this.head);

    // Chibi Cute Rounded Head Sphere
    const skullGeo = new THREE.SphereGeometry(HEAD_R, 32, 24);
    {
      // Flatten the lower half: wide, round cheeks and a soft flat bottom - no chin point
      const p = skullGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        if (y < 0) {
          const k = Math.min(1, -y / HEAD_R);
          p.setY(i, y * 0.88);
              p.setX(i, p.getX(i) * 1.02);
        }
      }
      skullGeo.computeVertexNormals();
    }
    const skull = this.mesh(skullGeo, M.skin, this.head);
    // Wide, round chibi head with no chin (like the 2D artwork)
    skull.scale.set(1.05, 0.98, 0.95);

    // Sparkling Diamond Eyes (Curved Decal Mesh positioned safely in front of skull)
    this.eyes = [-1, 1].map(side => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.17, -0.01, 0.455);
      eyeGroup.rotation.set(-0.02, side * 0.22, 0);
      this.head.add(eyeGroup);

      const eyeTex = createChibiEyeTexture(side);
      const eyeMat = new THREE.MeshBasicMaterial({
        map: eyeTex,
        transparent: true,
        alphaTest: 0.05,
        depthWrite: false,
        depthTest: false,
            polygonOffset: true,
            polygonOffsetFactor: -4,
            polygonOffsetUnits: -4,
        side: THREE.DoubleSide
      });
      const eyeMesh = createCurvedEyeMesh(0.32, 0.39, 0.46, eyeMat);
      eyeGroup.add(eyeMesh);
      eyeGroup.userData.side = side;
      eyeGroup.userData.mesh = eyeMesh;
      return eyeGroup;
    });

    // Peach / Coral Airbrushed Blush across cheeks and nose
    const blushCanvas = document.createElement('canvas');
    blushCanvas.width = 512;
    blushCanvas.height = 256;
    const bCtx = blushCanvas.getContext('2d');
    const bGrad = bCtx.createRadialGradient(256, 128, 15, 256, 128, 220);
    bGrad.addColorStop(0, 'rgba(255, 110, 95, 0.72)');
    bGrad.addColorStop(0.5, 'rgba(255, 130, 115, 0.45)');
    bGrad.addColorStop(1, 'rgba(255, 150, 130, 0)');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(0, 0, 512, 256);

    const blushMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.23),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(blushCanvas),
        transparent: true,
        depthWrite: false,
        depthTest: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      })
    );
    blushMesh.position.set(0, -0.08, 0.442);
    blushMesh.rotation.x = -0.05;
    blushMesh.renderOrder = 25;
    this.head.add(blushMesh);

    // Cute tiny anime mouth
    const mouth = this.mesh(new THREE.TorusGeometry(0.030, 0.008, 6, 14, Math.PI * 0.9), new THREE.MeshBasicMaterial({ color: 0xaa3b4c }), this.head, 0, -0.15, 0.448);
    mouth.rotation.z = Math.PI;
    mouth.renderOrder = 35;

    // Hair (see buildHair)
    this.buildHair(HEAD_R);

    // Horns
    this.hornGroup = new THREE.Group();
    this.head.add(this.hornGroup);

    [-1, 1].forEach(side => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.28, 0.30, 0.02),
        new THREE.Vector3(side * 0.44, 0.48, 0.04),
        new THREE.Vector3(side * 0.50, 0.68, -0.02),
        new THREE.Vector3(side * 0.44, 0.82, -0.10)
      ]);
      const hornGeo = new THREE.TubeGeometry(curve, 24, 0.065, 12, false);
      const pos = hornGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const factor = Math.max(0.12, 1.0 - ((y - 0.30) / 0.55) * 0.88);
        pos.setX(i, pos.getX(i) * factor + (side * 0.28 * (1 - factor)));
        pos.setZ(i, pos.getZ(i) * factor);
      }
      hornGeo.computeVertexNormals();
      this.mesh(hornGeo, M.horn, this.hornGroup);

      const haloGroup = new THREE.Group();
      haloGroup.position.set(side * 0.40, 0.54, 0.02);
      haloGroup.rotation.set(0.45, 0, side * 0.4);
      this.hornGroup.add(haloGroup);
      this.mesh(new THREE.TorusGeometry(0.15, 0.014, 8, 28), M.halo, haloGroup);

      const starShape = createStarShape(5, 0.048, 0.022);
      const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004 });
      for (let s = 0; s < 3; s++) {
        const starAngle = (s * Math.PI * 2) / 3;
        const starMesh = new THREE.Mesh(starGeo, M.starGlow);
        starMesh.position.set(Math.cos(starAngle) * 0.14, Math.sin(starAngle) * 0.14, 0);
        haloGroup.add(starMesh);
      }

      haloGroup.userData.side = side;
      this.halos.push(haloGroup);
    });

    // Antennae
    this.antennaGroup = new THREE.Group();
    this.head.add(this.antennaGroup);
    [-1, 1].forEach(side => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.10, 0.44, 0.06),
        new THREE.Vector3(side * 0.18, 0.65, 0.04),
        new THREE.Vector3(side * 0.22, 0.82, -0.02),
        new THREE.Vector3(side * 0.18, 0.94, -0.05)
      ]);
      this.mesh(new THREE.TubeGeometry(curve, 18, 0.010, 8, false), M.horn, this.antennaGroup);

      const starShape = createStarShape(5, 0.075, 0.035);
      const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006 });
      const starTip = new THREE.Mesh(starGeo, M.star);
      starTip.position.set(side * 0.18, 0.94, -0.05);
      starTip.rotation.set(-0.2, 0, side * 0.25);
      this.antennaGroup.add(starTip);
    });
  }

  buildHair(HEAD_R) {
    const M = this.mats;
    this.hairGroup = new THREE.Group();
    this.head.add(this.hairGroup);

    // Double-sided hair material so the inside of the hair shell never shows holes
    const hairShellMat = M.hair.clone();
    hairShellMat.side = THREE.DoubleSide;
    // Reddish-brown streak in the bangs (as in the artwork)
    const streakMat = new THREE.MeshStandardMaterial({ color: 0xa4553a, roughness: 0.5, metalness: 0.05 });

    // Hair volume: slightly larger than the skull (skull scale is 1.10 / 0.95 / 0.94)
    const SX = 1.07, SY = 1.00, SZ = 0.97;
    const RC = HEAD_R + 0.025;

    // z-coordinate of the hair crown surface (front) for a given x / y
    const frontZ = (x, y, off = 0) => {
      const nx = x / SX, ny = y / SY;
      return SZ * Math.sqrt(Math.max(0, RC * RC - nx * nx - ny * ny)) + off;
    };

    // Flat, tapered anime hair lock: base at origin, pointing down (-y)
    const lockGeo = (w, len, thick = 0.38, tipW = 0.004) => {
      const g = new THREE.CylinderGeometry(w, tipW, len, 10, 1);
      g.translate(0, -len / 2, 0);
      g.scale(1, 1, thick);
      return g;
    };

    // 1. Round, voluminous crown covering the whole top of the head and the forehead
    const crown = this.mesh(
      new THREE.SphereGeometry(RC, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.37),
      M.hair, this.hairGroup
    );
    crown.scale.set(SX, SY, SZ);

    // 2. Back & side hair shell: only a front wedge stays open for the face,
    //    hangs down to the shoulders like a soft bob
    const shellR = RC + 0.012;
    const shell = this.mesh(
      new THREE.SphereGeometry(shellR, 32, 20, Math.PI * 0.8, Math.PI * 1.4, 0, Math.PI * 0.78),
      hairShellMat, this.hairGroup
    );
    shell.scale.set(SX, SY, SZ);

    // Pointed hair tips along the lower edge of the back/side hair
    const thetaEdge = Math.PI * 0.76;
    for (let i = 0; i <= 20; i++) {
      const phi = Math.PI * 0.82 + (i / 20) * Math.PI * 1.36;
      const x = -shellR * Math.cos(phi) * Math.sin(thetaEdge) * SX;
      const z = shellR * Math.sin(phi) * Math.sin(thetaEdge) * SZ;
      const y = shellR * Math.cos(thetaEdge) * SY;
      const len = 0.10 + (i % 3) * 0.04;
      const tip = this.mesh(lockGeo(0.05, len, 0.4), hairShellMat, this.hairGroup, x, y + 0.04, z);
      tip.rotation.y = Math.atan2(x, z);
    }

    // 3. Heavy, pointed bangs swept slightly to one side, covering the forehead down to the eyes
    const bangs = [
      { x: -0.34, y: 0.24, len: 0.30, w: 0.050, rz: -0.30, tilt: -0.40 },
      { x: -0.26, y: 0.30, len: 0.24, w: 0.052, rz: -0.15, tilt: -0.45 },
      { x: -0.17, y: 0.34, len: 0.20, w: 0.055, rz: -0.02, tilt: -0.50 },
      { x: -0.09, y: 0.36, len: 0.23, w: 0.055, rz: 0.10, tilt: -0.50, streak: true },
      { x: -0.01, y: 0.37, len: 0.20, w: 0.055, rz: 0.16, tilt: -0.50 },
      { x: 0.07, y: 0.37, len: 0.22, w: 0.055, rz: 0.20, tilt: -0.50 },
      { x: 0.15, y: 0.35, len: 0.19, w: 0.055, rz: 0.24, tilt: -0.50 },
      { x: 0.24, y: 0.31, len: 0.24, w: 0.052, rz: 0.28, tilt: -0.45 },
      { x: 0.33, y: 0.25, len: 0.30, w: 0.050, rz: 0.32, tilt: -0.40 }
    ];
    bangs.forEach(b => {
      const z = frontZ(b.x, b.y, 0.005);
      const lock = this.mesh(lockGeo(b.w, b.len), b.streak ? streakMat : M.hair, this.hairGroup, b.x, b.y, z);
      lock.rotation.set(b.tilt, Math.atan2(b.x, z) * 0.8, b.rz);
    });

    // 4. White glossy shine spots on top of the hair (like the artwork highlights)
    [[-0.20, 0.38], [-0.06, 0.41], [0.08, 0.41], [0.22, 0.37]].forEach(([x, y], i) => {
      const s = this.mesh(new THREE.SphereGeometry(0.035, 10, 8), M.whiteShine, this.hairGroup, x, y, frontZ(x, y, 0.03), false);
      s.scale.set(i % 2 ? 1.7 : 1.1, 0.55, 0.4);
      s.rotation.x = -0.6;
    });

    // 5. Face-framing side strands (animated sway via this.sideLocks)
    this.sideLocks = [-1, 1].map(side => {
      const lockGroup = new THREE.Group();
      lockGroup.position.set(side * 0.33, 0.14, 0.33);
      this.hairGroup.add(lockGroup);

      const upper = this.mesh(lockGeo(0.065, 0.40, 0.45, 0.045), M.hair, lockGroup, 0, 0, 0);
      upper.rotation.set(0.25, 0, side * 0.10);

      const lower = this.mesh(lockGeo(0.045, 0.26, 0.45), M.hairHighlight, lockGroup, side * 0.04, -0.39, -0.10);
      lower.rotation.set(0.15, 0, side * -0.30);

      lockGroup.userData.side = side;
      return lockGroup;
    });

    // 6. Single braided side bun on the right side behind the horn (as in the artwork)
    const bun = this.mesh(new THREE.SphereGeometry(0.16, 16, 14), M.hair, this.hairGroup, 0.50, 0.04, -0.26);
    bun.scale.set(0.9, 1.1, 1.0);
    const bunRing = this.mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 20), M.hairShade, this.hairGroup, 0.50, 0.04, -0.26);
    bunRing.rotation.y = Math.atan2(0.50, -0.26);
  }

  // Animation Update Loop for games
  update(delta, state = {}) {
    this.time += delta;
    const t = this.time;

    // Blinking
    this.blinkTimer -= delta;
    if (this.blinkTimer <= 0) {
      this.blinkT = 0.14;
      this.blinkTimer = 2.4 + Math.random() * 3.0;
    }
    this.blinkT = Math.max(0, this.blinkT - delta);
    const lidScale = this.blinkT > 0 ? 0.08 : 1.0;
    this.eyes.forEach(e => { e.scale.y += (lidScale - e.scale.y) * 0.55; });

    // Rotate horn halos
    this.halos.forEach(h => { h.rotation.z += delta * 1.8 * h.userData.side; });

    // Breathing
    const breath = Math.sin(t * 2.2) * 0.015;
    this.torso.scale.y = 1.0 + breath;

    // Tail wave
    this.tailSegments.forEach((seg, i) => {
      seg.rotation.z = Math.sin(t * 3.2 - i * 0.6) * 0.18;
      seg.rotation.y = Math.cos(t * 2.8 - i * 0.5) * 0.12;
    });

    // Hair sways
    this.sideLocks.forEach(lock => {
      lock.rotation.z = Math.sin(t * 2.5 + lock.userData.side) * 0.08;
    });

    // Walk / Run vs Idle
    if (state.moving) {
      this.walkPhase += delta * 11;
      const wp = this.walkPhase;
      this.hips.position.y = 0.85 + Math.abs(Math.sin(wp)) * 0.09;
      this.legs[0].rotation.x = Math.sin(wp) * 0.65;
      this.legs[1].rotation.x = -Math.sin(wp) * 0.65;
      this.arms[0].rotation.x = -Math.sin(wp) * 0.55;
      this.arms[1].rotation.x = Math.sin(wp) * 0.55;
      this.head.rotation.z = Math.sin(wp * 0.5) * 0.06;
    } else {
      this.walkPhase = 0;
      this.hips.position.y = 0.85 + Math.sin(t * 2.2) * 0.05;
      this.legs[0].rotation.x = Math.sin(t * 1.8) * 0.06;
      this.legs[1].rotation.x = -Math.sin(t * 1.8) * 0.06;
      this.arms.forEach(a => {
        a.rotation.x = Math.sin(t * 2.0) * 0.05;
        a.rotation.z = a.userData.side * (0.18 + Math.sin(t * 2.2) * 0.04);
      });
      this.head.rotation.z = Math.sin(t * 1.2) * 0.03;
    }
  }
}
