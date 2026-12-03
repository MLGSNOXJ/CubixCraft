import { FURNACE } from './block-ids';
import { COAL, IRON_INGOT, LOG, PLANKS, RAW_IRON, STICK, emptySlots, items, readSlots, type Slots } from './items';
import type { World } from './world';

type Cell = [number, number, number];
export const SMELT_TIME = 4;
const fuelSeconds: Record<number, number> = { [COAL]: 32, [LOG]: 6, [PLANKS]: 6, [STICK]: 2 };

export function acceptsFurnaceItem(slot: number, id: number) {
  return slot === 0 ? id === RAW_IRON : !!fuelSeconds[id];
}

export type Furnace = { slots: Slots; burn: number; progress: number };

export class Furnaces {
  private states = new Map<string, Furnace>();

  constructor(world: World, saved: unknown) {
    if (!Array.isArray(saved)) return;
    for (const entry of saved) {
      if (!Array.isArray(entry) || typeof entry[0] !== 'string' || !entry[1]) continue;
      const coords = entry[0].split(',').map(Number);
      if (coords.length !== 3 || !coords.every(Number.isSafeInteger) || world.get(...coords as Cell) !== FURNACE) continue;
      const state = entry[1] as Furnace;
      const slots = readSlots(state.slots, 3);
      if (!slots || !Number.isFinite(state.burn) || !Number.isFinite(state.progress)) continue;
      this.states.set(entry[0], {
        slots, burn: Math.max(0, Math.min(32, state.burn)),
        progress: Math.max(0, Math.min(SMELT_TIME, state.progress)),
      });
    }
  }

  open(cell: Cell): Furnace {
    const key = cell.join(',');
    let state = this.states.get(key);
    if (!state) {
      state = { slots: emptySlots(3), burn: 0, progress: 0 };
      this.states.set(key, state);
    }
    return state;
  }

  remove(cell: Cell) {
    const key = cell.join(',');
    const state = this.states.get(key);
    this.states.delete(key);
    return state?.slots ?? [];
  }

  serialize() { return [...this.states]; }

  tick(delta: number) {
    let changed = false;
    for (const state of this.states.values()) {
      if (this.advance(state, delta)) changed = true;
    }
    return changed;
  }

  private advance(state: Furnace, delta: number) {
    const [input, fuel, output] = state.slots;
    const canSmelt = input?.id === RAW_IRON && (!output ||
      (output.id === IRON_INGOT && output.count < items[IRON_INGOT].limit));
    const reset = !canSmelt && state.progress > 0;
    if (reset) state.progress = 0;
    if (canSmelt && state.burn <= 0 && fuel && fuelSeconds[fuel.id]) {
      state.burn = fuelSeconds[fuel.id];
      if (--fuel.count === 0) state.slots[1] = null;
    }
    if (!state.burn) return reset;
    const active = Math.min(delta, state.burn);
    state.burn -= active;
    if (!canSmelt) return true;
    state.progress += active;
    if (state.progress >= SMELT_TIME - 1e-8) {
      state.progress = Math.max(0, state.progress - SMELT_TIME);
      if (--input.count === 0) state.slots[0] = null;
      state.slots[2] = { id: IRON_INGOT, count: (output?.count ?? 0) + 1 };
    }
    return true;
  }
}
