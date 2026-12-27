// Sister abilities, projectiles and their effects. Methods are mixed into the game class (see main.js), so `this` is the game.
import * as THREE from 'three';
import { sfx, SISTERS } from './shared.js';

export const abilityMethods = {

  switchSister(idx) {
    if (idx < 0 || idx >= SISTERS.length) return;
    this.activeSisterIdx = idx;
    this.updateSisterAccessory();
    if (this.progression) this.progression.render();
    sfx.magicSkill(idx);

    const s = SISTERS[idx];
    document.getElementById('char-name').innerHTML = `${s.name} <span style="font-size:0.9rem">${s.icon}</span>`;
    document.getElementById('char-title').textContent = s.title;
    document.getElementById('char-avatar').textContent = s.icon;

    const p1Icon = document.getElementById('circle-power1-icon');
    const p1Name = document.getElementById('circle-power1-name');
    if (p1Icon && p1Name) {
      p1Icon.textContent = s.ability1.icon;
      p1Name.textContent = s.ability1.name;
    }
    const p2Icon = document.getElementById('circle-power2-icon');
    const p2Name = document.getElementById('circle-power2-name');
    if (p2Icon && p2Name) {
      p2Icon.textContent = s.ability2.icon;
      p2Name.textContent = s.ability2.name;
    }

    const btns = document.querySelectorAll('.sister-btn[data-sister]');
    btns.forEach((b, i) => {
      b.classList.toggle('active', i === idx);
    });

    this.showFloatingText(`✨ ${s.name} ausgewählt!`, this.playerGroup.position, s.accentColor);
  },


  // ==========================================
  // 7. ABILITIES
  // ==========================================
  castAbility1() {
    if (this.cooldown1 > 0 || this.isDowned) return;
    const current = SISTERS[this.activeSisterIdx];
    this.cooldown1 = current.ability1.cooldown * this.progression.cooldownMul;
    this.coop.sendCast(1);
    if (this.shrine) this.shrine.onCast(this.activeSisterIdx, 1, this.playerGroup.position);
    if (this.castle) this.castle.onCast(this.activeSisterIdx, this.playerGroup.position);
    if (this.tutorial) this.tutorial.onAbilityCast();

    if (this.activeSisterIdx === 0) {
      // Luna P1: Mondschild - hands come together, then push apart to form the shield!
      this.startAbilityAnim('luna_shield', () => {
        sfx.magicSkill(0);
        this.shieldMesh.material.opacity = 0.75;
        const lp = this.playerGroup.position;
        this.fx.ringWave(lp, new THREE.Color(0.8, 1.5, 2.4), 4.5, 0.6);
        this.fx.burst(lp.clone().setY(lp.y + 1.4), [new THREE.Color(1.0, 1.4, 2.4), new THREE.Color(2.0, 2.0, 2.4)], 36, { speed: 3.5, up: 1.2, size: 0.35 });
        const shieldSeconds = this.progression.has('luna_shield') ? 11 : 7;
        this.showFloatingText(`🌙 Mond-Schild (${shieldSeconds}s) aktiv!`, this.playerGroup.position, "#90e0ef");
        clearTimeout(this.shieldTimeout);
        this.shieldTimeout = setTimeout(() => {
          this.shieldMesh.material.opacity = 0;
        }, shieldSeconds * 1000);
      });

    } else if (this.activeSisterIdx === 1) {
      // Stella P1: Sternen-Bogen - golden bow & arrow appear in her hands, then she shoots!
      this.startAbilityAnim('stella_bow', () => {
        sfx.arrowShoot();
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.playerGroup.quaternion);
        this.showFloatingText("🏹 Sternen-Bogen!", this.playerGroup.position, "#ffe066");
        this.spawnStarArrows(this.playerGroup.position, forward, false);
      });

    } else if (this.activeSisterIdx === 2) {
      // Sol P1: Supernova - jump high up, slam down with mini earthquake shake & small flames!
      this.startAbilityAnim('sol_nova', () => {
        sfx.magicSkill(2);
        this.showFloatingText("☀️ SUPERNOVA!", this.playerGroup.position, "#ff7b00");
        this.createSupernovaParticles(this.playerGroup.position);
        this.spawnSupernovaFlames(this.playerGroup.position);
        this.camShakeTimer = 0.45;
        const novaRadius = this.progression.has('sol_nova') ? 13 : 9;
        if (novaRadius > 9) this.fx.ringWave(this.playerGroup.position, new THREE.Color(1.9, 0.9, 0.25), novaRadius, 0.7);
        this.damageInRadius(this.playerGroup.position, novaRadius, this.scaledDamage(45));
      });

    } else if (this.activeSisterIdx === 3) {
      // Planeta P1: Planeten-Ringe - grabs a glowing ring in her hand and throws it like a frisbee!
      this.startAbilityAnim('planeta_ring', () => {
        sfx.magicSkill(3);
        this.showFloatingText("🪐 Planeten-Ringe!", this.playerGroup.position, "#9d4edd");
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.playerGroup.quaternion);
        this.spawnPlanetRing(this.playerGroup.position, forward, false);
        if (this.progression.has('planeta_rings')) {
          setTimeout(() => {
            const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.playerGroup.quaternion);
            this.spawnPlanetRing(this.playerGroup.position, fwd, false);
          }, 380);
        }
      });
    }
  },


  // Stella's star arrows; remote = visual only (the caster's client does the damage)
  spawnStarArrows(origin, forward, remote) {
    forward = forward.clone().setY(0).normalize();
    const spread = !remote && this.progression.has('stella_arrows') ? 2.5 : 1.5;
    for (let i = -spread; i <= spread; i += 1.0) {
      const arrowMesh = new THREE.Group();
      const head = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.1, 0.6) })
      );
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.8, 1.6) })
      );
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.2;
      arrowMesh.add(head, shaft);

      arrowMesh.position.copy(origin).add(new THREE.Vector3(0, 1.3, 0));
      const dir = forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.18);
      arrowMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);

      this.projectiles.push({
        mesh: arrowMesh,
        dir: dir,
        speed: 0.75,
        life: 65,
        damage: remote ? 0 : this.scaledDamage(25),
        kind: 'arrow',
        remote,
        trail: new THREE.Color(2.2, 1.7, 0.5)
      });
      this.scene.add(arrowMesh);
    }
  },


  spawnPlanetRing(origin, forward, remote) {
    forward = forward.clone().setY(0).normalize();
    const ringGroup = new THREE.Group();

    const r1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.12, 8, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.8, 2.6) })
    );
    r1.rotation.x = Math.PI / 2;
    ringGroup.add(r1);

    const r2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.8, 0.08, 6, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.0, 1.8) })
    );
    r2.rotation.x = Math.PI / 2.2;
    ringGroup.add(r2);

    ringGroup.position.copy(origin).add(new THREE.Vector3(0, 1.5, 0));
    this.projectiles.push({
      mesh: ringGroup,
      dir: forward,
      speed: 0.5,
      life: 80,
      damage: remote ? 0 : this.scaledDamage(32),
      kind: 'ring',
      remote,
      pullRadius: 7,
      trail: new THREE.Color(1.4, 0.7, 2.4),
      spin: 0.12
    });
    this.scene.add(ringGroup);
  },


  castAbility2() {
    if (this.cooldown2 > 0 || this.isDowned) return;
    const current = SISTERS[this.activeSisterIdx];
    this.cooldown2 = current.ability2.cooldown * this.progression.cooldownMul;
    this.coop.sendCast(2);
    if (this.shrine) this.shrine.onCast(this.activeSisterIdx, 2, this.playerGroup.position);
    if (this.castle) this.castle.onCast(this.activeSisterIdx, this.playerGroup.position);
    if (this.tutorial) this.tutorial.onAbilityCast();

    if (this.activeSisterIdx === 0) {
      // Luna P2: Heilung - jumping 360° spin with a little magic wand appearing in her hand!
      this.startAbilityAnim('luna_heal', () => {
        sfx.heal();
        const healAmount = this.progression.has('luna_heal') ? 75 : 50;
        this.playerHP = Math.min(this.maxPlayerHP, this.playerHP + healAmount);
        this.updateHPBar();
        this.createHealParticles(this.playerGroup.position);
        this.showFloatingText(`💚 HEILUNG! +${healAmount} HP`, this.playerGroup.position, "#2ecc71");
      });

    } else if (this.activeSisterIdx === 1) {
      // Stella P2: Sternen-Beam / Dash - steps forward, then beams swiftly ahead!
      this.startAbilityAnim('stella_beam', () => {
        sfx.magicSkill(1);
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.playerGroup.quaternion);
        const dashDist = this.progression.has('stella_dash') ? 11 : 7.5;
        const steps = 6;
        const stepDist = dashDist / steps;
        const pRad = 0.42;
        const dashStart = this.playerGroup.position.clone();

        for (let s = 0; s < steps; s++) {
          const nextX = this.playerGroup.position.x + forward.x * stepDist;
          const nextZ = this.playerGroup.position.z + forward.z * stepDist;
          const curY = this.playerGroup.position.y;
          if (!this.checkWallCollision(nextX, nextZ, pRad, curY) && this.inWorldBounds(nextX, nextZ)) {
            this.playerGroup.position.x = nextX;
            this.playerGroup.position.z = nextZ;
          } else {
            break;
          }
        }

        this.showFloatingText("⚡ Sternen-Beam!", this.playerGroup.position, "#ffe066");
        const dashEnd = this.playerGroup.position;
        for (let k = 0; k < 40; k++) {
          const t = k / 40;
          const sp = new THREE.Vector3().lerpVectors(dashStart, dashEnd, t).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.4 + Math.random() * 1.4, (Math.random() - 0.5) * 0.6));
          this.fx.emit(sp, new THREE.Vector3(0, 0.4, 0), k % 2 ? new THREE.Color(2.6, 2.0, 0.5) : new THREE.Color(2.2, 2.2, 2.0), { size: 0.4, life: 0.4 + t * 0.5 });
        }
      });

    } else if (this.activeSisterIdx === 2) {
      // Sol P2: Versteinerung - folds hands, then thrusts both hands outward -> ring of small stones turns foes gray!
      this.startAbilityAnim('sol_petrify', () => {
        sfx.petrify();
        const stoneSeconds = this.progression.has('sol_stone') ? 7 : 4;
        this.petrifyEnemies(stoneSeconds);
        this.spawnStoneRing(this.playerGroup.position);
        this.fx.ringWave(this.playerGroup.position, new THREE.Color(1.4, 1.1, 0.8), 22, 1.0);
        this.showFloatingText(`🪨 VERSTEINERUNG! (${stoneSeconds}s)`, this.playerGroup.position, "#e67e22");
      });

    } else if (this.activeSisterIdx === 3) {
      // Planeta P2: Unsichtbarkeit - covers eyes with both hands, closes eyes, and slowly fades out!
      this.startAbilityAnim('planeta_invis', () => {
        sfx.invisible();
        this.fx.burst(this.playerGroup.position.clone().setY(this.playerGroup.position.y + 1.2), [new THREE.Color(1.6, 0.8, 2.6), new THREE.Color(2.2, 1.6, 2.6)], 40, { speed: 2.5, up: 1, size: 0.35, gravity: -1 });
        this.isPlayerInvisible = true;
        this.invisibleTimer = this.progression.has('planeta_veil') ? 9.0 : 5.0;
        this.showFloatingText(`👻 UNSICHTBAR! (${Math.round(this.invisibleTimer)}s)`, this.playerGroup.position, "#c77dff");
      });
    }
  },

  // ==========================================
  // 7B. BESPOKE SISTER ABILITY ANIMATIONS & PROPS
  // ==========================================
  startAbilityAnim(kind, onTrigger) {
    if (this._abilityAnim) this.finishAbilityAnim();
    const rig = this.playerRig;
    const props = [];
    const addProp = (parent, mesh) => {
      if (!parent) return;
      parent.add(mesh);
      props.push({ parent, mesh });
    };

    const durMap = {
      luna_heal: 0.78,
      luna_shield: 0.62,
      stella_beam: 0.48,
      stella_bow: 0.56,
      sol_petrify: 0.68,
      sol_nova: 0.82,
      planeta_invis: 0.85,
      planeta_ring: 0.55
    };
    const triggerAtMap = {
      luna_heal: 0.52,
      luna_shield: 0.52,
      stella_beam: 0.45,
      stella_bow: 0.58,
      sol_petrify: 0.56,
      sol_nova: 0.78,
      planeta_invis: 0.35,
      planeta_ring: 0.58
    };

    if (rig && rig.arms) {
      const lArm = rig.arms[0];
      const rArm = rig.arms[1];
      if (kind === 'luna_heal') {
        // Little glowing moon wand in Luna's right hand
        const wand = new THREE.Group();
        wand.position.set(0.05, -0.42, 0.12);
        wand.rotation.x = Math.PI / 2 - 0.3;
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.72, 6), new THREE.MeshLambertMaterial({ color: 0xe0c3fc }));
        stick.position.y = 0.32; wand.add(stick);
        const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: 0x6bff9b }));
        tip.position.y = 0.72; wand.add(tip);
        addProp(rArm, wand);
      } else if (kind === 'stella_bow') {
        // Glowing golden bow in left hand + star arrow in right hand
        const bow = new THREE.Group();
        bow.position.set(-0.04, -0.38, 0.16);
        const arc = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 6, 16, Math.PI), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
        arc.rotation.z = -Math.PI / 2;
        bow.add(arc);
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.88, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        bow.add(str);
        addProp(lArm, bow);
        const arr = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.78, 5), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
        arr.rotation.x = Math.PI / 2;
        arr.position.set(0.04, -0.38, 0.25);
        addProp(rArm, arr);
      } else if (kind === 'planeta_ring') {
        // Glowing purple-pink planet ring held in right hand like a frisbee!
        const frisbee = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.06, 8, 22), new THREE.MeshBasicMaterial({ color: 0xd896ff }));
        frisbee.rotation.x = Math.PI / 2;
        frisbee.position.set(0.18, -0.4, 0.28);
        addProp(rArm, frisbee);
      }
    }

    this._abilityAnim = {
      kind,
      t: 0,
      dur: durMap[kind] || 0.6,
      triggerAt: triggerAtMap[kind] || 0.5,
      triggered: false,
      onTrigger,
      props,
      startRotY: this.playerGroup.rotation.y,
      baseY: this.playerGroup.position.y
    };
  },

  finishAbilityAnim() {
    const a = this._abilityAnim;
    if (!a) return;
    if (!a.triggered && a.onTrigger) a.onTrigger();
    a.props.forEach(({ parent, mesh }) => parent.remove(mesh));
    if (this.playerRig && this.playerRig.eyes) {
      this.playerRig.eyes.forEach(e => { e.scale.y = 1; });
    }
    if (a.kind === 'luna_heal') {
      this.playerGroup.rotation.y = a.startRotY;
    }
    if (a.kind === 'planeta_invis' && this.isPlayerInvisible) {
      this.playerRig.setOpacity(0.22);
    }
    this._abilityAnim = null;
  },

  updateAbilityAnim(delta) {
    // Update subtle earthquake camera shake (Sol Supernova)
    if (this.camShakeTimer > 0) {
      this.camShakeTimer = Math.max(0, this.camShakeTimer - delta);
      const amp = (this.camShakeTimer / 0.45) * 0.32;
      this.camera.position.x += (Math.random() - 0.5) * amp;
      this.camera.position.y += (Math.random() - 0.5) * amp;
    }

    // Update expanding 3D stone ring & supernova flames
    if (this._fxProps && this._fxProps.length) {
      for (let i = this._fxProps.length - 1; i >= 0; i--) {
        const fx = this._fxProps[i];
        fx.t += delta;
        const u = fx.t / fx.dur;
        if (u >= 1) {
          this.scene.remove(fx.group);
          this._fxProps.splice(i, 1);
          continue;
        }
        fx.update(u, delta);
      }
    }

    const a = this._abilityAnim;
    if (!a) return;
    a.t += delta;
    const u = Math.min(1, a.t / a.dur);
    if (!a.triggered && u >= a.triggerAt) {
      a.triggered = true;
      if (a.onTrigger) a.onTrigger();
    }

    const rig = this.playerRig;
    const lArm = rig && rig.arms ? rig.arms[0] : null;
    const rArm = rig && rig.arms ? rig.arms[1] : null;

    if (a.kind === 'luna_heal') {
      // Jumping 360° spin with glowing magic wand raised!
      this.playerGroup.rotation.y = a.startRotY + u * Math.PI * 2;
      if (rig && rig.hips) rig.hips.position.y = Math.sin(u * Math.PI) * 1.15;
      if (rArm) { rArm.rotation.set(-2.2, 0, -0.45); }
      if (lArm) { lArm.rotation.set(-0.8, 0, 0.65); }
    } else if (a.kind === 'luna_shield') {
      // Form hands together in front, then push apart smoothly!
      const open = u < 0.45 ? 0 : (u - 0.45) / 0.55;
      if (lArm) lArm.rotation.set(-1.35, 0.55 - open * 1.35, -0.4 + open * 1.15);
      if (rArm) rArm.rotation.set(-1.35, -0.55 + open * 1.35, 0.4 - open * 1.15);
    } else if (a.kind === 'stella_beam') {
      // Energetic step forward then beam!
      if (rig && rig.torso) rig.torso.rotation.x = Math.sin(u * Math.PI) * 0.38;
      if (lArm) lArm.rotation.set(-1.1, 0, 0.25);
      if (rArm) rArm.rotation.set(0.65, 0, -0.25);
    } else if (a.kind === 'stella_bow') {
      // Left arm aims bow straight ahead, right arm pulls string back & releases!
      const pull = u < 0.58 ? u / 0.58 : Math.max(0, 1 - (u - 0.58) * 4);
      if (lArm) lArm.rotation.set(-1.55, 0.15, 0.1);
      if (rArm) rArm.rotation.set(-1.45, -0.35 * pull, -0.45 - pull * 0.35);
    } else if (a.kind === 'sol_petrify') {
      // Fold hands tightly together, then thrust both hands violently apart!
      if (u < 0.48) {
        const cu = u / 0.48;
        if (lArm) lArm.rotation.set(-1.3, 0.65 * cu, -0.5 * cu);
        if (rArm) rArm.rotation.set(-1.3, -0.65 * cu, 0.5 * cu);
      } else {
        const pu = (u - 0.48) / 0.52;
        if (lArm) lArm.rotation.set(-1.2, 0.65 - pu * 1.65, -0.5 + pu * 1.75);
        if (rArm) rArm.rotation.set(-1.2, -0.65 + pu * 1.65, 0.5 - pu * 1.75);
      }
    } else if (a.kind === 'sol_nova') {
      // Jump high up, then slam down onto the ground!
      const hop = Math.sin(u * Math.PI);
      if (rig && rig.hips) rig.hips.position.y = hop * 2.4;
      if (u < 0.6) {
        if (lArm) lArm.rotation.set(-2.5, 0, 0.35);
        if (rArm) rArm.rotation.set(-2.5, 0, -0.35);
      } else {
        if (lArm) lArm.rotation.set(-0.5, 0, 0.85);
        if (rArm) rArm.rotation.set(-0.5, 0, -0.85);
      }
    } else if (a.kind === 'planeta_invis') {
      // Raise both hands to cover her eyes, close her eyes, and slowly fade out!
      if (lArm) lArm.rotation.set(-2.15, 0.55, -0.42);
      if (rArm) rArm.rotation.set(-2.15, -0.55, 0.42);
      if (rig && rig.eyes) rig.eyes.forEach(e => { e.scale.y = 0.08; });
      if (rig) rig.setOpacity(1.0 - u * 0.78);
    } else if (a.kind === 'planeta_ring') {
      // Wind up sideways and flick the glowing ring forward like a frisbee!
      const swing = u < 0.55 ? -(u / 0.55) * 1.2 : -1.2 + ((u - 0.55) / 0.45) * 2.6;
      if (rArm) rArm.rotation.set(-1.35, swing, -0.35);
      if (a.triggered && a.props[0]) a.props[0].mesh.visible = false;
    }

    if (u >= 1) this.finishAbilityAnim();
  },

  spawnStoneRing(origin) {
    if (!this._fxProps) this._fxProps = [];
    const grp = new THREE.Group();
    grp.position.set(origin.x, origin.y + 0.35, origin.z);
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x95a5a6, flatShading: true });
    const stones = [];
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + (i % 3) * 0.1, 0), stoneMat);
      grp.add(st);
      stones.push({ mesh: st, ang });
    }
    this.scene.add(grp);
    this._fxProps.push({
      group: grp,
      t: 0,
      dur: 0.95,
      update: (u, dt) => {
        const rad = 1.2 + u * 18;
        stones.forEach(s => {
          s.mesh.position.set(Math.cos(s.ang) * rad, Math.sin(u * Math.PI) * 0.9, Math.sin(s.ang) * rad);
          s.mesh.rotation.x += dt * 6;
          s.mesh.rotation.y += dt * 5;
          s.mesh.scale.setScalar(1 - u * 0.45);
        });
      }
    });
  },

  spawnSupernovaFlames(origin) {
    if (!this._fxProps) this._fxProps = [];
    const grp = new THREE.Group();
    grp.position.set(origin.x, origin.y + 0.1, origin.z);
    const fMat1 = new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0.9 });
    const fMat2 = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85 });
    const flames = [];
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const dist = 1.6 + (i % 3) * 1.4;
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.15, 6), i % 2 === 0 ? fMat1 : fMat2);
      fl.position.set(Math.cos(ang) * dist, 0.55, Math.sin(ang) * dist);
      grp.add(fl);
      flames.push(fl);
    }
    this.scene.add(grp);
    this._fxProps.push({
      group: grp,
      t: 0,
      dur: 1.15,
      update: (u) => {
        flames.forEach((fl, i) => {
          const s = Math.sin(u * Math.PI) * (0.9 + Math.sin(u * 20 + i) * 0.25);
          fl.scale.set(1 - u * 0.4, Math.max(0.05, s * 1.3), 1 - u * 0.4);
          fl.position.y = 0.45 * fl.scale.y;
        });
      }
    });
  },

  tintMeshGray(root, seconds) {
    if (!root) return;
    const saved = [];
    root.traverse(obj => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach(m => {
        if (!m || !m.color) return;
        saved.push({ m, col: m.color.clone(), em: m.emissive ? m.emissive.clone() : null });
        m.color.setHex(0x8c969e);
        if (m.emissive) m.emissive.setHex(0x22262a);
      });
    });
    setTimeout(() => {
      saved.forEach(({ m, col, em }) => {
        m.color.copy(col);
        if (em && m.emissive) m.emissive.copy(em);
      });
    }, seconds * 1000);
  },


  createHealParticles(pos) {
    this.fx.ringWave(pos, new THREE.Color(0.6, 2.4, 1.2), 3, 0.7);
    this.fx.spiral(pos, [new THREE.Color(0.5, 2.4, 1.0), new THREE.Color(0.8, 2.4, 2.0), new THREE.Color(2.0, 2.4, 1.6)], 40, 0.9, 2.6);
  },


  createSupernovaParticles(pos) {
    const core = pos.clone().setY(pos.y + 1.2);
    this.fx.flash(core, new THREE.Color(2.2, 1.2, 0.35), 6.5, 0.4);
    this.fx.ringWave(pos, new THREE.Color(1.9, 0.9, 0.25), 9, 0.55);
    this.fx.ringWave(pos, new THREE.Color(1.5, 1.35, 0.9), 6, 0.4);
    this.fx.burst(core, [new THREE.Color(3.0, 1.0, 0.2), new THREE.Color(2.8, 1.8, 0.4), new THREE.Color(2.4, 2.2, 1.2)], 90, { speed: 9, up: 3, size: 0.5, life: 0.9, gravity: 5 });
  },


  damageInRadius(pos, radius, dmg) {
    if (this.bossData.alive) {
      const d = pos.distanceTo(this.bossGroup.position);
      if (d < radius + 3) {
        this.hitBoss(dmg);
      }
    }
    if (this.morvanta.hittable && pos.distanceTo(this.morvanta.hitPoint) < radius + 3.5) {
      this.morvanta.hit(dmg);
    }
    this.glaciel.areaHit(pos, radius, dmg);
    this.slimes.forEach(slime => {
      if (slime.userData.alive && pos.distanceTo(slime.position) < radius) {
        slime.userData.hp -= dmg;
        sfx.hit();
        this.showFloatingText(`-${dmg}`, slime.position, "#ff4d6d");
        if (slime.userData.hp <= 0) {
          slime.userData.alive = false;
          slime.visible = false;
          this.onSlimeKilledLocal(slime);
          this.showFloatingText("⭐ Slime besiegt!", slime.position, "#ffe066");
        }
      }
    });
    this.hitWisps(pos, radius, dmg);
    if (this.wildlife) this.wildlife.hitFoes(pos, radius, dmg);
    if (this.castle) this.castle.areaHit(pos, radius, dmg);
    if (this.tutorial) this.tutorial.hitDummyAt(pos, radius, dmg);
  },

  // Damage after the star level bonus
  scaledDamage(base) {
    return Math.round(base * this.progression.damageMul);
  },


  healPlayer(amount, from) {
    // A heal from a friend also wakes a knocked-out sister
    if (this.isDowned) {
      this.revive(Math.max(0.3, amount / this.maxPlayerHP));
      this.showFloatingText(`💚 ${from} hat dich geheilt!`, this.playerGroup.position, "#2ecc71");
      return;
    }
    this.playerHP = Math.min(this.maxPlayerHP, this.playerHP + amount);
    this.updateHPBar();
    sfx.heal();
    this.showFloatingText(`💚 +${amount} von ${from}`, this.playerGroup.position, "#2ecc71");
  },


  sfxLevelUp() {
    sfx.heal();
    sfx.collect();
  },

  // Play a sound effect from a spot in the world: quieter with distance, panned to the side it is on
  playSpatial(pos, play) {
    const cam = this.camera.position;
    const dx = pos.x - cam.x;
    const dz = pos.z - cam.z;
    const d = Math.hypot(dx, dz);
    const volume = Math.pow(Math.max(0, 1 - d / 48), 1.6);
    if (volume < 0.03) return;
    const fwd = this._sfxDir || (this._sfxDir = new THREE.Vector3());
    this.camera.getWorldDirection(fwd);
    const len = Math.hypot(fwd.x, fwd.z) || 1;
    const rightX = -fwd.z / len;
    const rightZ = fwd.x / len;
    const pan = Math.max(-1, Math.min(1, (dx * rightX + dz * rightZ) / Math.max(d, 1))) * 0.85;
    sfx.spatial(volume, pan, play);
  },

  // Remote spells: the matching sound, coming from where the friend stands
  sfxCast(si, pos) {
    this.playSpatial(pos, () => {
      if (si === -1) sfx.heal();
      else if (si === 1) sfx.arrowShoot();
      else sfx.magicSkill(si);
    });
  },


  updateProjectiles() {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.mesh.position.addScaledVector(p.dir, p.speed);
      p.life--;
      if (p.spin) p.mesh.rotation.y += p.spin;
      if (p.trail) {
        for (let k = 0; k < 2; k++) {
          const jitter = new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3);
          this.fx.emit(p.mesh.position.clone().add(jitter), jitter.multiplyScalar(0.5), p.trail, { size: 0.32, life: 0.35 });
        }
      }

      if (!p.remote && this.glaciel.tryHit(p.mesh.position, p.damage)) {
        this.fx.flash(p.mesh.position, p.trail || new THREE.Color(2, 2, 2), 3, 0.25);
        this.fx.burst(p.mesh.position, [p.trail || new THREE.Color(2, 2, 2), new THREE.Color(1.4, 2.4, 3.0)], 20, { speed: 4, up: 1.5, size: 0.35 });
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (!p.remote && this.castle && this.castle.tryHit(p.mesh.position, p.damage)) {
        this.fx.flash(p.mesh.position, p.trail || new THREE.Color(2, 2, 2), 3, 0.25);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (!p.remote && this.tutorial && this.tutorial.hitDummyAt(p.mesh.position, 1.2, p.damage)) {
        this.fx.flash(p.mesh.position, p.trail || new THREE.Color(2, 2, 2), 3, 0.25);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (!p.remote && this.morvanta.hittable && p.mesh.position.distanceTo(this.morvanta.hitPoint) < 4.6) {
        this.fx.flash(p.mesh.position, p.trail || new THREE.Color(2, 2, 2), 3, 0.25);
        this.fx.burst(p.mesh.position, [p.trail || new THREE.Color(2, 2, 2), new THREE.Color(2.2, 2.2, 2.2)], 22, { speed: 4, up: 1.5, size: 0.35 });
        this.morvanta.hit(p.damage);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (!p.remote && this.bossData.alive && p.mesh.position.distanceTo(this.bossGroup.position) < 3.8) {
        this.fx.flash(p.mesh.position, p.trail || new THREE.Color(2, 2, 2), 3, 0.25);
        this.fx.burst(p.mesh.position, [p.trail || new THREE.Color(2, 2, 2), new THREE.Color(2.2, 2.2, 2.2)], 22, { speed: 4, up: 1.5, size: 0.35 });
        this.hitBoss(p.damage);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (!p.remote) this.slimes.forEach(slime => {
        if (slime.userData.alive && p.mesh.position.distanceTo(slime.position) < 1.6) {
          slime.userData.hp -= p.damage;
          this.showFloatingText(`-${p.damage}`, slime.position, "#ffd166");
          this.fx.burst(p.mesh.position, [p.trail || new THREE.Color(2, 2, 2)], 10, { speed: 3, up: 1, size: 0.3 });
          if (slime.userData.hp <= 0) {
            slime.userData.alive = false;
            slime.visible = false;
            this.onSlimeKilledLocal(slime);
            this.fx.burst(slime.position.clone().setY(slime.position.y + 0.7), [new THREE.Color(0.6, 2.4, 1.0), new THREE.Color(1.8, 2.4, 1.4)], 40, { speed: 4, up: 2, size: 0.4 });
            this.fx.ringWave(slime.position, new THREE.Color(0.6, 2.2, 1.0), 3, 0.5);
          }
        }
      });

      if (!p.remote && (this.hitWisps(p.mesh.position, 1.5, p.damage) || (this.wildlife && this.wildlife.hitFoes(p.mesh.position, 1.0, p.damage)))) {
        this.fx.flash(p.mesh.position, p.trail || new THREE.Color(2, 2, 2), 2, 0.2);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      if (pt.gravity) pt.vel.y -= pt.gravity;
      pt.mesh.position.add(pt.vel);
      pt.life--;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }
  }
};
