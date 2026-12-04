import { FURNACE, GLASS, SMOOTH_STONE } from './block-ids';
import { COBBLESTONE, COAL, IRON_INGOT, LOG, PLANKS, RAW_IRON, STICK, RAW_BOAR, COOKED_BOAR, RAW_BIRD, COOKED_BIRD, emptySlots, items, readSlots, type Slots } from './items';
import type { World } from './world';

type Cell = [number, number, number];
const recipes: Record<number, { result: number; seconds: number }> = {
  4: { result: GLASS, seconds: 3 },
  [COBBLESTONE]: { result: SMOOTH_STONE, seconds: 3.5 },
  [RAW_IRON]: { result: IRON_INGOT, seconds: 4 },
  [RAW_BOAR]: { result: COOKED_BOAR, seconds: 3.5 },
  [RAW_BIRD]: { result: COOKED_BIRD, seconds: 3 },
};
export function furnaceDuration(id?: number) { return id === undefined ? 4 : recipes[id]?.seconds ?? 4; }
const fuelSeconds: Record<number, number> = { [COAL]: 32, [LOG]: 6, [PLANKS]: 6, [STICK]: 2 };

export function acceptsFurnaceItem(slot: number, id: number) {
  return slot === 0 ? !!recipes[id] : !!fuelSeconds[id];
}

export type Furnace = { slots: Slots; burn: number; progress: number; recipe?: number };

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
        progress: Math.max(0, Math.min(furnaceDuration(state.recipe ?? slots[0]?.id), state.progress)),
        recipe: state.recipe ?? slots[0]?.id,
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
    const previous = state.progress;
    if (state.recipe !== input?.id) {
      state.recipe = input?.id;
      state.progress = 0;
    }
    const recipe = input && recipes[input.id];
    const canSmelt = recipe && (!output ||
      (output.id === recipe.result && output.count < items[recipe.result].limit));
    if (!canSmelt) state.progress = 0;
    const reset = previous !== state.progress;
    if (canSmelt && state.burn <= 0 && fuel && fuelSeconds[fuel.id]) {
      state.burn = fuelSeconds[fuel.id];
      if (--fuel.count === 0) state.slots[1] = null;
    }
    if (!state.burn) return reset;
    const active = Math.min(delta, state.burn);
    state.burn -= active;
    if (!canSmelt) return true;
    state.progress += active;
    if (state.progress >= recipe.seconds - 1e-8) {
      state.progress = Math.max(0, state.progress - recipe.seconds);
      if (--input.count === 0) state.slots[0] = null;
      state.slots[2] = { id: recipe.result, count: (output?.count ?? 0) + 1 };
    }
    return true;
  }
}
