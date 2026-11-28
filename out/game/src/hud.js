// The DOM layer: sunbloom count, the rim clock, island integrity, hotbar slots,
// toasts and the three screens. It only reads state; the game owns it.

import { HOTBAR, BLOCKS, GAME, ATLAS_COLUMNS, TILE_PIXELS } from './config.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor(atlasCanvas, inventory) {
    this.atlas = atlasCanvas;
    this.inventory = inventory;
    this.el = {
      hud: $('hud'),
      title: $('title-screen'),
      pause: $('pause-screen'),
      end: $('end-screen'),
      score: $('score-count'),
      target: $('score-target'),
      goal: $('score-goal'),
      pips: $('pips'),
      rimPanel: $('rim-panel'),
      rimTime: $('rim-time'),
      rimFill: $('rim-fill'),
      wave: $('wave-tag'),
      isle: $('isle-percent'),
      seed: $('seed-count'),
      goalLine: $('goal-line'),
      hotbar: $('hotbar'),
      toast: $('toast'),
      crosshair: $('crosshair'),
      vignette: $('danger-vignette'),
      endTitle: $('end-title'),
      endReason: $('end-reason'),
      endEyebrow: $('end-eyebrow'),
      endScore: $('end-score'),
      endWave: $('end-wave'),
      endTime: $('end-time'),
    };
    this.toastTimer = 0;
    this.buildHotbar();
    this.inventory.onChange(() => this.refreshHotbar());
    this.setScore(0);
    this.el.target.textContent = String(GAME.goal);
    this.el.goal.textContent = `goal ${GAME.goal}`;
    this.el.goalLine.textContent = `Fill the sunbasket · ${GAME.goal} Sunstones`;
  }

  iconTile(entry) {
    if (entry.kind === 'seed') return 9;
    const def = BLOCKS[entry.id];
    return def ? def.tiles.side : 0;
  }

  drawIcon(canvas, tile) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const sx = (tile % ATLAS_COLUMNS) * TILE_PIXELS;
    const sy = Math.floor(tile / ATLAS_COLUMNS) * TILE_PIXELS;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(this.atlas, sx, sy, TILE_PIXELS, TILE_PIXELS, 0, 0, canvas.width, canvas.height);
  }

  buildHotbar() {
    this.el.hotbar.innerHTML = '';
    this.slots = HOTBAR.map((entry, index) => {
      const slot = document.createElement('div');
      slot.className = 'slot';
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = entry.key;
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      this.drawIcon(canvas, this.iconTile(entry));
      const count = document.createElement('span');
      count.className = 'count';
      count.textContent = '0';
      slot.append(num, canvas, count);
      slot.addEventListener('click', () => this.inventory.select(index));
      this.el.hotbar.append(slot);
      return { slot, count };
    });
    this.refreshHotbar();
  }

  refreshHotbar() {
    for (let i = 0; i < this.slots.length; i += 1) {
      const entry = HOTBAR[i];
      const { slot, count } = this.slots[i];
      slot.classList.toggle('active', i === this.inventory.selected);
      count.textContent = String(this.inventory.count(entry));
      count.style.opacity = this.inventory.count(entry) === 0 ? '0.4' : '1';
    }
    this.el.seed.textContent = String(this.inventory.count({ kind: 'seed' }));
  }

  setScore(score) {
    this.el.score.textContent = String(score);
    if (this.el.pips.children.length !== GAME.goal) {
      this.el.pips.innerHTML = '';
      for (let i = 0; i < GAME.goal; i += 1) {
        const pip = document.createElement('span');
        pip.className = 'pip';
        this.el.pips.append(pip);
      }
    }
    for (let i = 0; i < this.el.pips.children.length; i += 1) {
      this.el.pips.children[i].classList.toggle('on', i < score);
    }
  }

  setRim(seconds, duration) {
    const clamped = Math.max(0, seconds);
    const whole = Math.ceil(clamped);
    this.el.rimTime.textContent = `0:${String(whole).padStart(2, '0')}`;
    this.el.rimFill.style.width = `${Math.max(0, Math.min(1, clamped / duration)) * 100}%`;
    const warning = clamped <= GAME.crumbleWarn;
    this.el.rimPanel.classList.toggle('warning', warning);
    this.el.vignette.classList.toggle('on', warning);
  }

  setWave(wave) {
    this.el.wave.textContent = wave === 0 ? 'wave 0 · the isle holds' : `wave ${wave} · the rim is eaten`;
  }

  setIsle(fraction) {
    this.el.isle.textContent = `${Math.max(0, Math.round(fraction * 100))}%`;
  }

  setTarget(hasTarget) {
    this.el.crosshair.classList.toggle('target', hasTarget);
  }

  toast(text) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), 1600);
  }

  showTitle() {
    this.el.title.classList.remove('hidden');
    this.el.hud.classList.add('hidden');
    this.el.pause.classList.add('hidden');
    this.el.end.classList.add('hidden');
    this.el.vignette.classList.remove('on');
  }

  showPlaying() {
    this.el.title.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.pause.classList.add('hidden');
    this.el.end.classList.add('hidden');
    this.refreshHotbar();
  }

  showPause(show) {
    this.el.pause.classList.toggle('hidden', !show);
  }

  showEnd({ won, reason, score, wave, time }) {
    this.el.hud.classList.add('hidden');
    this.el.pause.classList.add('hidden');
    this.el.title.classList.add('hidden');
    this.el.end.classList.remove('hidden');
    this.el.end.classList.toggle('lost', !won);
    this.el.endEyebrow.textContent = won ? 'the sunbasket is full' : 'the isle decided';
    this.el.endTitle.textContent = won ? 'The isle is in bloom' : 'The isle gave way';
    this.el.endReason.textContent = reason;
    this.el.endScore.textContent = String(score);
    this.el.endWave.textContent = String(wave);
    this.el.endTime.textContent = time;
    this.el.vignette.classList.remove('on');
  }

  hideEnd() {
    this.el.end.classList.add('hidden');
  }
}
