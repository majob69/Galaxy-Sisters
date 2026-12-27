// ==========================================
// SAVE GAME: world progress that quests / XP do not cover (boss defeats, opened gate and shrine,
// position, sister, time of day). Saved automatically and restored on the next start.
// Also export / import as a .json file to move a game to another device.
// Quests, XP, the bag, houses & building land, the forest, the puzzles, the pet and the star castle
// have their own storage keys; all of them are bundled into the export and checked on import.
// ==========================================
import { PERKS } from './progression.js';
import { Inventory } from './inventory.js';
import { Houses } from './houses.js';
import { EnchantedForest } from './forest.js';
import { Challenges } from './challenges.js';
import { Pet } from './pet.js';
import { StarCastle } from './castle.js';

const KEY = 'gs-save-v1';
const SLOTS_KEY = 'gs-save-slots-v1';
const QUEST_KEY = 'gs-quests-v1';
const PROGRESS_KEY = 'gs-progress-v1';
const GRAPHICS_KEY = 'gs-graphics';
const INVENTORY_KEY = 'gs-inventory-v1';
const ESTATE_KEY = 'gs-sakura-estate-v1';
const ALL_ACTIVE_KEYS = [KEY, QUEST_KEY, PROGRESS_KEY, INVENTORY_KEY, ESTATE_KEY, 'gs-house-v1', 'gs-forest-v1', 'gs-challenges-v1', 'gs-pet-v1', 'gs-castle-v1'];
const SISTER_LABELS = ['🌙 Luna', '⭐ Stella', '☀️ Sol', '🪐 Planeta'];
// world parts that check their own data (their load() reads the key and returns clean state or null)
const PARTS = [
  { name: 'house', key: 'gs-house-v1', load: Houses.prototype.load },
  { name: 'forest', key: 'gs-forest-v1', load: EnchantedForest.prototype.load },
  { name: 'challenges', key: 'gs-challenges-v1', load: Challenges.prototype.load },
  { name: 'pet', key: 'gs-pet-v1', load: Pet.prototype.load },
  { name: 'castle', key: 'gs-castle-v1', load: StarCastle.prototype.load }
];

const num = (v, lo, hi, dflt = 0) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt);

export class SaveGame {
  constructor(game) {
    this.game = game;
    this.timer = 15;
    this.fileInput = document.getElementById('save-file');
    this.buildSlotsUI();
    this.wire();
    this.wireMainMenu();
    window.addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
  }

  // ---------- Snapshot ----------
  snapshot() {
    const g = this.game;
    const pp = g.playerGroup.position;
    const zone = pp.x > 300 ? 'forest' : (pp.x < -300 ? 'castle' : 'valley');
    return {
      v: 1,
      savedAt: Date.now(),
      sister: g.activeSisterIdx,
      zone,
      pos: { x: pp.x, z: pp.z },
      dayP: g.dayNight.p,
      vortox: !g.bossData.alive,
      gate: g.stargate.open,
      shrine: g.shrine.solved,
      morvanta: !g.morvanta.d.alive,
      glaciel: !g.glaciel.d.alive
    };
  }

  save() {
    if (this.skipSaveOnUnload) return;
    try { localStorage.setItem(KEY, JSON.stringify(this.snapshot())); } catch (e) { /* storage unavailable */ }
  }

  read() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? this.sanitize(JSON.parse(raw)) : null;
    } catch (e) {
      return null;
    }
  }

  sanitize(s) {
    if (!s || typeof s !== 'object') return null;
    const zone = (s.zone === 'forest' || s.zone === 'castle') ? s.zone : 'valley';
    return {
      v: 1,
      savedAt: num(s.savedAt, 0, 4e12),
      sister: num(s.sister | 0, 0, 3),
      zone,
      pos: { x: num(s.pos && s.pos.x, -720, 720), z: num(s.pos && s.pos.z, -400, 480) },
      dayP: num(s.dayP, 0, 0.9999, 0.1),
      vortox: !!s.vortox,
      gate: !!s.gate,
      shrine: !!s.shrine,
      morvanta: !!s.morvanta,
      glaciel: !!s.glaciel
    };
  }

  // Apply a saved game to the freshly built world (called once after construction)
  restore() {
    const s = this.read();
    const g = this.game;
    if (!s) return false;
    if (s.vortox) g.restoreVortoxDefeated();
    if (s.morvanta) g.morvanta.restoreDefeated();
    if (s.vortox || s.glaciel) g.glaciel.vortoxDown = true;
    if (s.glaciel) g.glaciel.restoreDefeated();
    if (s.gate) g.stargate.restoreOpen();
    if (s.shrine) g.shrine.restoreSolved();
    g.dayNight.p = s.dayP;
    g.switchSister(s.sister);

    // Spawn rules:
    // - Last in Zauberwald -> spawn in Zauberwald
    // - Last in Sternenschloss -> spawn in Sternenschloss
    // - Last in Himmelsgebirge / Winterland / Kirschblütenberg / Tempel -> spawn on the Star in the Temple!
    if (s.zone === 'forest' && s.pos.x > 300) {
      const y = g.getTerrainHeight(s.pos.x, s.pos.z);
      g.playerGroup.position.set(s.pos.x, y + 0.05, s.pos.z);
      if (g.forest) g.forest.inForest = true;
    } else if (s.zone === 'castle' && s.pos.x < -300) {
      const y = g.getTerrainHeight(s.pos.x, s.pos.z);
      g.playerGroup.position.set(s.pos.x, y + 0.05, s.pos.z);
      if (g.castle) g.castle.inCastle = true;
    } else if (g.templeSpawn) {
      g.playerGroup.position.copy(g.templeSpawn);
      g.playerGroup.rotation.y = 0;
    }

    const pp = g.playerGroup.position;
    g.camera.position.set(pp.x, pp.y + 5.2, pp.z + 9.5);
    if (g.cameraDesired) g.cameraDesired.copy(g.camera.position);
    if (g.prevPlayerPos) g.prevPlayerPos.copy(pp);
    g.controls.target.set(pp.x, pp.y + 1.6, pp.z);
    g.controls.update();
    return true;
  }

  update(delta) {
    this.timer -= delta;
    if (this.timer <= 0) {
      this.timer = 15;
      this.save();
    }
  }

  // ---------- Export / import / reset ----------
  buildExport() {
    this.save();
    const read = (key) => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } };
    const out = {
      game: 'galaxy-sisters',
      version: 1,
      save: this.snapshot(),
      quests: read(QUEST_KEY),
      progress: read(PROGRESS_KEY),
      inventory: read(INVENTORY_KEY)
    };
    PARTS.forEach(p => { out[p.name] = read(p.key); });
    return out;
  }

  exportFile() {
    const blob = new Blob([JSON.stringify(this.buildExport(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'galaxy-sisters-spielstand.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    this.game.showToast('💾 Spielstand als Datei gespeichert', 3500);
  }

  // Only known, well-formed fields are accepted from a file
  parseImport(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('Keine gültige Datei'); }
    if (!data || data.game !== 'galaxy-sisters') throw new Error('Das ist kein Galaxy-Sisters-Spielstand');
    const save = this.sanitize(data.save);
    if (!save) throw new Error('Spielstand beschädigt');

    const quests = { items: {}, done: {}, marks: {} };
    const q = data.quests && typeof data.quests === 'object' ? data.quests : {};
    ['items', 'done', 'marks'].forEach(part => {
      const src = q[part] && typeof q[part] === 'object' ? q[part] : {};
      Object.keys(src).slice(0, 300).forEach(k => { if (/^[a-z0-9:_-]{1,48}$/i.test(k) && src[k] === true) quests[part][k] = true; });
    });

    const known = new Set(PERKS.map(p => p.id));
    const p = data.progress && typeof data.progress === 'object' ? data.progress : {};
    const progress = {
      xp: num(p.xp, 0, 1e6),
      skins: [0, 1, 2, 3].map(i => num((p.skins && p.skins[i]) | 0, 0, 2)),
      perks: Array.isArray(p.perks) ? p.perks.filter(id => known.has(id)).slice(0, 8) : [],
      offer: []
    };
    const inventory = this.checkPart(INVENTORY_KEY, data.inventory, Inventory.prototype.load) || { items: {}, coins: 0, recipes: [] };
    const parts = {};
    PARTS.forEach(p => { parts[p.key] = this.checkPart(p.key, data[p.name], p.load); });
    return { save, quests, progress, inventory, parts };
  }

  // Let the part's own loader clean the data: write it, read it back through load(), restore the old value
  checkPart(key, value, load) {
    if (!value || typeof value !== 'object') return null;
    let old = null;
    try {
      old = localStorage.getItem(key);
      localStorage.setItem(key, JSON.stringify(value));
      return load.call(null) || null;
    } catch (e) {
      return null;
    } finally {
      try {
        if (old === null) localStorage.removeItem(key);
        else localStorage.setItem(key, old);
      } catch (e) { /* ignore */ }
    }
  }

  importText(text) {
    let parsed;
    try {
      parsed = this.parseImport(text);
    } catch (e) {
      this.game.showToast(`⚠️ ${e.message}`, 4500);
      return false;
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(parsed.save));
      localStorage.setItem(QUEST_KEY, JSON.stringify(parsed.quests));
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(parsed.progress));
      localStorage.setItem(INVENTORY_KEY, JSON.stringify(parsed.inventory));
      PARTS.forEach(p => {
        const v = parsed.parts[p.key];
        if (v) localStorage.setItem(p.key, JSON.stringify(v));
        else localStorage.removeItem(p.key);
      });
    } catch (e) {
      this.game.showToast('⚠️ Der Browser erlaubt kein Speichern', 4500);
      return false;
    }
    this.skipSaveOnUnload = true;
    location.reload();
    return true;
  }

  resetAll() {
    if (!window.confirm('Wirklich alles zurücksetzen? Quests, Level, Outfits, Haus, Begleiter und Spielstand gehen verloren.')) return;
    try {
      [KEY, QUEST_KEY, PROGRESS_KEY, GRAPHICS_KEY, INVENTORY_KEY, 'gs-player-name', 'gs-room', ...PARTS.map(p => p.key)].forEach(k => localStorage.removeItem(k));
    } catch (e) { /* ignore */ }
    this.skipSaveOnUnload = true;
    location.reload();
  }

  wire() {
    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', () => { fn(); el.blur(); });
    };
    bind('btn-save-export', () => this.exportFile());
    bind('btn-save-import', () => { if (this.fileInput) this.fileInput.click(); });
    bind('btn-save-reset', () => this.resetAll());
    if (this.fileInput) {
      this.fileInput.addEventListener('change', () => {
        const file = this.fileInput.files && this.fileInput.files[0];
        this.fileInput.value = '';
        if (!file) return;
        if (file.size > 200 * 1024) { this.game.showToast('⚠️ Datei ist zu groß', 3500); return; }
        const reader = new FileReader();
        reader.onload = () => this.importText(String(reader.result));
        reader.readAsText(file);
      });
    }
  }

  // ---------- Main Menu Buttons: New Game, 4 Save Slots & Settings ----------
  wireMainMenu() {
    const on = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', () => { fn(); el.blur(); });
    };
    on('btn-new-game', () => this.startNewGame());
    on('btn-save-slots', () => this.openSlotsModal());
    on('btn-save-slots-ingame', () => this.openSlotsModal());
    on('btn-main-settings', () => this.openSettingsModal());
  }

  startNewGame() {
    if (!window.confirm('Neues Spiel starten? Dein aktueller aktiver Fortschritt wird zurückgesetzt (deine 4 gespeicherten Spielstände bleiben sicher erhalten!).')) return;
    try {
      ALL_ACTIVE_KEYS.forEach(k => localStorage.removeItem(k));
    } catch (e) { /* ignore */ }
    this.skipSaveOnUnload = true;
    location.reload();
  }

  readSlots() {
    try {
      const raw = localStorage.getItem(SLOTS_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return [0, 1, 2, 3].map(i => arr[i] || null);
      }
    } catch (e) { /* ignore */ }
    return [null, null, null, null];
  }

  writeSlots(slots) {
    try { localStorage.setItem(SLOTS_KEY, JSON.stringify(slots)); } catch (e) { /* ignore */ }
  }

  saveToSlot(idx) {
    this.save();
    const g = this.game;
    const data = {};
    ALL_ACTIVE_KEYS.forEach(k => {
      try {
        const val = localStorage.getItem(k);
        if (val !== null) data[k] = val;
      } catch (e) { /* ignore */ }
    });
    const slots = this.readSlots();
    slots[idx] = {
      savedAt: Date.now(),
      sister: SISTER_LABELS[g.activeSisterIdx] || '🌙 Luna',
      coins: g.inventory ? g.inventory.coins : 0,
      level: g.progression ? g.progression.level : 1,
      data
    };
    this.writeSlots(slots);
    g.showToast(`💾 Spielstand ${idx + 1} gespeichert!`, 3000);
    this.renderSlotsModal();
  }

  loadFromSlot(idx) {
    const slots = this.readSlots();
    const slot = slots[idx];
    if (!slot || !slot.data) return;
    try {
      ALL_ACTIVE_KEYS.forEach(k => {
        if (slot.data[k] !== undefined) localStorage.setItem(k, slot.data[k]);
        else localStorage.removeItem(k);
      });
    } catch (e) { /* ignore */ }
    this.skipSaveOnUnload = true;
    location.reload();
  }

  deleteSlot(idx) {
    if (!window.confirm(`Spielstand ${idx + 1} wirklich löschen?`)) return;
    const slots = this.readSlots();
    slots[idx] = null;
    this.writeSlots(slots);
    this.renderSlotsModal();
  }

  buildSlotsUI() {
    const makeModal = (id) => {
      const m = document.createElement('div');
      m.id = id;
      m.className = 'album-modal shop-modal';
      m.style.zIndex = '120';
      const card = document.createElement('div');
      card.className = 'album-card';
      m.appendChild(card);
      m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('open'); });
      document.body.appendChild(m);
      return { modal: m, card };
    };
    const s = makeModal('save-slots-modal');
    this.slotsModal = s.modal;
    this.slotsCard = s.card;
    const cfg = makeModal('main-settings-modal');
    this.settingsModal = cfg.modal;
    this.settingsCard = cfg.card;
  }

  openSlotsModal() {
    this.slotsModal.classList.add('open');
    this.renderSlotsModal();
  }

  renderSlotsModal() {
    const slots = this.readSlots();
    this.slotsCard.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'album-head';
    head.innerHTML = '<h2>💾 Spielstände (4 Speicherplätze)</h2>';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'album-close clickable';
    close.textContent = '✕';
    close.addEventListener('click', () => this.slotsModal.classList.remove('open'));
    head.appendChild(close);
    this.slotsCard.appendChild(head);

    const p = document.createElement('p');
    p.className = 'shop-greet';
    p.textContent = 'Speichere bis zu 4 verschiedene Spielstände und lade sie jederzeit wieder!';
    this.slotsCard.appendChild(p);

    const list = document.createElement('div');
    list.className = 'shop-list';
    slots.forEach((slot, i) => {
      const row = document.createElement('div');
      row.className = 'shop-row';
      const dateStr = slot ? new Date(slot.savedAt).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
      row.innerHTML =
        `<div class="shop-item-info"><span class="shop-item-icon">${slot ? '⭐' : '⬜'}</span><div>` +
        `<div class="shop-item-name">Spielstand ${i + 1}</div>` +
        `<div class="shop-item-sub">${slot ? `${slot.sister} · Lvl ${slot.level} · 🪙 ${slot.coins} · ${dateStr}` : 'Leer – noch nichts gespeichert'}</div>` +
        `</div></div>`;

      const btns = document.createElement('div');
      btns.style.display = 'flex';
      btns.style.gap = '6px';

      const bSave = document.createElement('button');
      bSave.type = 'button';
      bSave.className = 'shop-buy clickable';
      bSave.textContent = '💾 Speichern';
      bSave.addEventListener('click', () => this.saveToSlot(i));
      btns.appendChild(bSave);

      if (slot) {
        const bLoad = document.createElement('button');
        bLoad.type = 'button';
        bLoad.className = 'shop-buy clickable';
        bLoad.textContent = '📂 Laden';
        bLoad.addEventListener('click', () => this.loadFromSlot(i));
        btns.appendChild(bLoad);

        const bDel = document.createElement('button');
        bDel.type = 'button';
        bDel.className = 'shop-buy clickable';
        bDel.textContent = '🗑️';
        bDel.title = 'Löschen';
        bDel.addEventListener('click', () => this.deleteSlot(i));
        btns.appendChild(bDel);
      }

      row.appendChild(btns);
      list.appendChild(row);
    });
    this.slotsCard.appendChild(list);
  }

  openSettingsModal() {
    this.settingsModal.classList.add('open');
    this.renderSettingsModal();
  }

  renderSettingsModal() {
    this.settingsCard.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'album-head';
    head.innerHTML = '<h2>⚙️ Einstellungen</h2>';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'album-close clickable';
    close.textContent = '✕';
    close.addEventListener('click', () => this.settingsModal.classList.remove('open'));
    head.appendChild(close);
    this.settingsCard.appendChild(head);

    const list = document.createElement('div');
    list.className = 'shop-list';

    const addSettingRow = (icon, title, sub, targetBtnId) => {
      const target = document.getElementById(targetBtnId);
      const row = document.createElement('div');
      row.className = 'shop-row';
      row.innerHTML =
        `<div class="shop-item-info"><span class="shop-item-icon">${icon}</span><div>` +
        `<div class="shop-item-name">${title}</div>` +
        `<div class="shop-item-sub">${sub}</div>` +
        `</div></div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-buy clickable';
      btn.textContent = target ? target.textContent : 'Umschalten';
      btn.addEventListener('click', () => {
        if (target) target.click();
        setTimeout(() => { btn.textContent = target ? target.textContent : 'Umschalten'; }, 40);
      });
      row.appendChild(btn);
      list.appendChild(row);
    };

    addSettingRow('✨', 'Grafik', 'Qualität & Leistung anpassen', 'btn-graphics');
    addSettingRow('🔊', 'Audio', 'Musik & Soundeffekte an/aus', 'btn-sound');
    addSettingRow('🎵', 'Lied', 'Tages-Lied wechseln', 'btn-music');
    addSettingRow('🎥', 'Kamera-Steuerung', 'Automatisches Folgen beim Laufen', 'btn-camfollow');

    // Controls summary card right inside Settings
    const ctrl = document.createElement('div');
    ctrl.className = 'shop-row';
    ctrl.style.flexDirection = 'column';
    ctrl.style.alignItems = 'flex-start';
    ctrl.style.gap = '6px';
    ctrl.innerHTML =
      '<div class="shop-item-name">⌨️ Steuerung</div>' +
      '<div class="shop-item-sub"><b>W A S D / Joystick:</b> Laufen · <b>Leertaste:</b> Springen & Doppelsprung</div>' +
      '<div class="shop-item-sub"><b>E / R:</b> Kräfte 1 & 2 · <b>1–4 / Q:</b> Schwester wechseln · <b>F:</b> Interagieren</div>' +
      '<div class="shop-item-sub"><b>I:</b> Inventar · <b>M:</b> Weltkarte · <b>P:</b> Foto-Modus · <b>Maus / Zoom-Leiste:</b> Kamera</div>';
    list.appendChild(ctrl);

    this.settingsCard.appendChild(list);
  }
}
