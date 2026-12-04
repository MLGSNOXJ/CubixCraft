import { CROP_FIRST, CROP_RIPE, FARMLAND, WATER, WET_FARMLAND, isCrop, isFarmland } from './block-ids';
import { SEEDS, WHEAT, type Stack } from './items';
import type { Cell } from './portals';
import { MAX_Y, MIN_Y, type Edit, type World } from './world';

export type SavedFarm = { cell: Cell; age: number };
const MATURITY = 72;
const above = ([x, y, z]: Cell): Cell => [x, y + 1, z];
const below = ([x, y, z]: Cell): Cell => [x, y - 1, z];

export class Farms {
  private plots = new Map<string, SavedFarm>();
  private elapsed = 0;

  constructor(private world: World, saved?: SavedFarm[]) {
    for (const plot of Array.isArray(saved) ? saved : []) {
      if (!Array.isArray(plot?.cell) || plot.cell.length !== 3 || !plot.cell.every(Number.isSafeInteger) ||
          plot.cell[1] <= MIN_Y || plot.cell[1] >= MAX_Y || !Number.isFinite(plot.age) ||
          !isFarmland(world.getBase(...plot.cell))) continue;
      this.plots.set(plot.cell.join(','), { cell: plot.cell, age: Math.max(0, Math.min(MATURITY, plot.age)) });
    }
  }

  serialize() { return Array.from(this.plots.values()); }

  till(cell: Cell) {
    const id = this.world.getBase(...cell);
    if ((id !== 1 && id !== 2) || cell[1] >= MAX_Y || this.world.get(...above(cell))) return false;
    this.world.set(...cell, this.waterNear(cell) ? WET_FARMLAND : FARMLAND);
    this.plots.set(cell.join(','), { cell, age: 0 });
    return true;
  }

  plant(cell: Cell, target: Cell) {
    const crop = above(cell);
    if (crop.some((coordinate, i) => coordinate !== target[i]) || crop[1] > MAX_Y ||
        !isFarmland(this.world.getBase(...cell)) || this.world.get(...crop)) return false;
    this.world.set(...crop, CROP_FIRST);
    this.plots.set(cell.join(','), { cell, age: 0 });
    return true;
  }

  remove(cell: Cell, block: number, edits: Edit[]): Stack[] {
    const soil = isCrop(block) ? below(cell) : cell;
    const plot = this.plots.get(soil.join(','));
    if (isCrop(block)) {
      if (plot) plot.age = 0;
      return this.harvest(block);
    }
    if (!isFarmland(block)) return [];
    this.plots.delete(soil.join(','));
    const crop = above(soil);
    const cropBlock = this.world.getBase(...crop);
    if (!isCrop(cropBlock)) return [];
    edits.push([...crop, 0]);
    return this.harvest(cropBlock);
  }

  tick(seconds: number, player: { x: number; y: number; z: number }) {
    this.elapsed += seconds;
    if (this.elapsed < 1) return false;
    const elapsed = this.elapsed;
    this.elapsed = 0;
    const edits: Edit[] = [];
    let changed = false;
    for (const [key, plot] of this.plots) {
      const { cell: [x, y, z], cell } = plot;
      if ((x - player.x) ** 2 + (y - player.y) ** 2 + (z - player.z) ** 2 > 35 ** 2) continue;
      const soil = this.world.getBase(...cell);
      if (!isFarmland(soil)) {
        this.plots.delete(key);
        changed = true;
        continue;
      }
      const wet = this.waterNear(cell);
      const nextSoil = wet ? WET_FARMLAND : FARMLAND;
      if (soil !== nextSoil) edits.push([...cell, nextSoil]);
      const crop = above(cell);
      const stage = this.world.getBase(...crop);
      if (!isCrop(stage) || stage === CROP_RIPE) continue;
      plot.age = Math.min(MATURITY, plot.age + elapsed * (wet ? 2 : 1));
      const nextStage = CROP_FIRST + Math.floor(plot.age / (MATURITY / 3));
      if (stage !== nextStage) edits.push([...crop, nextStage]);
      changed = true;
    }
    if (edits.length) this.world.setMany(edits);
    return changed || edits.length > 0;
  }

  private waterNear([x, y, z]: Cell) {
    for (let dx = -4; dx <= 4; dx++) {
      for (let dz = -4; dz <= 4; dz++) {
        if (this.world.get(x + dx, y, z + dz) === WATER ||
            this.world.get(x + dx, y + 1, z + dz) === WATER) return true;
      }
    }
    return false;
  }

  private harvest(block: number): Stack[] {
    return block === CROP_RIPE ? [{ id: WHEAT, count: 1 }, { id: SEEDS, count: 2 }] : [{ id: SEEDS, count: 1 }];
  }
}
