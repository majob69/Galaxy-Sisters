// ==========================================
// TUTORIAL ISLAND: a charming, richly animated floating practice island launched
// from the "🎓 Tutorial" button in the main menu.
// Features:
//  - Lush floating pastel-star island surrounded by clouds, flowers & butterflies
//  - Step-by-step interactive guide banner (Walk -> Jump on 2 floating pads -> Cast power -> Defeat cute animated practice foe!)
//  - Two ornate floating jump pads (with gentle bobbing & golden trim) + reward star on top
//  - A cute, bouncy animated training enemy (takes damage from all sister powers, respawns on F)
//  - Easy exit portal & button back to the main menu / normal game
// ==========================================
import * as THREE from 'three';
import { ChibiRig, addAnimeFace, blinkFace } from './characters.js';
import { createSoftSpriteTexture } from './water.js';
import { sfx } from './game/shared.js';

export const TUTORIAL = { x: 0, z: -520, r: 24, y: 24 };

export function inTutorialArea(x, z) {
  return Math.hypot(x - TUTORIAL.x, z - TUTORIAL.z) <= TUTORIAL.r + 6;
}

export function tutorialHeight() {
  return TUTORIAL.y;
}

function makeTutorialSignTex(title, sub) {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff5fb';
  ctx.beginPath();
  ctx.roundRect(6, 6, 372, 84, 18);
  ctx.fill();
  ctx.strokeStyle = '#ff70a6';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#5a189a';
  ctx.font = '800 28px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 192, 36);
  ctx.font = '600 18px "Segoe UI", sans-serif';
  ctx.fillStyle = '#7b2cbf';
  ctx.fillText(sub, 192, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class TutorialIsland {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.step = 0; // 0: walk, 1: jump pads, 2: cast power, 3: beat dummy, 4: complete!
    this.root = new THREE.Group();
    this.root.visible = false;
    this.butterflies = [];
    this.pads = [];
    this.dummy = null;
    this.dummyState = { alive: true, hits: 0, maxHits: 2, hitFlash: 0 };
    this.guideRig = null;
    this.guideGroup = null;
    this.guideTalkTimer = 0;

    this.buildIsland();
    this.buildGuideSister();
    this.buildBannerUI();
    this.wireMainMenuButton();
    game.scene.add(this.root);
  }

  // ---------- Adorable Small White Animated Guide Sister ("✨ Sternen-Fee Nova") ----------
  buildGuideSister() {
    const { x: cx, z: cz, y: fy } = TUTORIAL;
    const grp = new THREE.Group();
    grp.position.set(cx + 2.6, fy + 0.15, cz + 6.5);
    grp.scale.setScalar(0.82); // Cute, slightly smaller than the Galaxy Sisters!

    const rig = new ChibiRig();
    // Style her in pure luminous pearl-white & soft starlight gold!
    if (rig.mats) {
      if (rig.mats.hair) { rig.mats.hair.color.setHex(0xffffff); rig.mats.hair.emissive.setHex(0xd8c8ff); rig.mats.hair.emissiveIntensity = 0.25; }
      if (rig.mats.dress) { rig.mats.dress.color.setHex(0xfff9ff); rig.mats.dress.emissive.setHex(0xffe6f4); rig.mats.dress.emissiveIntensity = 0.2; }
      if (rig.mats.bodice) { rig.mats.bodice.color.setHex(0xffffff); }
      if (rig.mats.trim) { rig.mats.trim.color.setHex(0xffd166); }
      if (rig.mats.shoe) { rig.mats.shoe.color.setHex(0xffe6f4); }
    }
    grp.add(rig.group);

    // Floating golden star halo above her head + soft fairy glow
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.04, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xffe066 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 2.05;
    grp.add(halo);
    const glow = new THREE.PointLight(0xfff0ff, 1.4, 10);
    glow.position.y = 1.4;
    grp.add(glow);

    const gSign = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeTutorialSignTex('✨ Sternen-Fee Nova', 'Drücke F für Tipps & Bosse!'),
      transparent: true,
      depthWrite: false
    }));
    gSign.scale.set(3.6, 0.9, 1);
    gSign.position.set(0, 2.75, 0);
    grp.add(gSign);

    this.root.add(grp);
    this.guideGroup = grp;
    this.guideRig = rig;
    this.guideHalo = halo;
  }

  // Friendly German voice narration using Web Speech API (with safe cleanup)
  speak(text) {
    this.guideTalkTimer = Math.max(2.5, Math.min(12, text.length * 0.065));
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE';
      u.rate = 1.02;
      u.pitch = 1.12;
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const deVoice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith('de'));
      if (deVoice) u.voice = deVoice;
      window.speechSynthesis.speak(u);
    } catch (e) { /* speech unavailable */ }
  }

  stopSpeech() {
    try { if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  }

  explainBosses() {
    const story =
      'Im großen Abenteuer erwarten dich vier starke Bosse! ' +
      'Als Erstes wartet Vortox im Himmelsgebirge, der wirbelnde Klauenwächter. ' +
      'Danach triffst du im Schneeland auf Glaciel, den großen Eisgolem – zerschlage zuerst seine drei Frostkristalle! ' +
      'Im leuchtenden Zauberwald erwartet dich Morvanta, die mit ihrem Sternenkristall das Portal öffnet. ' +
      'Und ganz am Ende wartet im prächtigen Sternenschloss das große Finale gegen Umbra, die Sternenfresserin!';
    if (this.titleEl) this.titleEl.textContent = '✨ Nova erklärt die 4 Bosse!';
    if (this.descEl) this.descEl.textContent = '1. 👾 Vortox · 2. ❄️ Eisgolem Glaciel · 3. 🦋 Morvanta · 4. 🌑 Umbra im Sternenschloss!';
    this.speak(story);
    this.game.showToast('✨ Nova erklärt dir alle 4 Bosse: Vortox → Eisgolem Glaciel → Morvanta → Umbra!', 7000);
  }

  // ---------- Build the richly detailed floating practice island ----------
  buildIsland() {
    const g = this.game;
    const { x: cx, z: cz, y: fy, r: R } = TUTORIAL;
    const root = this.root;

    // Floating meadow island disc + rocky underside cone
    const topMat = new THREE.MeshLambertMaterial({ color: 0x8ae08a, flatShading: true });
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x9b89b8, flatShading: true });
    const island = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.92, 1.4, 36), [rockMat, topMat, rockMat]);
    island.position.set(cx, fy - 0.7, cz);
    island.receiveShadow = true;
    root.add(island);

    const under = new THREE.Mesh(new THREE.ConeGeometry(R * 0.92, 22, 18), rockMat);
    under.rotation.x = Math.PI;
    under.position.set(cx, fy - 12.2, cz);
    root.add(under);

    // Pink-white cobblestone courtyard center
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(10.5, 36), new THREE.MeshLambertMaterial({ color: 0xffeef7 }));
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(cx, fy + 0.03, cz);
    plaza.receiveShadow = true;
    root.add(plaza);

    const plazaRing = new THREE.Mesh(new THREE.RingGeometry(10.1, 10.7, 36), new THREE.MeshLambertMaterial({ color: 0xff9ec9, side: THREE.DoubleSide }));
    plazaRing.rotation.x = -Math.PI / 2;
    plazaRing.position.set(cx, fy + 0.05, cz);
    root.add(plazaRing);

    // Fluffy pastel clouds circling below the island
    const cloudTex = createSoftSpriteTexture();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rad = R + 5 + (i % 3) * 4;
      const cl = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0xfff0fa, transparent: true, opacity: 0.9, depthWrite: false }));
      cl.scale.set(18 + (i % 3) * 5, 8 + (i % 2) * 3, 1);
      cl.position.set(cx + Math.cos(a) * rad, fy - 4 - (i % 3) * 2.5, cz + Math.sin(a) * rad);
      root.add(cl);
    }

    // Scenic cherry-blossom & star trees + colorful flower clusters around the rim
    const barkMat = new THREE.MeshLambertMaterial({ color: 0x6b4423, flatShading: true });
    const leafCols = [0xffaad1, 0xc77dff, 0xffd166, 0x90e0ef];
    const leafMats = leafCols.map(c => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.25;
      const tx = cx + Math.cos(a) * (R - 4.2);
      const tz = cz + Math.sin(a) * (R - 4.2);
      const tr = new THREE.Group();
      tr.position.set(tx, fy, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 3.6, 7), barkMat);
      trunk.position.y = 1.8; tr.add(trunk);
      for (let k = 0; k < 3; k++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75 - k * 0.22, 0), leafMats[(i + k) % 4]);
        puff.position.set((k - 1) * 0.85, 3.8 + (k === 1 ? 0.55 : 0), ((k % 2) - 0.5) * 0.7);
        tr.add(puff);
      }
      root.add(tr);
    }
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const rad = 11.5 + (i % 4) * 2.4;
      const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: leafCols[i % 4] }));
      fl.position.set(cx + Math.cos(a) * rad, fy + 0.28, cz + Math.sin(a) * rad);
      root.add(fl);
    }

    // 1. Step 1 Walk-Target Glowing Ring (north of spawn)
    this.walkGoalPos = new THREE.Vector3(cx, fy, cz + 1.5);
    this.walkGoalRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.6, 0.12, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x6bff9b })
    );
    this.walkGoalRing.rotation.x = Math.PI / 2;
    this.walkGoalRing.position.set(this.walkGoalPos.x, fy + 0.18, this.walkGoalPos.z);
    root.add(this.walkGoalRing);

    // 2. Step 2: FIVE Easy, Fun Floating Obby Plates ("fünf Platten, aufgebaut wie eine kleine Obby")!
    const padMarble = new THREE.MeshLambertMaterial({ color: 0xfff4fb, flatShading: true });
    const padGold = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x8a6000, emissiveIntensity: 0.4, flatShading: true });
    const padPink = new THREE.MeshLambertMaterial({ color: 0xff70a6, emissive: 0x8a1c58, emissiveIntensity: 0.35, flatShading: true });

    const padSpecs = [
      { x: cx - 6.5, z: cz + 2.0, h: 1.15, r: 2.35 },
      { x: cx - 10.5, z: cz - 1.5, h: 2.1, r: 2.35 },
      { x: cx - 10.0, z: cz - 6.8, h: 3.05, r: 2.35 },
      { x: cx - 5.2, z: cz - 9.5, h: 4.0, r: 2.35 },
      { x: cx - 0.5, z: cz - 7.5, h: 4.9, r: 2.55 }
    ];
    padSpecs.forEach((ps, idx) => {
      const pg = new THREE.Group();
      pg.position.set(ps.x, fy + ps.h, ps.z);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(ps.r, ps.r * 0.88, 0.42, 20), padMarble);
      disc.position.y = -0.21;
      disc.receiveShadow = true;
      pg.add(disc);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(ps.r, 0.1, 8, 28), idx % 2 === 0 ? padPink : padGold);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.02;
      pg.add(trim);
      // Glowing floating star on top of the 5th Obby Plate!
      let star = null;
      if (idx === padSpecs.length - 1) {
        star = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
        star.position.y = 1.35;
        pg.add(star);
      }
      root.add(pg);
      const plat = { type: 'cylinder', x: ps.x, z: ps.z, radius: ps.r + 0.2, topY: fy + ps.h };
      g.platforms.push(plat);
      this.pads.push({ grp: pg, baseY: fy + ps.h, plat, star, x: ps.x, z: ps.z, r: ps.r });
    });

    const jumpSign = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeTutorialSignTex('🦘 Mini-Obby (5 Platten)', 'Hüpfe leicht bis zum Stern!'),
      transparent: true,
      depthWrite: false
    }));
    jumpSign.scale.set(4.4, 1.1, 1);
    jumpSign.position.set(cx - 8.5, fy + 5.8, cz - 4.5);
    root.add(jumpSign);

    // 3. Step 4: Cute Easy Mini-Boss (2 hits and he's defeated!)
    const dx = cx + 8.0;
    const dz = cz - 3.5;
    const dg = new THREE.Group();
    dg.position.set(dx, fy, dz);
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xc77dff, emissive: 0x4a1572, emissiveIntensity: 0.35, flatShading: true });
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.18, 16, 14), bodyMat);
    body.scale.set(1.08, 0.92, 1.08);
    body.position.y = 1.05;
    dg.add(body);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.65, 6), padGold);
    crown.position.y = 2.3;
    dg.add(crown);
    const cape = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.25, 10, 1, true), padPink);
    cape.position.set(0, 0.85, -0.55);
    cape.rotation.x = 0.25;
    dg.add(cape);
    const face = addAnimeFace(body, { center: new THREE.Vector3(0, 0.08, 0), radius: 1.19, spread: 0.36, eyeSize: 0.24, iris: 0xffd166 });
    dg.userData = { body, bodyMat, face, basePos: new THREE.Vector3(dx, fy, dz) };
    root.add(dg);
    this.dummy = dg;

    const foeSign = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeTutorialSignTex('👑 Mini-Boss (2 Treffer)', 'Greife zweimal mit E an!'),
      transparent: true,
      depthWrite: false
    }));
    foeSign.scale.set(4.4, 1.1, 1);
    foeSign.position.set(dx, fy + 3.9, dz);
    root.add(foeSign);

    // 4. Exit Portal back to the Temple / Main Adventure (south-east edge)
    this.exitPos = new THREE.Vector3(cx, fy, cz - 14.5);
    const eGate = new THREE.Group();
    eGate.position.copy(this.exitPos);
    const eRing = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.22, 10, 32), padGold);
    eRing.position.y = 2.2;
    eGate.add(eRing);
    const eSwirl = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24), new THREE.MeshBasicMaterial({ color: 0x90e0ef, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
    eSwirl.position.y = 2.2;
    eGate.add(eSwirl);
    const eSign = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeTutorialSignTex('🚀 Ins Abenteuer!', 'Drücke F zum Verlassen'),
      transparent: true,
      depthWrite: false
    }));
    eSign.scale.set(4.2, 1.05, 1);
    eSign.position.set(0, 4.9, 0);
    eGate.add(eSign);
    root.add(eGate);

    // 10 Cute Animated Butterflies fluttering over the tutorial island
    const bfMat = new THREE.MeshBasicMaterial({ color: 0xff85c0, side: THREE.DoubleSide });
    for (let i = 0; i < 10; i++) {
      const bf = new THREE.Group();
      const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.36), bfMat);
      wL.position.x = -0.16; wL.rotation.x = Math.PI / 2; bf.add(wL);
      const wR = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.36), bfMat);
      wR.position.x = 0.16; wR.rotation.x = Math.PI / 2; bf.add(wR);
      const a = (i / 10) * Math.PI * 2;
      bf.position.set(cx + Math.cos(a) * 10, fy + 2.4 + (i % 3), cz + Math.sin(a) * 10);
      root.add(bf);
      this.butterflies.push({ grp: bf, wL, wR, cx: bf.position.x, cy: bf.position.y, cz: bf.position.z, ph: i * 1.1 });
    }

    const tLight = new THREE.PointLight(0xffe6f4, 2.2, 55);
    tLight.position.set(cx, fy + 10, cz);
    root.add(tLight);
  }

  // ---------- Tutorial HUD Banner ----------
  buildBannerUI() {
    const bar = document.createElement('div');
    bar.id = 'tutorial-banner';
    bar.className = 'boss-banner';
    bar.style.top = '18px';
    bar.style.background = 'rgba(34, 16, 68, 0.88)';
    bar.style.borderColor = '#ff85c0';
    bar.innerHTML =
      '<div class="boss-title" id="tut-title">🎓 TUTORIAL – ÜBUNGSINSEL</div>' +
      '<div class="boss-subtitle" id="tut-desc" style="font-size:0.95rem; margin-top:4px;"></div>' +
      '<div style="margin-top:8px; display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">' +
      '<button id="btn-tut-bosses" class="sister-btn clickable" type="button" style="font-size:0.8rem; padding:5px 12px;">📖 Bosse erklären</button>' +
      '<button id="btn-tut-exit" class="sister-btn clickable" type="button" style="font-size:0.8rem; padding:5px 12px;">🚀 Tutorial beenden &amp; ins Spiel</button>' +
      '</div>';
    (document.getElementById('ui-overlay') || document.body).appendChild(bar);
    this.banner = bar;
    this.titleEl = bar.querySelector('#tut-title');
    this.descEl = bar.querySelector('#tut-desc');
    const bossBtn = bar.querySelector('#btn-tut-bosses');
    if (bossBtn) bossBtn.addEventListener('click', () => { this.explainBosses(); bossBtn.blur(); });
    const exitBtn = bar.querySelector('#btn-tut-exit');
    if (exitBtn) exitBtn.addEventListener('click', () => { this.exitToGame(); exitBtn.blur(); });
  }

  wireMainMenuButton() {
    const btn = document.getElementById('btn-tutorial');
    if (btn) btn.addEventListener('click', () => { this.enter(); btn.blur(); });
  }

  enter() {
    const g = this.game;
    const intro = document.getElementById('intro-screen');
    if (intro) intro.classList.add('hidden');
    if (window.__introPortrait) { window.__introPortrait.stop(); window.__introPortrait = null; }
    sfx.startBGM();
    this.active = true;
    this.root.visible = true;
    this.step = 0;
    this.respawnDummy(true);
    this.updateBannerText();
    this.banner.classList.add('visible');

    const sx = TUTORIAL.x;
    const sz = TUTORIAL.z + 9.5;
    const sy = TUTORIAL.y + 0.1;
    g.playerGroup.position.set(sx, sy, sz);
    g.playerGroup.rotation.y = Math.PI;
    g.playerVelY = 0;
    if (g.moveVel) g.moveVel.set(0, 0, 0);
    g.camera.position.set(sx, sy + 5.5, sz + 9.5);
    if (g.cameraDesired) g.cameraDesired.copy(g.camera.position);
    g.prevPlayerPos = g.playerGroup.position.clone();
    g.controls.target.set(sx, sy + 1.6, sz);
    g.controls.update();
    g.showToast('🎓 Willkommen auf der Tutorial-Insel! Sternen-Fee Nova erklärt dir alles.', 4500);
    this.speak('Hallo und willkommen bei Galaxy Sisters! Ich bin Nova und erkläre dir alles. Laufe zuerst mit W, A, S, D oder dem Joystick links in den grünen Zielring!');
  }

  exitToGame() {
    const g = this.game;
    this.stopSpeech();
    this.active = false;
    this.root.visible = false;
    this.banner.classList.remove('visible');
    if (g.templeSpawn) {
      g.playerGroup.position.copy(g.templeSpawn);
    } else {
      g.playerGroup.position.set(22, g.getTerrainHeight(22, -20) + 1.8, -20);
    }
    g.playerGroup.rotation.y = 0;
    g.playerVelY = 0;
    const pp = g.playerGroup.position;
    g.camera.position.set(pp.x, pp.y + 5.2, pp.z + 9.5);
    if (g.cameraDesired) g.cameraDesired.copy(g.camera.position);
    g.prevPlayerPos = pp.clone();
    g.controls.target.set(pp.x, pp.y + 1.6, pp.z);
    g.controls.update();
    if (g.startTempleSpawnAnim) g.startTempleSpawnAnim();
  }

  updateBannerText() {
    const steps = [
      ['🎓 Schritt 1 / 4: Laufen', 'Laufe mit W A S D (oder dem Joystick links) in den grünen Zielring!'],
      ['🎓 Schritt 2 / 4: Mini-Obby (5 Platten)', 'Hüpfe über die 5 leichten schwebenden Platten bis ganz oben zum Stern!'],
      ['🎓 Schritt 3 / 4: Kräfte & Schwestern', 'Wechsle mit 1–4 die Schwester und teste deine Kräfte mit E oder R!'],
      ['🎓 Schritt 4 / 4: Mini-Boss', 'Triff den kleinen Mini-Boss rechts nur zweimal mit E (z. B. Stella oder Sol)!'],
      ['🌟 Tutorial gemeistert!', 'Super gemacht! Du kannst weiter üben oder durch das Tor ins Abenteuer starten!']
    ];
    const [t, d] = steps[Math.min(this.step, steps.length - 1)];
    if (this.titleEl) this.titleEl.textContent = t;
    if (this.descEl) this.descEl.textContent = d;
  }

  advanceStep(next) {
    if (this.step >= next) return;
    this.step = next;
    this.updateBannerText();
    sfx.collect();
    this.game.fx.burst(this.game.playerGroup.position.clone().add(new THREE.Vector3(0, 1.4, 0)), [new THREE.Color(2.6, 2.1, 0.8), new THREE.Color(2.4, 1.0, 2.2)], 45, { speed: 5, up: 3, size: 0.35, gravity: 2 });
    if (next === 1) {
      this.speak('Super! Jetzt üben wir das Springen. Drücke die Leertaste oder den Sprungknopf rechts, um über die fünf leichten schwebenden Platten bis zum goldenen Stern zu hüpfen!');
    } else if (next === 2) {
      this.speak('Klasse gesprungen! Mit den Tasten eins bis vier wechselst du zwischen den vier Schwestern Luna, Stella, Sol und Planeta. Teste jetzt eine deiner magischen Kräfte mit E oder R!');
    } else if (next === 3) {
      this.speak('Wunderbar! Jetzt siehst du rechts den kleinen Mini-Boss. Triff ihn einfach zweimal mit deinen Kräften, zum Beispiel mit E!');
    } else if (next === 4) {
      setTimeout(() => { if (this.active) this.explainBosses(); }, 900);
    }
  }

  onAbilityCast() {
    if (this.active && this.step === 2) this.advanceStep(3);
  }

  respawnDummy(silent = false) {
    this.dummyState = { alive: true, hits: 0, maxHits: 2, hitFlash: 0 };
    if (this.dummy) {
      this.dummy.visible = true;
      this.dummy.scale.setScalar(1);
    }
    if (!silent) {
      sfx.collect();
      this.game.showToast('👑 Mini-Boss ist wieder bereit!', 2200);
    }
  }

  // Called by abilities (arrows, rings, nova) — 2 easy hits defeat the Mini-Boss!
  hitDummyAt(pos, radius) {
    if (!this.active || !this.dummy || !this.dummyState.alive) return false;
    if (this.dummyState.hitFlash > 0.12) return false;
    const dp = this.dummy.position;
    if (Math.hypot(pos.x - dp.x, pos.z - dp.z) > radius + 1.5) return false;
    this.dummyState.hits += 1;
    this.dummyState.hitFlash = 0.28;
    sfx.hit();
    this.game.showFloatingText(`Treffer ${this.dummyState.hits}/${this.dummyState.maxHits}!`, dp.clone().add(new THREE.Vector3(0, 1.8, 0)), '#ffe066');
    this.game.fx.burst(dp.clone().add(new THREE.Vector3(0, 1.1, 0)), [new THREE.Color(2.2, 1.2, 2.8), new THREE.Color(2.6, 2.1, 0.8)], 24, { speed: 4, up: 2, size: 0.3, gravity: 3 });
    if (this.dummyState.hits >= this.dummyState.maxHits) {
      this.dummyState.alive = false;
      this.dummy.visible = false;
      sfx.victory();
      this.game.fx.burst(dp.clone().add(new THREE.Vector3(0, 1.2, 0)), [new THREE.Color(2.6, 2.1, 0.8), new THREE.Color(2.6, 0.9, 2.2), new THREE.Color(0.9, 2.2, 2.8)], 90, { speed: 7, up: 4, size: 0.42, gravity: 3 });
      this.game.showFloatingText('🌟 Mini-Boss besiegt!', dp.clone().add(new THREE.Vector3(0, 1.9, 0)), '#6bff9b');
      this.advanceStep(4);
    }
    return true;
  }

  getInteraction() {
    if (!this.active) return null;
    const pp = this.game.playerGroup.position;
    if (this.guideGroup) {
      const dg = Math.hypot(pp.x - this.guideGroup.position.x, pp.z - this.guideGroup.position.z);
      if (dg < 3.6) return { dist: dg, label: '✨ Mit Nova sprechen (Bosse & Tipps)', action: () => this.explainBosses() };
    }
    const de = Math.hypot(pp.x - this.exitPos.x, pp.z - this.exitPos.z);
    if (de < 3.6) return { dist: de, label: '🚀 Ins Abenteuer starten', action: () => this.exitToGame() };
    if (this.dummy && !this.dummyState.alive) {
      const dd = Math.hypot(pp.x - this.dummy.userData.basePos.x, pp.z - this.dummy.userData.basePos.z);
      if (dd < 4.5) return { dist: dd, label: '🟣 Trainings-Gegner neu rufen', action: () => this.respawnDummy(false) };
    }
    return null;
  }

  update(delta) {
    if (!this.active) return;
    const g = this.game;
    const t = g.clock.elapsedTime;
    const pp = g.playerGroup.position;

    // Gentle bobbing on both jump pads + spinning reward star
    this.pads.forEach((p, i) => {
      const bob = Math.sin(t * 2.0 + i * 1.4) * 0.16;
      p.grp.position.y = p.baseY + bob;
      p.plat.topY = p.baseY + bob;
      if (p.star) {
        p.star.rotation.y = t * 1.8;
        p.star.position.y = 1.25 + Math.sin(t * 3) * 0.18;
      }
    });

    // Walk goal ring pulse (Step 0 -> Step 1)
    if (this.walkGoalRing) {
      this.walkGoalRing.visible = this.step === 0;
      this.walkGoalRing.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
      if (this.step === 0 && Math.hypot(pp.x - this.walkGoalPos.x, pp.z - this.walkGoalPos.z) < 2.2) {
        this.advanceStep(1);
      }
    }

    // Check Step 1 -> Step 2 (player jumped onto top 5th Obby plate!)
    if (this.step === 1) {
      const topPad = this.pads[this.pads.length - 1];
      if (Math.hypot(pp.x - topPad.x, pp.z - topPad.z) < topPad.r + 0.35 && pp.y >= topPad.baseY - 0.35) {
        this.advanceStep(2);
      }
    }

    // Animate cute bouncy practice enemy
    if (this.dummy && this.dummyState.alive) {
      const bp = this.dummy.userData.basePos;
      this.dummy.position.x = bp.x + Math.sin(t * 1.6) * 1.3;
      this.dummy.position.z = bp.z + Math.cos(t * 1.2) * 1.0;
      this.dummy.position.y = bp.y + Math.abs(Math.sin(t * 3.2)) * 0.45;
      this.dummy.rotation.y = Math.atan2(pp.x - this.dummy.position.x, pp.z - this.dummy.position.z);
      if (this.dummy.userData.face) blinkFace(this.dummy.userData.face, t);
      if (this.dummyState.hitFlash > 0) {
        this.dummyState.hitFlash = Math.max(0, this.dummyState.hitFlash - delta);
        const s = 1 + Math.sin(this.dummyState.hitFlash * 40) * 0.14;
        this.dummy.scale.set(s, 2 - s, s);
      } else {
        this.dummy.scale.setScalar(1);
      }
    }

    // Animate adorable white Guide Sister Nova floating gently, turning toward you & waving while speaking!
    if (this.guideGroup && this.guideRig) {
      const targetPos = new THREE.Vector3(pp.x + 2.6, Math.max(TUTORIAL.y + 0.25, pp.y + 0.35), pp.z - 2.2);
      this.guideGroup.position.lerp(targetPos, Math.min(1, delta * 1.4));
      this.guideGroup.position.y += Math.sin(t * 2.6) * 0.012;
      this.guideGroup.rotation.y = Math.atan2(pp.x - this.guideGroup.position.x, pp.z - this.guideGroup.position.z);
      this.guideRig.update(delta, { moving: false, grounded: false, swimming: false, velY: 0, downed: false });
      if (this.guideHalo) this.guideHalo.rotation.z = t * 1.4;
      if (this.guideTalkTimer > 0) {
        this.guideTalkTimer = Math.max(0, this.guideTalkTimer - delta);
        if (this.guideRig.arms && this.guideRig.arms[1]) {
          this.guideRig.arms[1].rotation.set(-1.9, 0, -0.45 + Math.sin(t * 10) * 0.35);
        }
      }
    }

    // Fluttering butterflies
    this.butterflies.forEach(b => {
      const a = t * 0.8 + b.ph;
      b.grp.position.set(b.cx + Math.cos(a) * 2.4, b.cy + Math.sin(t * 2.2 + b.ph) * 0.5, b.cz + Math.sin(a) * 2.4);
      const fl = Math.sin(t * 12 + b.ph) * 0.85;
      b.wL.rotation.z = -fl;
      b.wR.rotation.z = fl;
    });
  }
}
