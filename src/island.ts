import { ISLAND_STONE, OBSIDIAN } from './block-ids';

export type IslandCell = [number, number, number];
export const ISLAND_FLOOR = 7;
export const ISLAND_SPAWN: IslandCell = [0, ISLAND_FLOOR + 1, 21];
export const CRYSTALS: IslandCell[] = [
  [-11, 13, -7], [0, 15, -13], [11, 12, -6], [12, 14, 8], [-12, 13, 8],
];

export function islandColumn(x: number, z: number) {
  const edge = 27.1 + Math.sin(x * .43) * 1.15 + Math.cos(z * .38) * .85;
  const radius = Math.hypot(x, z);
  const height = radius < edge ? ISLAND_FLOOR - Math.max(0, Math.floor((radius - 23) * .5)) : -33;
  return { height, top: ISLAND_STONE, biome: 'Обсидиановый остров', tree: 0 };
}

export function islandBlock(x: number, y: number, z: number, height: number) {
  for (const [px, py, pz] of CRYSTALS) {
    if (y >= ISLAND_FLOOR && y < py && Math.abs(px - x) <= 1 && Math.abs(pz - z) <= 1) return OBSIDIAN;
  }
  if (height < -32 || y > height) return 0;
  return y >= Math.floor((Math.hypot(x, z) - 25) * .65) ? ISLAND_STONE : 0;
}

export function exitCells(): IslandCell[] {
  return [[0, 8, 0], [1, 8, 0], [-1, 8, 0], [0, 8, 1], [0, 8, -1]];
}
