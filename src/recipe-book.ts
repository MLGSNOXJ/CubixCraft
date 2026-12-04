import { emptySlots, type Recipe, type Slots } from './items';

export function recipeLayout(recipe: Recipe, size: number): number[] | undefined {
  if ('shapeless' in recipe) {
    if (recipe.shapeless.length > size ** 2) return;
    return Array.from({ length: size ** 2 }, (_, index) => recipe.shapeless[index] ?? 0);
  }
  if (recipe.shaped.length > size || recipe.shaped[0].length > size) return;
  return Array.from({ length: size ** 2 }, (_, index) =>
    recipe.shaped[Math.floor(index / size)]?.[index % size] ?? 0);
}

export function ingredientCounts(layout: number[]) {
  const count = new Map<number, number>();
  for (const id of layout) {
    if (id) count.set(id, (count.get(id) ?? 0) + 1);
  }
  return count;
}

export function fillRecipe(layout: number[], inventory: Slots, grid: Slots) {
  if (grid.length !== layout.length || grid.some(Boolean)) return false;
  const remaining = inventory.map(stack => stack && { ...stack });
  const result = emptySlots(layout.length);
  for (const [index, id] of layout.entries()) {
    if (!id) continue;
    const source = remaining.findIndex(stack => stack?.id === id);
    if (source < 0) return false;
    const stack = remaining[source]!;
    if (--stack.count === 0) remaining[source] = null;
    result[index] = { id, count: 1 };
  }
  inventory.splice(0, inventory.length, ...remaining);
  grid.splice(0, grid.length, ...result);
  return true;
}
