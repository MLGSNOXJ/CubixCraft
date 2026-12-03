import { blocks } from './world';

export const LOG = 5;
export const PLANKS = 10;
export const WORKBENCH = 11;
export const COBBLESTONE = 12;
export const STICK = 13;
export const WOODEN_PICKAXE = 14;

export const items = [
  ...blocks.map(item => ({ ...item, limit: 64, placeable: true })),
  { name: 'Палочка', color: '#bd8b55', limit: 64, placeable: false, symbol: '╱' },
  { name: 'Деревянная кирка', color: '#dca46b', limit: 1, placeable: false, symbol: '⛏' },
];

export type Stack = { id: number; count: number };
export type Slots = (Stack | null)[];
export const emptySlots = (size: number): Slots => Array.from({ length: size }, () => null);

export function readSlots(value: unknown, length: number): Slots | undefined {
  if (!Array.isArray(value) || value.length !== length) return;
  if (value.every(stack => stack === null || (
    Number.isInteger(stack?.id) && stack.id > 0 && items[stack.id] &&
    Number.isInteger(stack.count) && stack.count > 0 && stack.count <= items[stack.id].limit
  ))) return value;
}

export function store(itemsToStore: Stack, inventory: Slots): boolean {
  const { id, count } = itemsToStore;
  const limit = items[id].limit;
  let capacity = 0;
  for (const slot of inventory) {
    if (!slot) capacity += limit;
    else if (slot.id === id) capacity += limit - slot.count;
  }
  if (capacity < count) return false;

  let remaining = count;
  for (const slot of inventory) {
    if (!slot || slot.id !== id) continue;
    const added = Math.min(remaining, limit - slot.count);
    slot.count += added;
    remaining -= added;
    if (!remaining) return true;
  }
  for (let index = 0; index < inventory.length; index++) {
    if (inventory[index]) continue;
    const added = Math.min(remaining, limit);
    inventory[index] = { id, count: added };
    remaining -= added;
    if (!remaining) return true;
  }
  return true;
}

type Pattern = { shaped: number[][] } | { shapeless: number[] };
type Recipe = Pattern & { result: Stack };
export const recipes: Recipe[] = [
  { shapeless: [LOG], result: { id: PLANKS, count: 4 } },
  { shaped: [[PLANKS], [PLANKS]], result: { id: STICK, count: 2 } },
  { shaped: [[PLANKS, PLANKS], [PLANKS, PLANKS]], result: { id: WORKBENCH, count: 1 } },
  {
    shaped: [[PLANKS, PLANKS, PLANKS], [0, STICK, 0], [0, STICK, 0]],
    result: { id: WOODEN_PICKAXE, count: 1 },
  },
];

export function matchRecipe(slots: Slots, size: number): Recipe | undefined {
  const actual = slots.map(stack => stack?.id ?? 0);
  return recipes.find(recipe => {
    if ('shapeless' in recipe) {
      const expected = [...recipe.shapeless].sort((a, b) => a - b);
      const present = actual.filter(Boolean).sort((a, b) => a - b);
      return present.length === expected.length && present.every((id, i) => id === expected[i]);
    }
    const pattern = recipe.shaped;
    const width = pattern[0].length;
    const height = pattern.length;
    for (let top = 0; top <= size - height; top++) {
      for (let left = 0; left <= size - width; left++) {
        const matches = (mirror: boolean) => actual.every((id, index) => {
          const y = Math.floor(index / size) - top;
          const x = index % size - left;
          return id === (pattern[y]?.[mirror ? width - 1 - x : x] ?? 0);
        });
        if (matches(false) || matches(true)) return true;
      }
    }
    return false;
  });
}
