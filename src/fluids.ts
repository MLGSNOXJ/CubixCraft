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
    .filter(cell => world.getBase(...cell) === opposite);
  if (id === LAVA && touching.length) return [[x, y, z, OBSIDIAN]];
  return [[x, y, z, id], ...touching.map((cell): Edit => [...cell, OBSIDIAN])];
}

type Liquid = typeof WATER | typeof LAVA;
type FlowCell = { cell: Cell; id: Liquid; level: number; steps: number; falling: boolean };
type ReadBlock = (x: number, y: number, z: number) => number;
const MAX_HORIZONTAL_FLOW = 6;
const horizontal = neighbors.filter(([, y]) => y === 0);
const cellKey = ([x, y, z]: Cell) => `${x},${y},${z}`;
const offset = ([x, y, z]: Cell, [dx, dy, dz]: Cell): Cell => [x + dx, y + dy, z + dz];

export class FluidFlow {
  private roots = new Map<string, Cell>();
  private activeRoots: Cell[] = [];
  private cells = new Map<string, FlowCell>();
  private heights = new Map<string, number>();
  private changes: { key: string; cell: Cell; value?: FlowCell; at: number }[] = [];
  private nextChange = 0;
  private clock = 0;
  private dirty = true;
  private center = '';

  constructor(private read: ReadBlock, private bottom: number, private top: number, private lavaDelay = .25) {}

  noteEdit(cell: Cell) {
    this.roots.set(cellKey(cell), cell);
    this.dirty = true;
  }

  get(x: number, y: number, z: number) { return this.cells.get(`${x},${y},${z}`); }
  height(x: number, z: number) { return this.heights.get(`${x},${z}`) ?? this.bottom; }

  private plan(cx: number, cz: number) {
    const inside = ([x, y, z]: Cell) =>
      y > this.bottom && y <= this.top && Math.abs(x - cx) <= 48 && Math.abs(z - cz) <= 48;
    const sources = new Map<string, Cell>();
    const queue: FlowCell[] = [];
    for (const root of this.roots.values()) {
      if (!inside(root)) continue;
      for (const cell of [root, ...neighbors.map(direction => offset(root, direction))]) {
        const key = cellKey(cell);
        if (!inside(cell) || sources.has(key)) continue;
        const id = this.read(...cell);
        if (!liquid(id)) continue;
        sources.set(key, cell);
        queue.push({ cell, id, level: 0, steps: 0, falling: false });
      }
    }
    this.activeRoots = [...sources.values()];

    const best = new Map<string, FlowCell>();
    for (let i = 0; i < queue.length; i++) {
      const flow = queue[i];
      if (flow.steps && best.get(cellKey(flow.cell)) !== flow) continue;
      const below = offset(flow.cell, [0, -1, 0]);
      const materialBelow = this.read(...below);
      const vertical = !materialBelow && inside(below);
      const next = vertical ? [below] : horizontal.map(direction => offset(flow.cell, direction));
      const level = vertical ? 0 : flow.level + 1;
      if (level > MAX_HORIZONTAL_FLOW) continue;
      for (const cell of next) {
        if (!inside(cell) || this.read(...cell) !== 0) continue;
        const key = cellKey(cell);
        const existing = best.get(key);
        if (existing && (existing.id !== flow.id || existing.level <= level)) continue;
        const value = { cell, id: flow.id, level, steps: flow.steps + 1, falling: vertical };
        best.set(key, value);
        queue.push(value);
      }
    }

    const pending = new Map(this.changes.slice(this.nextChange).map(change => [change.key, change]));
    const clock = this.clock;
    this.changes = [];
    this.nextChange = 0;
    this.clock = 0;
    for (const [key, value] of this.cells) {
      if (!best.has(key)) this.changes.push({ key, cell: value.cell, at: 0 });
    }
    for (const [key, value] of best) {
      const previous = this.cells.get(key);
      if (previous?.id === value.id && previous.level === value.level && previous.falling === value.falling) continue;
      const duration = value.steps * (value.id === WATER ? .09 : this.lavaDelay);
      const old = pending.get(key);
      const remaining = old?.value?.id === value.id && old.value.steps === value.steps ?
        Math.max(0, old.at - clock) : duration;
      this.changes.push({ key, cell: value.cell, value, at: previous ? 0 : remaining });
    }
    this.changes.sort((a, b) => a.at - b.at);
  }

  update(x: number, z: number, elapsed: number, canHarden: (cell: Cell) => boolean) {
    const cx = Math.floor(x / 16) * 16 + 8;
    const cz = Math.floor(z / 16) * 16 + 8;
    const center = `${cx},${cz}`;
    if (this.dirty || center !== this.center) {
      this.center = center;
      this.dirty = false;
      this.plan(cx, cz);
    }

    this.clock += elapsed;
    const changed: Cell[] = [];
    while (this.nextChange < this.changes.length && this.changes[this.nextChange].at <= this.clock) {
      const { cell, key, value } = this.changes[this.nextChange++];
      if (value) this.cells.set(key, value);
      else this.cells.delete(key);
      changed.push(cell);
    }
    if (changed.length) {
      this.heights.clear();
      for (const { cell: [x, y, z] } of this.cells.values()) {
        const column = `${x},${z}`;
        this.heights.set(column, Math.max(y, this.heights.get(column) ?? this.bottom));
      }
    }

    const readFlow = (cell: Cell) => this.read(...cell) || this.cells.get(cellKey(cell))?.id || 0;
    const solidified = new Map<string, Edit>();
    const cool = (source: Cell, block: number) => {
      if (canHarden(source)) solidified.set(cellKey(source), [...source, block]);
    };
    const contactCells = [...this.activeRoots, ...Array.from(this.cells.values(), flow => flow.cell)];
    for (const cell of contactCells) {
      const id = readFlow(cell);
      if (!liquid(id)) continue;
      for (const direction of neighbors) {
        const adjacent = offset(cell, direction);
        const other = readFlow(adjacent);
        if (id === LAVA && other === WATER) cool(cell, this.read(...cell) === LAVA ? OBSIDIAN : 12);
        if (id === WATER && other === LAVA) cool(adjacent, this.read(...adjacent) === LAVA ? OBSIDIAN : 12);
      }
    }
    return { changed, solidified: [...solidified.values()] };
  }
}
