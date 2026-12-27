import * as THREE from 'three';
import { Heightfield, waterQuery } from './landscape.js';
import { applyCelShading } from './atmosphere.js';
import { DayNightCycle } from './daynight.js';
import { QuestSystem, QUEST_DEFS } from './quests.js';
import { Compass } from './compass.js';
import { PerformanceGovernor, PERF_TIERS } from './perf.js';
import { RemotePlayers } from './remote.js';
import { CoopSession } from './coop.js';
import { Progression } from './progression.js';
import { StarGate } from './stargate.js';
import { Morvanta } from './morvanta.js';
import { ElementShrine } from './shrine.js';
import { Glaciel } from './glaciel.js';
import { Collectibles } from './collectibles.js';
import { WeatherSystem } from './weather.js';
import { SaveGame } from './savegame.js';
import { Inventory } from './inventory.js';
import { Interactions } from './interactions.js';
import { startIntroPortrait } from './intro.js';
import { SnowBiome } from './snowbiome.js';
import { ArenaLock } from './arenas.js';
import { Market } from './market.js';
import { RiverFish } from './riverfish.js';
import { toolMethods } from './game/tools.js';
import { Houses } from './houses.js';
import { Npcs } from './npcs.js';
import { EnchantedForest, forestHeight, FOREST } from './forest.js';
import { findFlatSpot } from './spots.js';
import { Wildlife } from './wildlife.js';
import { Challenges } from './challenges.js';
import { Pet } from './pet.js';
import { StarCastle, castleHeight, CASTLE } from './castle.js';
import { WinterLand, winterHeight, WINTER, WINTER_PASS, inWinterArea, inWinterPass, inMineArea } from './winterland.js';
import { SakuraMountain, SAKURA_MOUNTAIN } from './sakuramountain.js';
import { SakuraShops } from './sakurashops.js';
import { SakuraEstate, inSakuraEstate, sakuraEstateHeight } from './sakuraestate.js';
import { BlueHouseInterior, findInteriorAt, inBlueHouse, blueHouseHeight } from './bluehouse.js';
import { TutorialIsland, TUTORIAL, inTutorialArea, tutorialHeight } from './tutorial.js';
import { WorldMap } from './worldmap.js';
import { PhotoMode } from './photomode.js';
import { WORLD_SEED, mulberry32, sfx } from './game/shared.js';
import { worldTerrainMethods } from './game/world-terrain.js';
import { worldPropsMethods } from './game/world-props.js';
import { creatureMethods } from './game/creatures.js';
import { bossMethods } from './game/boss.js';
import { abilityMethods } from './game/abilities.js';
import { playerMethods } from './game/player.js';
import { uiMethods } from './game/ui.js';
import { downedMethods } from './game/downed.js';
import { enemyMethods } from './game/enemies.js';

applyCelShading();

// ==========================================
// MAIN GAME APPLICATION
// ==========================================
class GalaxySistersGame {
  constructor() {
    this.activeSisterIdx = 0;
    this.playerHP = 100;
    this.maxPlayerHP = 100;
    this.cooldown1 = 0;
    this.cooldown2 = 0;
    this.isPlayerInvisible = false;
    this.invisibleTimer = 0;
    
    // Physics, Clock & Responsiveness
    this.clock = new THREE.Clock();
    this.keys = {};
    this.playerVelY = 0;
    this.isGrounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.projectiles = [];
    this.particles = [];
    this.treePetalsData = [];
    this.treeCanopies = [];
    this.runningParticles = [];
    this.clouds = [];
    this.bees = [];
    this.butterflies = [];
    this.lavenderStems = [];
    this.joystickDelta = { x: 0, y: 0 };
    
    // Interactive Objects in World
    this.platforms = [];
    this.colliders = [];
    this.slimes = [];
    this.creatures = [];
    this.prevPlayerPos = null;
    this.bridgeFootprints = [];
    this.waterSurfaces = [];
    this.starBridgePlates = [];
    this.koiFish = [];
    this.isSwimming = false;
    this.waterSpeedFactor = 1;
    this.swimHintShown = false;
    this.isTouch = document.documentElement.classList.contains('touch');
    this.graphicsMode = this.loadGraphicsMode();
    this.perfTier = this.startTier();
    this.graphicsQuality = PERF_TIERS[this.perfTier].bloom ? 'high' : 'low';
    this.renderScale = PERF_TIERS[this.perfTier].scale;
    this.perf = new PerformanceGovernor(() => this.perfTier, (tier, fps) => this.onAutoTierDown(tier, fps));
    this.perf.enabled = this.graphicsMode === 'auto';

    // Landscape heightfield: noise mountains + carved river, matches the terrain mesh exactly
    this.heightfield = new Heightfield(250, 360);

    // Build the world with a seeded Math.random, then restore real randomness for gameplay
    const nativeRandom = Math.random;
    Math.random = mulberry32(WORLD_SEED);
    try {
      this.initScene();
      this.buildWorld();
      this.createPlayerMesh();
      this.createBossVortox();
      this.buildWorldQuests();
    } finally {
      Math.random = nativeRandom;
    }

    // Co-op: other sisters and the session that syncs them (inactive until someone joins a room)
    this.remotes = new RemotePlayers(this);
    this.coop = new CoopSession(this);

    // Star level, XP and unlockable outfits; knocked-out state; enemies and loot
    this.progression = new Progression(this);
    this.isDowned = false;
    this.downedTimer = 0;
    this.reviveProgress = 0;
    this.initEnemies();
    this.isGrabbed = false;
    this.applyQuestRewards(false);

    // Co-op puzzle and the second boss (positions are found deterministically, so all players agree)
    this.stargate = new StarGate(this);
    this.morvanta = new Morvanta(this);
    // the building land sits where Morvanta used to sleep before she moved into the enchanted forest
    this.buildArea = findFlatSpot(this, { target: { x: -55, z: -50 }, radius: 18, avoid: [{ x: this.stargate.center.x, z: this.stargate.center.z, r: 16 }] });
    const taken = [
      { x: this.stargate.center.x, z: this.stargate.center.z, r: 15 },
      { x: this.buildArea.x, z: this.buildArea.z, r: 18 }
    ];
    this.shrine = new ElementShrine(this, taken);
    taken.push({ x: this.shrine.center.x, z: this.shrine.center.z, r: 15 });
    this.glaciel = new Glaciel(this, taken);
    taken.push({ x: this.glaciel.center.x, z: this.glaciel.center.z, r: 16 });
    this.market = new Market(this, taken);
    taken.push({ x: this.market.center.x, z: this.market.center.z, r: 11 });
    this.houses = new Houses(this, taken, this.buildArea);
    taken.length = 0;
    taken.push(...this.houses.taken);
    this.weather = new WeatherSystem(this);
    this.slowTimer = 0;
    this.collectibles = new Collectibles(this, taken.map(t => ({ x: t.x, z: t.z, r: t.r + 3 })));

    // Snow biome decorations and sealed boss arenas
    this.snowBiome = new SnowBiome(this);
    this.arenaLock = new ArenaLock(this);

    // Bag with food, materials and star coins; one interact key for everything nearby
    this.inventory = new Inventory(this);
    this.interactions = new Interactions(this);
    this.interactions.register(() => {
      const t = this.nearestAppleTree();
      return t ? { dist: t.dist, label: '🍎 Apfel pflücken', action: () => this.pickApple(t.tree) } : null;
    });
    this.interactions.register(() => this.collectibles.getInteraction());
    this.interactions.register(() => this.market.getInteraction());
    this.interactions.register(() => this.houses.getInteraction());
    this.interactions.register(() => this.arenaLock.getInteraction());
    this.npcs = new Npcs(this);
    this.interactions.register(() => this.npcs.getInteraction());
    // the third world: unlocked when every quest is done
    this.forest = new EnchantedForest(this, taken);
    this.interactions.register(() => this.forest.getInteraction());
    this.riverFish = new RiverFish(this);
    this.frostWard = 0;
    // animals in the snow and the forest (plus the prickly Dornwichtel), obbys and harder puzzles
    this.wildlife = new Wildlife(this);
    this.interactions.register(() => this.wildlife.getInteraction());
    this.pet = new Pet(this);
    this.wildlife.refreshTamed();
    this.interactions.register(() => this.pet.getInteraction());
    this.challenges = new Challenges(this);
    this.interactions.register(() => this.challenges.getInteraction());
    // the fourth world: the star castle (portal in the forest after Morvanta)
    this.castle = new StarCastle(this);
    this.interactions.register(() => this.castle.getInteraction());
    // Vast open snow region behind the northern mountains (with big mine cave & minecart)
    this.winterLand = new WinterLand(this);
    this.interactions.register(() => this.winterLand.getInteraction());
    // Towering southern Sakura (Cherry Blossom) Mountain with white-pink suspension bridge & 6-shop summit market
    this.sakuraMountain = new SakuraMountain(this);
    this.sakuraShops = new SakuraShops(this);
    this.interactions.register(() => this.sakuraShops.getInteraction());
    // Flat building estate behind Sakura Mountain: wall + gate, large Sternenvilla plot & 2 rare flowerbed plots
    this.sakuraEstate = new SakuraEstate(this);
    this.interactions.register(() => this.sakuraEstate.getInteraction());
    // Two-story Blue House & Pink House swinging doors + separate spacious 4-room interior maps
    this.blueHouse = new BlueHouseInterior(this);
    this.interactions.register(() => this.blueHouse.getInteraction());
    // Interactive animated Tutorial practice island (launched from main menu)
    this.tutorial = new TutorialIsland(this);
    this.interactions.register(() => this.tutorial.getInteraction());
    this.worldMap = new WorldMap(this);
    this.photo = new PhotoMode(this);

    // Day & night: sun/moon arc, palettes, night glow, fireflies
    this.dayNight = new DayNightCycle(this, {
      dayLength: 480,
      start: 0.1,
      onNightfall: () => {
        this.showFloatingText('🌙 Die Nacht bricht an …', this.playerGroup.position, '#b8c4ff');
        sfx.nightfall();
      },
      onSunrise: () => {
        this.showFloatingText('☀️ Guten Morgen!', this.playerGroup.position, '#ffd166');
        sfx.sunrise();
      }
    });

    // Compass with open quest goals (and the boss while he is alive)
    this.compass = new Compass(this, () => {
      if (this.castle && this.castle.inCastle) return this.castle.getTargets();
      if (this.forest && this.forest.inForest) return [...this.forest.getTargets(), ...this.challenges.getTargets(true), ...this.castle.getPortalTargets()];
      const targets = this.quests.getTargets();
      if (this.bossData && this.bossData.alive) {
        targets.push({ id: 'boss', icon: '👾', label: 'Vortox', x: this.bossGroup.position.x, z: this.bossGroup.position.z });
      }
      targets.push(...this.stargate.getTargets(), ...this.shrine.getTargets(), ...this.glaciel.getTargets(), ...this.challenges.getTargets(false), ...this.coop.getCompassTargets());
      return targets;
    });

    // Camera: follows behind while walking unless the player is turning it (can be switched off)
    try { this.camFollow = localStorage.getItem('gs-camfollow') !== 'off'; } catch (e) { this.camFollow = true; }
    this.camDragging = false;
    this.lastCamInput = 0;
    this.controls.addEventListener('start', () => { this.camDragging = true; this.lastCamInput = performance.now(); });
    this.controls.addEventListener('end', () => { this.camDragging = false; this.lastCamInput = performance.now(); });

    this.setupUI();
    this.setupEvents();
    this.setupRobloxControls();

    // Saved world progress (boss defeats, gate, shrine, position ...)
    this.saveGame = new SaveGame(this);
    this.saveGame.restore();
    this.animate();
  }


  // ==========================================
  // 3.0 TERRAIN ELEVATION
  // Precomputed heightfield (see landscape.js) - physics, flora and mesh share it
  // ==========================================
  getTerrainHeight(x, z) {
    if (x > 300) return forestHeight(x, z); // the enchanted forest lies far to the east
    if (x < -300) return castleHeight(x, z); // the star castle floats far to the west
    if (inWinterArea(x, z)) return winterHeight(x, z); // vast snow region behind the northern mountains
    if (inTutorialArea(x, z)) return tutorialHeight(); // animated floating tutorial island
    if (inBlueHouse(x, z)) return blueHouseHeight(); // separate spacious 2-story interiors for Blue & Pink houses
    if (inSakuraEstate(x, z)) return sakuraEstateHeight(); // flat building estate behind Sakura Mountain
    return this.heightfield.height(x, z);
  }

  // Walkable area: the valley, the snow region behind the mountains, or the other worlds
  inWorldBounds(x, z) {
    if (x > 300) return Math.hypot(x - FOREST.x, z - FOREST.z) < FOREST.r + 2;
    if (x < -300) return Math.hypot(x - CASTLE.x, z - CASTLE.z) < CASTLE.r - 1;
    if (inMineArea(x, z)) return true;
    if (inWinterArea(x, z)) return Math.hypot(x - WINTER.x, z - WINTER.z) <= WINTER.r - 2 || inWinterPass(x, z);
    if (inWinterPass(x, z)) return true;
    if (inTutorialArea(x, z)) return true;
    if (inBlueHouse(x, z)) return true;
    if (inSakuraEstate(x, z)) return true;
    if (Math.hypot(x - SAKURA_MOUNTAIN.x, z - SAKURA_MOUNTAIN.z) <= 23) return true;
    return Math.abs(x) <= 96 && Math.abs(z) <= 96;
  }

  clampToWorld(pos) {
    if (pos.x > 300) {
      const dx = pos.x - FOREST.x;
      const dz = pos.z - FOREST.z;
      const d = Math.hypot(dx, dz);
      const r = FOREST.r + 2;
      if (d > r) { pos.x = FOREST.x + (dx / d) * r; pos.z = FOREST.z + (dz / d) * r; }
      return;
    }
    if (pos.x < -300) {
      const dx = pos.x - CASTLE.x;
      const dz = pos.z - CASTLE.z;
      const d = Math.hypot(dx, dz);
      const r = CASTLE.r - 1;
      if (d > r) { pos.x = CASTLE.x + (dx / d) * r; pos.z = CASTLE.z + (dz / d) * r; }
      return;
    }
    if (inMineArea(pos.x, pos.z)) return;
    if (inTutorialArea(pos.x, pos.z)) {
      const dx = pos.x - TUTORIAL.x;
      const dz = pos.z - TUTORIAL.z;
      const d = Math.hypot(dx, dz);
      const r = TUTORIAL.r - 1.2;
      if (d > r) { pos.x = TUTORIAL.x + (dx / d) * r; pos.z = TUTORIAL.z + (dz / d) * r; }
      return;
    }
    const interior = findInteriorAt(pos.x, pos.z);
    if (interior) {
      pos.x = Math.max(interior.x - interior.halfW + 0.7, Math.min(interior.x + interior.halfW - 0.7, pos.x));
      pos.z = Math.max(interior.z - interior.halfD + 0.7, Math.min(interior.z + interior.halfD - 0.7, pos.z));
      return;
    }
    if (inWinterArea(pos.x, pos.z)) {
      if (inWinterPass(pos.x, pos.z)) return;
      const dx = pos.x - WINTER.x;
      const dz = pos.z - WINTER.z;
      const d = Math.hypot(dx, dz);
      const r = WINTER.r - 3;
      if (d > r) { pos.x = WINTER.x + (dx / d) * r; pos.z = WINTER.z + (dz / d) * r; }
      return;
    }
    if (inWinterPass(pos.x, pos.z)) return;
    if (pos.z > 100) {
      if (pos.z <= 107.5 && Math.hypot(pos.x - SAKURA_MOUNTAIN.x, pos.z - SAKURA_MOUNTAIN.z) <= 23) return;
      pos.x = Math.max(-39, Math.min(31, pos.x));
      pos.z = Math.max(100, Math.min(174, pos.z));
      return;
    }
    if (Math.hypot(pos.x - SAKURA_MOUNTAIN.x, pos.z - SAKURA_MOUNTAIN.z) <= 23) return;
    pos.x = Math.max(-96, Math.min(96, pos.x));
    pos.z = Math.max(-96, Math.min(96, pos.z));
  }


  // 0 = flat ground, 1 = vertical cliff
  getTerrainSlope(x, z) {
    const e = 0.6;
    const dx = this.getTerrainHeight(x + e, z) - this.getTerrainHeight(x - e, z);
    const dz = this.getTerrainHeight(x, z + e) - this.getTerrainHeight(x, z - e);
    const ny = (2 * e) / Math.sqrt(dx * dx + dz * dz + 4 * e * e);
    return 1 - ny;
  }


  // True when (x, z) is water or within `margin` of a shore
  isNearWater(x, z, margin = 0) {
    return waterQuery(x, z).dist < margin;
  }


  isOnBridge(x, z, margin = 0) {
    for (let i = 0; i < this.bridgeFootprints.length; i++) {
      const b = this.bridgeFootprints[i];
      const rx = x - b.ax;
      const rz = z - b.az;
      const along = rx * b.dirX + rz * b.dirZ;
      const side = -rx * b.dirZ + rz * b.dirX;
      if (along > -margin - 0.6 && along < b.len + margin + 0.6 && Math.abs(side) < b.halfWidth + margin + 0.6) return true;
    }
    return false;
  }


  // Water surface height at (x, z) or null
  getWaterSurface(x, z) {
    for (let i = 0; i < this.waterSurfaces.length; i++) {
      const y = this.waterSurfaces[i].surfaceAt(x, z);
      if (y !== null) return y;
    }
    return null;
  }


  // ==========================================
  // 9. GAME LOOP, PHYSICS & ANIMATION
  // ==========================================
  animate() {
    requestAnimationFrame(() => this.animate());

    const rawDelta = this.clock.getDelta();
    const delta = Math.min(rawDelta, 0.05);
    const dtFactor = delta * 60; // normalized to 60fps baseline
    this.perf.update(rawDelta);

    // Ability Cooldown Timers
    if (this.cooldown1 > 0) {
      this.cooldown1 = Math.max(0, this.cooldown1 - delta);
      const p1CdOverlay = document.getElementById('circle-power1-cd');
      if (p1CdOverlay) {
        if (this.cooldown1 > 0) {
          p1CdOverlay.classList.add('active');
          p1CdOverlay.textContent = `${this.cooldown1.toFixed(1)}s`;
        } else {
          p1CdOverlay.classList.remove('active');
          p1CdOverlay.textContent = '';
        }
      }
    }

    if (this.cooldown2 > 0) {
      this.cooldown2 = Math.max(0, this.cooldown2 - delta);
      const p2CdOverlay = document.getElementById('circle-power2-cd');
      if (p2CdOverlay) {
        if (this.cooldown2 > 0) {
          p2CdOverlay.classList.add('active');
          p2CdOverlay.textContent = `${this.cooldown2.toFixed(1)}s`;
        } else {
          p2CdOverlay.classList.remove('active');
          p2CdOverlay.textContent = '';
        }
      }
    }

    // Invisibility timer for Planeta
    if (this.isPlayerInvisible) {
      this.invisibleTimer = Math.max(0, this.invisibleTimer - delta);
      if (this.invisibleTimer <= 0) {
        this.isPlayerInvisible = false;
        this.playerRig.setOpacity(1.0);
        this.showFloatingText("✨ Wieder sichtbar!", this.playerGroup.position, "#c77dff");
      }
    }

    // 9.1 Player Movement with verified physics
    const morvAwaken = !!(this.morvanta && this.morvanta.d && this.morvanta.d.alive && this.morvanta.d.st === 'awaken');
    const umbraAwaken = !!(this.castle && ((this.castle.d && this.castle.d.alive && (this.castle.d.st === 'awaken' || this.castle.d.st === 'phase2')) || this.castle.finisherCutscene));
    const inCutscene = !!((this.forest && this.forest.cutscene) || (this.castle && this.castle.cutscene) || (this.morvanta && this.morvanta.defeatCutscene) || morvAwaken || umbraAwaken);
    if (!inCutscene) {
      this.updatePlayerMovement(delta, dtFactor);
    }
    const cutsceneWalk = !!((this.forest && this.forest.cutsceneWalking) || (this.castle && (this.castle.cutsceneWalking || this.castle.finisherWalking)) || (this.morvanta && this.morvanta.defeatWalking));
    this.playerRig.update(delta, {
      moving: this.playerIsMoving || cutsceneWalk,
      grounded: this.isGrounded || cutsceneWalk,
      swimming: this.isSwimming,
      velY: this.playerVelY,
      downed: this.isDowned,
      ridingCart: !!(this.winterLand && this.winterLand.ridingCart),
      cartSpeed: this.winterLand ? this.winterLand.cartSpeed : 0,
      cartBank: this.winterLand ? this.winterLand.cartBank : 0
    });
    this.photo.applyPose(delta);
    this.updateAbilityAnim(delta);
    if (this.updateTempleSpawnAnim) this.updateTempleSpawnAnim(delta);

    // 9.2 Projectiles & Particles
    this.updateProjectiles();

    // 9.2b Enemies, loot and the knocked-out state
    this.updateEnemies(delta);
    this.updateDowned(delta);
    this.stargate.update(delta);
    this.morvanta.update(delta);
    this.shrine.update(delta);
    this.glaciel.update(delta);
    this.saveGame.update(delta);
    this.updateApples(delta);
    this.snowBiome.update(delta);
    this.winterLand.update(delta);
    this.sakuraMountain.update(delta);
    this.sakuraShops.update(delta);
    this.sakuraEstate.update(delta);
    this.blueHouse.update(delta);
    this.tutorial.update(delta);
    this.arenaLock.update(delta);
    this.market.update(delta);
    this.houses.update(delta);
    this.npcs.update(delta);
    this.forest.update(delta);
    this.riverFish.update(delta);
    this.wildlife.update(delta);
    this.pet.update(delta);
    this.castle.update(delta);
    this.worldMap.update(delta);
    this.challenges.update(delta);
    if (this.frostWard > 0) this.frostWard = Math.max(0, this.frostWard - delta);
    this.updateShadowCasters(delta);
    this.interactions.update();
    this.collectibles.update(delta);
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - delta);
    const frosty = this.slowTimer > 0;
    if (frosty !== this.frostShown) {
      this.frostShown = frosty;
      document.getElementById('frost-overlay').classList.toggle('active', frosty);
    }

    // 9.3 Boss Vortox AI & Attacks
    this.updateBossAI(delta);

    // 9.3b Co-op: send our state, move the other sisters, follow the host's boss
    this.coop.update(delta, dtFactor);

    // 9.4 Ambient Animations (Creatures, Grass Sway, Water, Petals, Bees)
    this.updateWorldAmbience(delta);

    // Dynamic BGM based on distance to boss
    if (this.castle && this.castle.inCastle) {
      sfx.setBGMMode(this.castle.wantsBossMusic ? 'boss' : 'peaceful');
    } else if (this.bossData && this.bossData.alive) {
      const dist = this.bossGroup.position.distanceTo(this.playerGroup.position);
      sfx.setBGMMode(dist < 28 ? 'boss' : 'peaceful');
    }

    // Camera follow (or dedicated zoomed-in minecart chase camera / cutscene camera)
    const playerPos = this.playerGroup.position;
    if ((this.forest && this.forest.cutscene) || (this.castle && (this.castle.cutscene || this.castle.finisherCutscene || (this.castle.d && this.castle.d.alive && (this.castle.d.st === 'awaken' || this.castle.d.st === 'phase2')))) || (this.morvanta && (this.morvanta.defeatCutscene || (this.morvanta.d && this.morvanta.d.alive && this.morvanta.d.st === 'awaken')))) {
      // Cutscene controls camera smoothly without fighting normal orbit follow
      if (!this.prevPlayerPos) this.prevPlayerPos = playerPos.clone();
      this.prevPlayerPos.copy(playerPos);
      if (!this.cameraDesired) this.cameraDesired = new THREE.Vector3();
      this.cameraDesired.copy(this.camera.position);
    } else if (this.winterLand && this.winterLand.ridingCart) {
      this.winterLand.updateCartCamera(delta);
      if (!this.prevPlayerPos) this.prevPlayerPos = playerPos.clone();
      this.prevPlayerPos.copy(playerPos);
      if (!this.cameraDesired) this.cameraDesired = new THREE.Vector3();
      this.cameraDesired.copy(this.camera.position);
    } else {
      if (Math.abs(this.camera.fov - 60) > 0.05) {
        this.camera.fov += (60 - this.camera.fov) * Math.min(1, delta * 5);
        this.camera.updateProjectionMatrix();
      }
      if (this.cameraDesired) this.camera.position.copy(this.cameraDesired);
      if (!this.prevPlayerPos) {
        this.prevPlayerPos = playerPos.clone();
      }
      const deltaMove = new THREE.Vector3().subVectors(playerPos, this.prevPlayerPos);
      this.camera.position.add(deltaMove);
      this.prevPlayerPos.copy(playerPos);

      const targetY = playerPos.y + 1.6;
      this.controls.target.lerp(
        new THREE.Vector3(playerPos.x, targetY, playerPos.z),
        0.22
      );
      this.autoFollowCamera(delta);
      this.controls.update();
      if (!this.cameraDesired) this.cameraDesired = new THREE.Vector3();
      this.cameraDesired.copy(this.camera.position);
      this.resolveCameraCollision();
    }

    // Sky dome stays centered on the camera
    this.skyDome.position.copy(this.camera.position);

    if (this.graphicsQuality === 'high' && this.postFX) {
      this.postFX.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }


  // Only meshes near the player cast shadows: the shadow pass draws every caster a second time,
  // and far away shadows are hardly visible anyway. The list is refreshed now and then.
  updateShadowCasters(delta) {
    this.shadowClock = (this.shadowClock || 0) - delta;
    if (this.shadowClock > 0) return;
    this.shadowClock = 0.5;
    this.shadowScan = (this.shadowScan || 0) - 1;
    if (!this.shadowCasters || this.shadowScan <= 0) {
      this.shadowScan = 20;
      const list = [];
      this.scene.traverse(o => {
        if (!o.isMesh || o.isInstancedMesh) return;
        if (o.userData.castsShadow === undefined) {
          if (!o.castShadow) return;
          o.userData.castsShadow = true;
        }
        list.push(o);
      });
      this.shadowCasters = list;
    }
    const pp = this.playerGroup.position;
    const v = this._shadowV || (this._shadowV = new THREE.Vector3());
    const R = 45;
    this.shadowCasters.forEach(o => {
      // merged (baked) meshes sit at the origin: use the middle and size of their geometry
      const geo = o.geometry;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      v.copy(geo.boundingSphere.center).applyMatrix4(o.matrixWorld);
      const r = R + geo.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
      o.castShadow = Math.abs(v.x - pp.x) < r && Math.abs(v.z - pp.z) < r;
    });
  }


  // Co-op world events from friends (puzzle moves, chased-off foes ...)
  onWorldEvent(m) {
    this.challenges.onRemote(m);
    this.wildlife.onRemote(m);
  }


  // River & night quests (see quests.js); every finished quest adds +10 max HP
  buildWorldQuests() {
    this.quests = new QuestSystem(this, {
      onCollect: (text) => {
        this.showFloatingText(text, this.playerGroup.position, '#9ff3ff');
        sfx.collect();
      },
      onQuestDone: (quest) => {
        this.applyQuestRewards(true);
        this.progression.addXp(40);
        this.inventory.addCoins(20, 'Quest');
        this.showFloatingText(`🏆 Quest geschafft: ${quest.name}! +10 max. HP`, this.playerGroup.position, '#ffd166');
        this.createSupernovaParticles(this.playerGroup.position.clone());
        sfx.victory();
      },
      onAllDone: () => {
        setTimeout(() => {
          this.showFloatingText('🌟 Alle Quests geschafft – die Himmelsgebirge danken dir!', this.playerGroup.position, '#ffb3ec');
          sfx.victory();
        }, 1500);
      }
    });
    this.applyQuestRewards(false);
  }


  applyQuestRewards(heal) {
    const done = QUEST_DEFS.filter(q => this.quests.state.done[q.id]).length;
    this.maxPlayerHP = 100 + done * 10 + (this.progression ? this.progression.hpBonus : 0);
    this.playerHP = heal ? this.maxPlayerHP : Math.min(this.playerHP, this.maxPlayerHP);
    this.updateHPBar();
  }
}

// Feature areas live in their own files; their methods become methods of the game
Object.assign(
  GalaxySistersGame.prototype,
  worldTerrainMethods,
  worldPropsMethods,
  creatureMethods,
  bossMethods,
  abilityMethods,
  playerMethods,
  uiMethods,
  downedMethods,
  enemyMethods,
  toolMethods
);


// Start game when page loads
window.addEventListener('DOMContentLoaded', () => {
  // The four sisters on the start screen, rendered with the in-game models
  try { window.__introPortrait = startIntroPortrait(); } catch (e) { console.warn('intro portrait', e); }
  const btnStart = document.getElementById('btn-start-game');
  const startLabel = btnStart ? (btnStart.dataset.label || btnStart.innerHTML) : '';
  if (btnStart) {
    btnStart.disabled = true;
    btnStart.style.opacity = '0.75';
    btnStart.innerHTML = '<span>⏳</span> Welt wird gebaut …';
  }

  // Let the intro screen paint before the world generation blocks the main thread
  // (a timer instead of requestAnimationFrame: rAF never fires in a background tab)
  setTimeout(() => {
    let game;
    try {
      game = new GalaxySistersGame();
    } catch (err) {
      console.error(err);
      if (window.__gsWarn) window.__gsWarn('⚠️ Beim Aufbau der Welt ist ein Fehler aufgetreten: ' + err.message + '. Bitte mit Strg+F5 neu laden.');
      return;
    }
    window.__gsReady = true;
    const warning = document.getElementById('load-warning');
    if (warning) warning.hidden = true;
    if (btnStart) {
      btnStart.disabled = false;
      btnStart.style.opacity = '';
      btnStart.innerHTML = startLabel;
    }
    // Handy for tweaking the world from the dev console on a local server
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      window.galaxyGame = game;
      window.galaxySfx = sfx;
    }
  }, 80);
});
