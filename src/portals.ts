import { OBSIDIAN, PORTAL, BASALT, FORTRESS_BRICK, CITADEL_BRICK, FINAL_SOCKET } from './block-ids';
import { MAX_Y, MIN_Y, type Edit, type World } from './world';

export type Cell = [number, number, number];
export type Gate = { base: Cell; axis: 'x' | 'z' };

function at({ base: [x, y, z], axis }: Gate, u: number, v: number): Cell {
  return [x + (axis === 'x' ? u : 0), y + v, z + (axis === 'z' ? u : 0)];
}

export function gateCells(gate: Gate) {
  const frame: Cell[] = [];
  const opening: Cell[] = [];
  for (let v = 0; v < 5; v++) {
    for (let u = 0; u < 4; u++) {
      const border = u === 0 || u === 3;
      const end = v === 0 || v === 4;
      if (border && end) continue;
      (border || end ? frame : opening).push(at(gate, u, v));
    }
  }
  return { frame, opening };
}

export function gateKey(gate: Gate) { return `${gate.base.join(',')}:${gate.axis}`; }

function candidates([x, y, z]: Cell, interior: boolean) {
  const gates: Gate[] = [];
  for (const axis of ['x', 'z'] as const) {
    for (let v = 0; v < 5; v++) {
      for (let u = 0; u < 4; u++) {
        const inside = u > 0 && u < 3 && v > 0 && v < 4;
        if (inside !== interior) continue;
        gates.push({ axis, base: [x - (axis === 'x' ? u : 0), y - v, z - (axis === 'z' ? u : 0)] });
      }
    }
  }
  return gates;
}

function complete(world: World, gate: Gate) {
  return gate.base[1] > MIN_Y && gate.base[1] + 4 <= MAX_Y &&
    gateCells(gate).frame.every(cell => world.getBase(...cell) === OBSIDIAN);
}

export function activeGate(world: World, gate: Gate) {
  return complete(world, gate) && gateCells(gate).opening.every(cell => world.getBase(...cell) === PORTAL);
}

export function igniteGate(world: World, hit: Cell) {
  if (world.getBase(...hit) !== OBSIDIAN) return false;
  const gate = candidates(hit, false).find(gate => complete(world, gate) &&
    gateCells(gate).opening.every(cell => world.get(...cell) === 0));
  if (!gate) return false;
  world.setMany(gateCells(gate).opening.map(cell => [...cell, PORTAL]));
  return true;
}

export function gateAt(world: World, cell: Cell) {
  if (world.getBase(...cell) !== PORTAL) return;
  return candidates(cell, true).find(gate => activeGate(world, gate));
}

export function portalsBrokenBy(world: World, cell: Cell): Edit[] {
  return candidates(cell, false).filter(gate => gateCells(gate).frame.some(block => block.every((coordinate, i) => coordinate === cell[i])) &&
    activeGate(world, gate))
    .flatMap(gate => gateCells(gate).opening.map(cell => [...cell, 0] as Edit));
}

export function arrival(gate: Gate): Cell {
  const [x, y, z] = at(gate, 1, 1);
  return gate.axis === 'x' ? [x, y, z + 1] : [x + 1, y, z];
}

export function createArrivalGate(world: World, x: number, z: number, axis: Gate['axis']) {
  for (let radius = 0; radius <= 24; radius += 4) {
    for (const [dx, dz] of radius ? [[radius,0],[-radius,0],[0,radius],[0,-radius]] : [[0,0]]) {
      const cx = x + dx;
      const cz = z + dz;
      const pad: [number, number][] = [];
      for (let u = -1; u <= 4; u++) for (let side = -1; side <= 2; side++) {
        pad.push([cx + (axis === 'x' ? u : side), cz + (axis === 'z' ? u : side)]);
      }
      const y = Math.max(world.realm === 'depths' ? 4 : 9,
        ...pad.map(([px, pz]) => world.column(px, pz).height)) + 1;
      if (y + 4 > (world.realm === 'depths' ? 29 : MAX_Y)) continue;
      const edits: Edit[] = [];
      let clear = true;
      for (const [px, pz] of pad) {
        for (let by = y - 1; by <= y + 4; by++) {
          const id = world.getBase(px, by, pz);
          if (world.hasEdit(px, by, pz) || id === PORTAL || id === FORTRESS_BRICK || id === CITADEL_BRICK || id === FINAL_SOCKET) clear = false;
          edits.push([px, by, pz, by === y - 1 ? (world.realm === 'depths' ? BASALT : 3) : 0]);
        }
      }
      if (!clear) continue;
      const gate: Gate = { axis, base: [cx, y, cz] };
      const { frame, opening } = gateCells(gate);
      const approach: Edit[] = [];
      for (const u of [1, 2]) {
        for (const side of [-1, 1]) {
          approach.push([cx + (axis === 'x' ? u : side), y, cz + (axis === 'z' ? u : side),
            world.realm === 'depths' ? BASALT : 3]);
        }
      }
      world.setMany([...edits, ...approach, ...frame.map(cell => [...cell, OBSIDIAN] as Edit),
        ...opening.map(cell => [...cell, PORTAL] as Edit)]);
      return gate;
    }
  }
}
