// ==========================================
// ARENA LOCK: walk into a boss arena while the boss lives and a glowing wall seals it -
// you can only leave once the boss is beaten (or if you are knocked out and wake up at the start).
// The bosses are kept inside their arena as well (see clampToArena).
// Every arena gets the same magic: a turning rune ring on the ground, an aurora wall with
// rising light streaks and glowing glyphs that circle above it while the boss is awake.
// Emergency exit: at the wall press F twice - you are outside, but the boss heals up again
// (unless a friend is still fighting inside).
// ==========================================
import * as THREE from 'three';
import { sfx } from './game/shared.js';
import { FOREST_ARENA } from './forest.js';
import { CASTLE } from './castle.js';

export const VORTOX_ARENA = { x: 32, z: 30, r: 19 };
const GLYPHS = ['✦', '☾', '✧', '☀', '❄', '✶', '◈', '❋'];

function runeRingTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.0)';
  ctx.fillRect(0, 0, 1024, 64);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(1024, 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 58); ctx.lineTo(1024, 58); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '38px "Segoe UI Symbol", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 24; i++) ctx.fillText(GLYPHS[i % GLYPHS.length], i * (1024 / 24) + 21, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function glyphTexture(ch) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = '40px "Segoe UI Symbol", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ch, 32, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Ring strip in the ground plane whose UVs run around the circle (u) and across the band (v)
function ringStrip(r0, r1, segments = 96) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * r0, 0, sa * r0, ca * r1, 0, sa * r1);
    uv.push(i / segments * 3, 0, i / segments * 3, 1);
    if (i < segments) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

function wallMaterial(color) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color).multiplyScalar(1.4) }, uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uColor; uniform float uTime; uniform float uOpacity; varying vec2 vUv;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        float u = vUv.x * 80.0;
        float lane = floor(u);
        float speed = 0.25 + hash(lane) * 0.5;
        float streak = fract(vUv.y * 0.8 - uTime * speed + hash(lane + 7.0));
        float beam = smoothstep(0.0, 0.15, streak) * (1.0 - smoothstep(0.15, 0.55, streak));
        float edge = smoothstep(0.5, 0.0, abs(fract(u) - 0.5) - 0.2);
        float fade = (1.0 - vUv.y) * (0.35 + 0.65 * smoothstep(0.0, 0.1, vUv.y));
        float wave = 0.55 + 0.45 * sin(vUv.x * 40.0 + uTime * 1.5);
        float a = (0.35 * wave + beam * edge * 1.4) * fade * uOpacity;
        gl_FragColor = vec4(uColor * (0.8 + beam), a);
      }`
  });
  m.userData.noNightGlow = true;
  return m;
}

export class ArenaLock {
  constructor(game) {
    this.game = game;
    this.locked = null;
    this.promptArena = null;
    this.declineUntil = 0;
    const g = game;
    this.arenas = [
      {
        name: 'Vortox', icon: '👾', x: VORTOX_ARENA.x, z: VORTOX_ARENA.z, r: VORTOX_ARENA.r, color: 0x7fe0ff, active: () => g.bossData.alive,
        heal: () => { g.bossData.hp = g.bossData.maxHp; g.updateBossBar(); }
      },
      {
        name: 'Morvanta', icon: '🦋', x: FOREST_ARENA.x, z: FOREST_ARENA.z, r: FOREST_ARENA.r, color: 0xff7ee3, world: 'forest', active: () => g.morvanta.d.alive && g.morvanta.d.awake,
        heal: () => { g.morvanta.d.hp = g.morvanta.d.maxHp; }
      },
      {
        name: 'Glaciel', icon: '❄️', x: g.glaciel.center.x, z: g.glaciel.center.z, r: 14, color: 0x9fe8ff, active: () => g.glaciel.d.alive && g.glaciel.d.awake,
        heal: () => { const d = g.glaciel.d; d.hp = d.maxHp; d.cr = this.glacielCrystals.slice(); }
      },
      {
        name: 'Umbra', icon: '🏰', x: CASTLE.x, z: CASTLE.z, r: 20, color: 0xffd36e, world: 'castle', active: () => g.castle && g.castle.d.alive && g.castle.d.awake,
        heal: () => { const d = g.castle.d; d.hp = d.maxHp; d.seals = [0, 0, 0, 0]; }
      }
    ];
    this.glacielCrystals = g.glaciel.d.cr.slice();
    this.exitArmed = 0;
    this.buildPromptUI();
    const ringTex = runeRingTexture();
    this.arenas.forEach(a => {
      const y = g.getTerrainHeight(a.x, a.z);
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(a.r, a.r, 8, 96, 1, true), wallMaterial(a.color));
      wall.position.set(a.x, y + 3.7, a.z);
      wall.visible = false;
      g.scene.add(wall);
      a.wall = wall;
      // turning rune ring on the ground along the wall
      const ringMat = new THREE.MeshBasicMaterial({ map: ringTex, color: new THREE.Color(a.color).multiplyScalar(1.5), transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
      ringMat.userData.noNightGlow = true;
      const ring = new THREE.Mesh(ringStrip(a.r - 1.8, a.r + 0.2), ringMat);
      ring.position.set(a.x, y + 0.1, a.z);
      g.scene.add(ring);
      a.ring = ring;
      // glyphs circling above the wall
      a.glyphs = GLYPHS.map((ch, i) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyphTexture(ch), color: new THREE.Color(a.color).multiplyScalar(1.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        s.material.userData.noNightGlow = true;
        s.scale.setScalar(1.6);
        s.userData.a = (i / GLYPHS.length) * Math.PI * 2;
        s.visible = false;
        g.scene.add(s);
        return s;
      });
      a.y = y;
    });
  }

  get promptOpen() {
    return !!this.promptArena;
  }

  // ---------- Arena entry confirmation modal ----------
  buildPromptUI() {
    const modal = document.createElement('div');
    modal.id = 'arena-prompt-modal';
    modal.className = 'arena-prompt-modal';
    modal.innerHTML =
      '<div class="arena-prompt-card clickable">' +
      '  <div class="arena-prompt-ring"><span class="arena-prompt-icon" id="arena-prompt-icon">⚔️</span></div>' +
      '  <h2 class="arena-prompt-title" id="arena-prompt-title">Bosskampf starten?</h2>' +
      '  <p class="arena-prompt-text" id="arena-prompt-text">Möchtest du die Arena betreten und den Kampf beginnen?</p>' +
      '  <div class="arena-prompt-actions">' +
      '    <button type="button" class="arena-btn arena-btn-yes clickable" id="arena-btn-yes">⚔️ Ja, Kampf starten</button>' +
      '    <button type="button" class="arena-btn arena-btn-no clickable" id="arena-btn-no">🛡️ Nein, draußen bleiben</button>' +
      '  </div>' +
      '</div>';
    document.body.appendChild(modal);
    this.promptModal = modal;
    this.promptIcon = modal.querySelector('#arena-prompt-icon');
    this.promptTitle = modal.querySelector('#arena-prompt-title');
    this.promptText = modal.querySelector('#arena-prompt-text');
    modal.querySelector('#arena-btn-yes').addEventListener('click', () => this.acceptFight());
    modal.querySelector('#arena-btn-no').addEventListener('click', () => this.declineFight());
    window.addEventListener('keydown', (e) => {
      if (!this.promptArena) return;
      if (e.code === 'Escape') this.declineFight();
      else if (e.code === 'Enter') this.acceptFight();
    });
  }

  showPrompt(a) {
    const g = this.game;
    this.promptArena = a;
    if (g.moveVel) g.moveVel.set(0, 0, 0);
    if (g.joystickDelta) { g.joystickDelta.x = 0; g.joystickDelta.y = 0; }
    this.promptIcon.textContent = a.icon || '⚔️';
    this.promptTitle.textContent = `Kampf gegen ${a.name}?`;
    this.promptText.textContent = `Möchtest du die Arena von ${a.name} betreten und den Kampf starten?`;
    this.promptModal.classList.add('open');
    g.fx.ringWave(g.playerGroup.position.clone(), new THREE.Color(a.color).multiplyScalar(1.5), 3.2, 0.5);
    sfx.magicSkill(1);
  }

  acceptFight() {
    const a = this.promptArena;
    if (!a) return;
    const g = this.game;
    this.promptArena = null;
    this.promptModal.classList.remove('open');

    // Teleport player cleanly inside the arena
    const pp = g.playerGroup.position;
    const dx = pp.x - a.x;
    const dz = pp.z - a.z;
    const d = Math.max(0.01, Math.hypot(dx, dz));
    const nx = dx / d;
    const nz = dz / d;
    const tx = a.x + nx * Math.max(3, a.r - 3.6);
    const tz = a.z + nz * Math.max(3, a.r - 3.6);
    const ty = g.getTerrainHeight(tx, tz);
    pp.set(tx, ty, tz);
    g.playerVelY = 0;
    if (g.moveVel) g.moveVel.set(0, 0, 0);
    // Face towards the center of the arena
    g.playerGroup.rotation.y = Math.atan2(a.x - tx, a.z - tz);

    this.locked = a;
    const col = new THREE.Color(a.color).multiplyScalar(1.7);
    g.fx.ringWave(pp.clone(), col, 5.5, 0.7);
    g.fx.burst(pp.clone().setY(pp.y + 1.1), [col, new THREE.Color(2.4, 2.2, 1.4)], 36, { speed: 4.5, up: 3.5, size: 0.4, gravity: 2.5 });
    sfx.bossSpin();
    g.showToast(`⚔️ Kampf gegen ${a.name} gestartet! Die Arena ist versiegelt.`, 4500);
  }

  declineFight() {
    const a = this.promptArena;
    if (!a) return;
    const g = this.game;
    this.promptArena = null;
    this.promptModal.classList.remove('open');
    this.declineUntil = performance.now() + 2200;

    // Gently push player outside the ring so they stay out of the arena
    const pp = g.playerGroup.position;
    const dx = pp.x - a.x;
    const dz = pp.z - a.z;
    const d = Math.max(0.01, Math.hypot(dx, dz));
    const nx = dx / d;
    const nz = dz / d;
    const ox = a.x + nx * (a.r + 2.4);
    const oz = a.z + nz * (a.r + 2.4);
    pp.set(ox, g.getTerrainHeight(ox, oz), oz);
    if (g.moveVel) g.moveVel.set(0, 0, 0);
    g.showToast(`🛡️ Du bleibst außerhalb der Arena von ${a.name}.`, 2500);
  }

  // Keep a boss (or anything) inside an arena
  static clamp(pos, cx, cz, r) {
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const d = Math.hypot(dx, dz);
    if (d > r) {
      pos.x = cx + (dx / d) * r;
      pos.z = cz + (dz / d) * r;
    }
  }

  // ---------- Emergency exit ----------
  getInteraction() {
    const a = this.locked;
    if (!a || this.game.isDowned) return null;
    const pp = this.game.playerGroup.position;
    const d = Math.hypot(pp.x - a.x, pp.z - a.z);
    if (d < a.r - 3.2) return null;
    const armed = performance.now() - this.exitArmed < 4000;
    return { dist: 0.5, label: armed ? '🚪 Nochmal F: Arena wirklich verlassen' : '🚪 Arena verlassen (2× F)', action: () => this.tryExit(a) };
  }

  tryExit(a) {
    const g = this.game;
    if (performance.now() - this.exitArmed > 4000) {
      this.exitArmed = performance.now();
      g.showToast(`🚪 Noch einmal F, um die Arena zu verlassen. ${a.name} heilt sich dann wieder ganz!`, 4000);
      return;
    }
    this.exitArmed = 0;
    const pp = g.playerGroup.position;
    const d = Math.max(0.01, Math.hypot(pp.x - a.x, pp.z - a.z));
    const nx = (pp.x - a.x) / d;
    const nz = (pp.z - a.z) / d;
    const x = a.x + nx * (a.r + 2.5);
    const z = a.z + nz * (a.r + 2.5);
    pp.set(x, g.getTerrainHeight(x, z), z);
    g.playerVelY = 0;
    if (g.moveVel) g.moveVel.set(0, 0, 0);
    this.locked = null;
    // the boss only recovers if nobody else is still fighting in there (the host decides)
    const friendInside = g.remotes.list.some(r => r.hasState && Math.hypot(r.group.position.x - a.x, r.group.position.z - a.z) < a.r);
    if (!friendInside && g.coop.isHost) a.heal();
    g.fx.ringWave(pp.clone(), new THREE.Color(a.color).multiplyScalar(1.6), 4, 0.6);
    sfx.magicSkill(3);
    g.showToast(friendInside ? `🚪 Du bist draußen – deine Freundinnen kämpfen weiter gegen ${a.name}!` : `🚪 Du bist draußen. ${a.name} hat sich wieder ganz erholt.`, 4500);
  }

  update(delta) {
    const g = this.game;
    const pp = g.playerGroup.position;
    const t = g.clock.elapsedTime;
    const cx = g.camera.position.x;
    const world = cx > 300 ? 'forest' : cx < -300 ? 'castle' : 'valley';
    this.arenas.forEach(a => {
      const active = a.active();
      const d = Math.hypot(pp.x - a.x, pp.z - a.z);
      const sameWorld = (a.world || 'valley') === world;
      const near = active && d < a.r + 18;
      const isLocked = this.locked === a;
      a.wall.visible = sameWorld && (near || isLocked);
      if (a.wall.visible) {
        const u = a.wall.material.uniforms;
        u.uTime.value = t;
        u.uOpacity.value = (isLocked ? 1 : 0.45) + Math.sin(t * 3) * 0.08;
      }
      // the rune ring always marks the arena; it shines brighter while the boss is awake
      a.ring.visible = sameWorld && d < a.r + 70;
      if (a.ring.visible) {
        a.ring.rotation.y += delta * (active ? 0.25 : 0.06);
        a.ring.material.opacity = active ? 0.75 + Math.sin(t * 4) * 0.15 : 0.3;
      }
      const glyphsOn = sameWorld && active && d < a.r + 40;
      a.glyphs.forEach((s, i) => {
        s.visible = glyphsOn;
        if (!glyphsOn) return;
        const ang = s.userData.a + t * 0.35;
        s.position.set(a.x + Math.cos(ang) * a.r, a.y + 6.5 + Math.sin(t * 2 + i) * 0.6, a.z + Math.sin(ang) * a.r);
      });

      if (!this.locked && active && sameWorld && !g.isDowned) {
        // Outer barrier: player cannot walk into the arena without confirming
        if (d < a.r + 0.6) {
          const dd = Math.max(0.01, d);
          const nx = (pp.x - a.x) / dd;
          const nz = (pp.z - a.z) / dd;
          const bx = a.x + nx * (a.r + 0.6);
          const bz = a.z + nz * (a.r + 0.6);
          pp.x = bx;
          pp.z = bz;
          if (g.moveVel) {
            const inward = g.moveVel.x * nx + g.moveVel.z * nz;
            if (inward < 0) { g.moveVel.x -= nx * inward; g.moveVel.z -= nz * inward; }
          }
        }
        // Touching the glowing ring opens the confirmation prompt
        if (d < a.r + 0.9 && !this.promptArena && performance.now() > this.declineUntil) {
          this.showPrompt(a);
        }
      }
    });

    const a = this.locked;
    if (!a) return;
    const d = Math.hypot(pp.x - a.x, pp.z - a.z);
    if (!a.active()) {
      this.locked = null;
      g.showToast(`🔓 ${a.name} ist besiegt – die Arena ist wieder offen!`, 4000);
      return;
    }
    // Teleported away (knocked out and woke up at the start): the seal lets go
    if (d > a.r + 4) {
      this.locked = null;
      return;
    }
    if (d > a.r - 0.8) {
      ArenaLock.clamp(pp, a.x, a.z, a.r - 0.8);
      if (g.moveVel) {
        const nx = (pp.x - a.x) / d;
        const nz = (pp.z - a.z) / d;
        const out = g.moveVel.x * nx + g.moveVel.z * nz;
        if (out > 0) { g.moveVel.x -= nx * out; g.moveVel.z -= nz * out; }
      }
    }
  }
}
