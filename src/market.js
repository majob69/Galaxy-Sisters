// ==========================================
// MARKET: three stalls near the village where Sterntaler (star coins) buy food, building
// materials and puzzle helpers. Each stall has a little shopkeeper; walk up and press F.
// ==========================================
import * as THREE from 'three';
import { sfx } from './game/shared.js';
import { ITEMS, recipeText } from './inventory.js';
import { findFlatSpot } from './spots.js';
import { createCritterLite as createCritter, animateCritter } from './critters.js';
import { blinkFace } from './characters.js';

export const STALLS = [
  { id: 'food', name: 'Leckereien', keeper: 'bunny', owner: 'Hoppla', awning: [0xff8fb1, 0xffffff], items: ['apple', 'berries', 'bread', 'soup', 'cake'] },
  { id: 'build', name: 'Baumaterial', keeper: 'bear', owner: 'Brummo', awning: [0x7fbf6a, 0xfff3d6], items: ['wood', 'stone', 'glass', 'rope', 'cloth', 'chair', 'table', 'door', 'lamp', 'shelf', 'plant', 'sofa', 'picture'] },
  { id: 'magic', name: 'Zauberkram', keeper: 'owl', owner: 'Professor Uhu', awning: [0x8f7bff, 0xfff6c8], items: ['weight', 'candle', 'lantern'] }
];

const RANGE = 3.4;

function awningTexture(a, b) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = `#${(i % 2 ? b : a).toString(16).padStart(6, '0')}`;
    ctx.fillRect(i * 16, 0, 16, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Market {
  constructor(game, avoid = []) {
    this.game = game;
    this.center = findFlatSpot(game, { target: { x: -4, z: -24 }, radius: 9, avoid });
    this.group = new THREE.Group();
    this.stalls = [];
    this.build();
    game.scene.add(this.group);
    this.buildShopUI();
  }

  build() {
    // Marktstände entfernt
    this.stalls = [];
  }

  // Interact-key provider
  getInteraction() {
    return null;
  }

  update(delta) {
    const t = this.game.clock.elapsedTime;
    const pp = this.game.playerGroup.position;
    this.stalls.forEach((s, i) => {
      s.group.visible = Math.hypot(pp.x - s.x, pp.z - s.z) < 110;
      s.keeper.visible = Math.hypot(pp.x - s.x, pp.z - s.z) < 60;
      if (!s.keeper.visible) return;
      animateCritter(s.keeper, t, i * 2);
      blinkFace(s.keeper.userData.face, t);
    });
    // close the shop when walking away
    if (this.openStall) {
      if (Math.hypot(pp.x - this.openStall.front.x, pp.z - this.openStall.front.z) > RANGE + 2) this.closeShop();
    }
  }

  // ---------- Shop window ----------
  buildShopUI() {
    const modal = document.createElement('div');
    modal.id = 'shop-modal';
    modal.className = 'album-modal shop-modal';
    const card = document.createElement('div');
    card.className = 'album-card';
    modal.appendChild(card);
    modal.addEventListener('click', (e) => { if (e.target === modal) this.closeShop(); });
    document.body.appendChild(modal);
    this.modal = modal;
    this.card = card;
  }

  openShop(stall) {
    this.openStall = stall;
    this.modal.classList.add('open');
    this.renderShop();
  }

  closeShop() {
    this.openStall = null;
    this.modal.classList.remove('open');
  }

  buy(id) {
    const g = this.game;
    const it = ITEMS[id];
    if (!g.inventory.spendCoins(it.price)) {
      g.showToast(`🪙 Dir fehlen ${it.price - g.inventory.coins} Sterntaler. Löse Aufgaben und Rätsel, um mehr zu bekommen!`, 3500);
      return;
    }
    g.inventory.add(id, 1, true);
    sfx.collect();
    g.showToast(`${it.icon} ${it.name} gekauft (−${it.price} 🪙)`, 2000);
    this.renderShop();
  }

  renderShop() {
    const s = this.openStall;
    if (!s) return;
    const g = this.game;
    const card = this.card;
    card.textContent = '';
    const head = document.createElement('div');
    head.className = 'album-head';
    const title = document.createElement('div');
    title.className = 'album-title';
    title.textContent = `🛒 ${s.def.name} bei ${s.def.owner} · Du hast 🪙 ${g.inventory.coins}`;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'album-close clickable';
    close.textContent = '✕';
    close.addEventListener('click', () => this.closeShop());
    head.append(title, close);
    card.appendChild(head);
    const list = document.createElement('div');
    list.className = 'shop-list';
    s.def.items.forEach(id => {
      const it = ITEMS[id];
      const row = document.createElement('div');
      row.className = 'shop-row';
      const icon = document.createElement('span');
      icon.className = 'shop-icon';
      icon.textContent = it.icon;
      const info = document.createElement('div');
      info.className = 'shop-info';
      const nm = document.createElement('b');
      nm.textContent = `${it.name}`;
      const desc = document.createElement('div');
      desc.className = 'shop-desc';
      const what = it.kind === 'food' ? `+${it.heal} HP`
        : it.kind === 'furniture' ? `Möbel · selbst gebaut: ${recipeText(it.recipe)}`
          : it.desc || 'Material zum Bauen';
      desc.textContent = `${what} · du hast ${g.inventory.count(id)}`;
      info.append(nm, desc);
      const buy = document.createElement('button');
      buy.type = 'button';
      buy.className = 'shop-buy clickable';
      buy.textContent = `${it.price} 🪙`;
      buy.disabled = g.inventory.coins < it.price;
      buy.addEventListener('click', () => this.buy(id));
      row.append(icon, info, buy);
      list.appendChild(row);
    });
    card.appendChild(list);
    if (s.def.id === 'build') {
      const hint = document.createElement('button');
      hint.type = 'button';
      hint.className = 'shop-buy clickable shop-wide';
      hint.textContent = '🔨 Möbel selbst bauen (Werkbank)';
      hint.addEventListener('click', () => { this.closeShop(); g.inventory.toggle(true, 'craft'); });
      card.appendChild(hint);
    }
  }
}

function emojiTex(emoji) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = '46px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 32, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function signTex(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(122, 79, 42, 0.95)';
  ctx.beginPath();
  ctx.roundRect(4, 6, 248, 52, 14);
  ctx.fill();
  ctx.fillStyle = '#fff6dc';
  ctx.font = '800 30px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
