import { HIDE, armorId, armorSets } from './armor';
import { COAL_ORE, IRON_ORE, FURNACE, DIAMOND_ORE, TORCH, OBSIDIAN, GRAVEL, ASH, EMBER, SPORE, DUNE, BASALT, FORTRESS_BRICK, CITADEL_BRICK, CHEST, GLASS, SMOOTH_STONE, STONE_BRICKS, SANDSTONE, POLISHED_BASALT, PARQUET, GRAVEL_TILES } from './block-ids';
import { blocks } from './world';

export const LOG = 5;
export const PLANKS = 10;
export const WORKBENCH = 11;
export const COBBLESTONE = 12;
export const STICK = 13;
export const WOODEN_PICKAXE = 14;
export const COAL = 18;
export const RAW_IRON = 19;
export const IRON_INGOT = 20;
export const STONE_PICKAXE = 21;
export const IRON_PICKAXE = 22;
export const DIAMOND = 24;
export const DIAMOND_PICKAXE = 25;
export const BUCKET = 29;
export const WATER_BUCKET = 30;
export const LAVA_BUCKET = 31;
export const FLINT = 33;
export const FIRESTARTER = 34;
export const HEAT_ROD = 42;
export const HEAT_POWDER = 43;
export const STONE_SWORD = 44;
export const IRON_SWORD = 45;
export const SHADOW_PEARL = 46;
export const SEEKER_EYE = 47;
export const ISLAND_TROPHY = 53;
export const BOW = 54;
export const ARROW = 55;
export const FIBER = 56;
export const RAW_BOAR = 57;
export const COOKED_BOAR = 58;
export const RAW_BIRD = 59;
export const COOKED_BIRD = 60;
export const FEATHER = 61;
export const STONE_HOE = 68;
export const SEEDS = 69;
export const WHEAT = 70;
export const BREAD = 71;
export const WOODEN_AXE = 80;
export const STONE_AXE = 81;
export const IRON_AXE = 82;
export const WOODEN_SHOVEL = 83;
export const STONE_SHOVEL = 84;
export const IRON_SHOVEL = 85;
export const axes = [WOODEN_AXE, STONE_AXE, IRON_AXE];
export const shovels = [WOODEN_SHOVEL, STONE_SHOVEL, IRON_SHOVEL];
export const foodPoints: Record<number, number> = {
  [RAW_BOAR]: 2, [COOKED_BOAR]: 7, [RAW_BIRD]: 2, [COOKED_BIRD]: 5, [BREAD]: 5,
};

export const items = [
  ...blocks.map(item => ({ ...item, limit: 64, placeable: true })),
  { name: 'Палочка', color: '#bd8b55', limit: 64, placeable: false },
  { name: 'Деревянная кирка', color: '#dca46b', limit: 1, placeable: false },
  { name: 'Угольная руда', color: '#5e6970', limit: 64, placeable: true },
  { name: 'Железная руда', color: '#a97d66', limit: 64, placeable: true },
  { name: 'Печь', color: '#626970', limit: 64, placeable: true },
  { name: 'Уголь', color: '#38414a', limit: 64, placeable: false },
  { name: 'Необработанное железо', color: '#b9866a', limit: 64, placeable: false },
  { name: 'Железный слиток', color: '#c4d2d4', limit: 64, placeable: false },
  { name: 'Каменная кирка', color: '#84919e', limit: 1, placeable: false },
  { name: 'Железная кирка', color: '#c4d2d4', limit: 1, placeable: false },
  { name: 'Алмазная руда', color: '#569eaa', limit: 64, placeable: true },
  { name: 'Алмаз', color: '#72e1d7', limit: 64, placeable: false },
  { name: 'Алмазная кирка', color: '#72e1d7', limit: 1, placeable: false },
  { name: 'Факел', color: '#feb55b', limit: 64, placeable: true },
  { name: 'Лава', color: '#ed7131', limit: 64, placeable: false },
  { name: 'Обсидиан', color: '#402e5e', limit: 64, placeable: true },
  { name: 'Ведро', color: '#aeb9c4', limit: 16, placeable: false },
  { name: 'Ведро воды', color: '#69a9cf', limit: 1, placeable: false },
  { name: 'Ведро лавы', color: '#ed7131', limit: 1, placeable: false },
  { name: 'Гравий', color: '#8f8781', limit: 64, placeable: true },
  { name: 'Кремень', color: '#4d5364', limit: 64, placeable: false },
  { name: 'Огниво', color: '#aeb8bf', limit: 1, placeable: false },
  { name: 'Портал', color: '#ac74e9', limit: 1, placeable: false },
  { name: 'Пепельный камень', color: '#795051', limit: 64, placeable: true },
  { name: 'Жароцвет', color: '#b95d50', limit: 64, placeable: true },
  { name: 'Сумрачный нарост', color: '#477774', limit: 64, placeable: true },
  { name: 'Пепельный песок', color: '#a87f65', limit: 64, placeable: true },
  { name: 'Базальт', color: '#454354', limit: 64, placeable: true },
  { name: 'Крепостной кирпич', color: '#52383e', limit: 64, placeable: true },
  { name: 'Жаровой стержень', color: '#f18543', limit: 64, placeable: false },
  { name: 'Жаровой порошок', color: '#eb994f', limit: 64, placeable: false },
  { name: 'Каменный меч', color: '#a1aab2', limit: 1, placeable: false },
  { name: 'Железный меч', color: '#c4d2d4', limit: 1, placeable: false },
  { name: 'Теневая жемчужина', color: '#58a29c', limit: 16, placeable: false },
  { name: 'Око проводника', color: '#8bbe91', limit: 64, placeable: false },
  { name: 'Кирпич цитадели', color: '#899384', limit: 64, placeable: true },
  { name: 'Гнездо печати', color: '#6f8c79', limit: 64, placeable: false },
  { name: 'Заполненное гнездо', color: '#9dc99c', limit: 64, placeable: false },
  { name: 'Островной портал', color: '#a285d9', limit: 1, placeable: false },
  { name: 'Светлый островной камень', color: '#b8af98', limit: 64, placeable: true },
  { name: 'Сердце Стеклокрыла', color: '#b6a4e7', limit: 1, placeable: false },
  { name: 'Лук', color: '#bf9c71', limit: 1, placeable: false },
  { name: 'Стрела', color: '#aeb8bf', limit: 64, placeable: false },
  { name: 'Растительное волокно', color: '#aebc8d', limit: 64, placeable: false },
  { name: 'Сырое мясо кабана', color: '#b36964', limit: 64, placeable: false },
  { name: 'Жареное мясо кабана', color: '#bd7e54', limit: 64, placeable: false },
  { name: 'Сырое мясо птицы', color: '#d79883', limit: 64, placeable: false },
  { name: 'Жареное мясо птицы', color: '#cf9757', limit: 64, placeable: false },
  { name: 'Перо', color: '#ddd1b8', limit: 64, placeable: false },
  { name: 'Грядка', color: '#926443', limit: 64, placeable: false },
  { name: 'Влажная грядка', color: '#694732', limit: 64, placeable: false },
  { name: 'Ростки пшеницы', color: '#68a344', limit: 64, placeable: false },
  { name: 'Молодая пшеница', color: '#87aa49', limit: 64, placeable: false },
  { name: 'Зеленеющая пшеница', color: '#b5b95a', limit: 64, placeable: false },
  { name: 'Спелая пшеница', color: '#e8b859', limit: 64, placeable: false },
  { name: 'Каменная мотыга', color: '#87949b', limit: 1, placeable: false },
  { name: 'Семена пшеницы', color: '#649346', limit: 64, placeable: false },
  { name: 'Пшеница', color: '#e3b354', limit: 64, placeable: false },
  { name: 'Хлеб', color: '#cb8d48', limit: 64, placeable: false },
  { name: 'Сундук', color: '#ad7649', limit: 64, placeable: true },
  { name: 'Стекло', color: '#b3d8d6', limit: 64, placeable: true },
  { name: 'Гладкий камень', color: '#9da7a4', limit: 64, placeable: true },
  { name: 'Каменные кирпичи', color: '#85918c', limit: 64, placeable: true },
  { name: 'Песчаник', color: '#cba674', limit: 64, placeable: true },
  { name: 'Полированный базальт', color: '#545061', limit: 64, placeable: true },
  { name: 'Паркет', color: '#bf864e', limit: 64, placeable: true },
  { name: 'Гравийная плитка', color: '#93817a', limit: 64, placeable: true },
  { name: 'Деревянный топор', color: '#dca46b', limit: 1, placeable: false },
  { name: 'Каменный топор', color: '#84919e', limit: 1, placeable: false },
  { name: 'Железный топор', color: '#c4d2d4', limit: 1, placeable: false },
  { name: 'Деревянная лопата', color: '#dca46b', limit: 1, placeable: false },
  { name: 'Каменная лопата', color: '#84919e', limit: 1, placeable: false },
  { name: 'Железная лопата', color: '#c4d2d4', limit: 1, placeable: false },
  { name: 'Кабанья кожа', color: '#ad7959', limit: 64, placeable: false },
  ...armorSets.flatMap(({ names, colors }) => names.map(name => ({
    name, color: colors[1], limit: 1, placeable: false,
  }))),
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
export type Recipe = Pattern & { result: Stack };
export const recipes: Recipe[] = [
  ...[HIDE, IRON_INGOT, DIAMOND].flatMap((material, tier) => [
    [[material, material, material], [material, 0, material]],
    [[material, 0, material], [material, material, material], [material, material, material]],
    [[material, material, material], [material, 0, material], [material, 0, material]],
    [[material, 0, material], [material, 0, material]],
  ].map((shaped, slot) => ({ shaped, result: { id: armorId(tier, slot), count: 1 } }))),
  ...[[SMOOTH_STONE, STONE_BRICKS], [4, SANDSTONE], [BASALT, POLISHED_BASALT],
    [GRAVEL, GRAVEL_TILES]].map(([material, id]) => ({
    shaped: [[material, material], [material, material]], result: { id, count: 4 },
  })),
  { shaped: [[PLANKS, PLANKS]], result: { id: PARQUET, count: 2 } },
  ...[PLANKS, COBBLESTONE, IRON_INGOT].flatMap((material, tier) => [
    { shaped: [[material, material], [material, STICK], [0, STICK]], result: { id: axes[tier], count: 1 } },
    { shaped: [[material], [STICK], [STICK]], result: { id: shovels[tier], count: 1 } },
  ]),
  { shaped: [[PLANKS, PLANKS, PLANKS], [PLANKS, 0, PLANKS], [PLANKS, PLANKS, PLANKS]], result: { id: CHEST, count: 1 } },
  { shaped: [[COBBLESTONE, COBBLESTONE], [0, STICK], [0, STICK]], result: { id: STONE_HOE, count: 1 } },
  { shaped: [[WHEAT, WHEAT, WHEAT]], result: { id: BREAD, count: 1 } },
  { shapeless: [6], result: { id: FIBER, count: 2 } },
  { shaped: [[0, STICK, FIBER], [STICK, 0, FIBER], [0, STICK, FIBER]], result: { id: BOW, count: 1 } },
  { shaped: [[FLINT], [STICK], [FEATHER]], result: { id: ARROW, count: 4 } },
  { shaped: [[FLINT], [STICK], [FIBER]], result: { id: ARROW, count: 4 } },
  { shapeless: [SHADOW_PEARL, HEAT_POWDER], result: { id: SEEKER_EYE, count: 1 } },
  { shapeless: [HEAT_ROD], result: { id: HEAT_POWDER, count: 2 } },
  { shaped: [[COBBLESTONE], [COBBLESTONE], [STICK]], result: { id: STONE_SWORD, count: 1 } },
  { shaped: [[IRON_INGOT], [IRON_INGOT], [STICK]], result: { id: IRON_SWORD, count: 1 } },
  { shapeless: [IRON_INGOT, FLINT], result: { id: FIRESTARTER, count: 1 } },
  { shaped: [[IRON_INGOT, 0, IRON_INGOT], [0, IRON_INGOT, 0]], result: { id: BUCKET, count: 1 } },
  { shaped: [[COAL], [STICK]], result: { id: TORCH, count: 4 } },
  { shapeless: [LOG], result: { id: PLANKS, count: 4 } },
  { shaped: [[PLANKS], [PLANKS]], result: { id: STICK, count: 2 } },
  { shaped: [[PLANKS, PLANKS], [PLANKS, PLANKS]], result: { id: WORKBENCH, count: 1 } },
  {
    shaped: [[COBBLESTONE, COBBLESTONE, COBBLESTONE], [COBBLESTONE, 0, COBBLESTONE],
      [COBBLESTONE, COBBLESTONE, COBBLESTONE]],
    result: { id: FURNACE, count: 1 },
  },
  ...[
    [PLANKS, WOODEN_PICKAXE],
    [COBBLESTONE, STONE_PICKAXE],
    [IRON_INGOT, IRON_PICKAXE],
    [DIAMOND, DIAMOND_PICKAXE],
  ].map(([material, pickaxe]) => ({
    shaped: [[material, material, material], [0, STICK, 0], [0, STICK, 0]],
    result: { id: pickaxe, count: 1 },
  })),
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
