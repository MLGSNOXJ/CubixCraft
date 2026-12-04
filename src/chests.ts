import { CHEST } from './block-ids';
import { emptySlots, readSlots, type Slots } from './items';
import type { Cell } from './portals';
import type { World } from './world';

const CAPACITY = 27;

export class Chests {
  private states = new Map<string, Slots>();

  constructor(world: World, saved: unknown) {
    if (!Array.isArray(saved)) return;
    for (const entry of saved) {
      if (!Array.isArray(entry) || typeof entry[0] !== 'string') continue;
      const coords = entry[0].split(',').map(Number);
      if (coords.length !== 3 || !coords.every(Number.isSafeInteger) ||
          coords.join(',') !== entry[0] || world.getBase(...coords as Cell) !== CHEST) continue;
      const slots = readSlots(entry[1], CAPACITY);
      if (slots) this.states.set(entry[0], slots);
    }
  }

  open(cell: Cell): Slots {
    const key = cell.join(',');
    let slots = this.states.get(key);
    if (!slots) {
      slots = emptySlots(CAPACITY);
      this.states.set(key, slots);
    }
    return slots;
  }

  remove(cell: Cell) {
    const key = cell.join(',');
    const slots = this.states.get(key);
    this.states.delete(key);
    return slots ?? [];
  }

  serialize() {
    return [...this.states].filter(([, slots]) => slots.some(Boolean));
  }
}
