// The five-slot pouch: four building blocks and a seed pouch, each with a count.

import { BLOCK, HOTBAR, SEED_ITEM, START_STOCK } from './config.js';

export class Inventory {
  constructor() {
    this.counts = new Map(Object.entries(START_STOCK).map(([key, value]) => [key, value]));
    this.selected = 0;
    this.listeners = new Set();
  }

  entryAt(index) {
    return HOTBAR[(index + HOTBAR.length) % HOTBAR.length];
  }

  entry() {
    return this.entryAt(this.selected);
  }

  keyOf(entry) {
    return entry.kind === 'seed' ? SEED_ITEM : String(entry.id);
  }

  count(entry = this.entry()) {
    return this.counts.get(this.keyOf(entry)) ?? 0;
  }

  has(entry = this.entry()) {
    return this.count(entry) > 0;
  }

  addBlock(id, amount = 1) {
    const key = String(id);
    this.counts.set(key, (this.counts.get(key) ?? 0) + amount);
    this.emit();
  }

  addSeeds(amount = 1) {
    this.counts.set(SEED_ITEM, (this.counts.get(SEED_ITEM) ?? 0) + amount);
    this.emit();
  }

  addPlanks(amount = 1) {
    this.addBlock(BLOCK.PLANK, amount);
  }

  take(entry = this.entry()) {
    const key = this.keyOf(entry);
    const have = this.counts.get(key) ?? 0;
    if (have <= 0) return false;
    this.counts.set(key, have - 1);
    this.emit();
    return true;
  }

  select(index) {
    this.selected = (index + HOTBAR.length) % HOTBAR.length;
    this.emit();
  }

  scroll(direction) {
    if (direction === 0) return;
    this.select(this.selected + direction);
  }

  reset() {
    this.counts = new Map(Object.entries(START_STOCK).map(([key, value]) => [key, value]));
    this.selected = 0;
    this.emit();
  }

  onChange(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of this.listeners) listener(this);
  }
}
