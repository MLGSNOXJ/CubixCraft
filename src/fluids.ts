import { LAVA, OBSIDIAN, WATER } from './block-ids';
import type { Edit, World } from './world';

type Cell = [number, number, number];
const neighbors: Cell[] = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];

export function liquid(id: number): id is typeof WATER | typeof LAVA {
  return id === WATER || id === LAVA;
}

export function pouredBlocks(world: World, [x, y, z]: Cell, id: typeof WATER | typeof LAVA): Edit[] {
  const opposite = id === WATER ? LAVA : WATER;
  const touching = neighbors.map(([dx, dy, dz]): Cell => [x + dx, y + dy, z + dz])
    .filter(cell => world.get(...cell) === opposite);
  if (id === LAVA && touching.length) return [[x, y, z, OBSIDIAN]];
  return [[x, y, z, id], ...touching.map((cell): Edit => [...cell, OBSIDIAN])];
}
