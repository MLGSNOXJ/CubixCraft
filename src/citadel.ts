import type { Edit, World } from './world';
import { CITADEL_BRICK, FINAL_SOCKET, SEALED_SOCKET, FINAL_GATE, TORCH } from './block-ids';

const SPACING = 144;
const FLOOR = -12;
const RAMP_START = 43;
const HALL_FRONT = 7;

export function citadelNear(x: number, z: number) {
  return {
    x: Math.round((x - 48) / SPACING) * SPACING + 48,
    z: Math.round((z + 46) / SPACING) * SPACING - 46,
    floor: FLOOR,
  };
}

export function citadelEntrance(x: number, z: number) {
  const temple = citadelNear(x, z - RAMP_START);
  return { x: temple.x, z: temple.z + RAMP_START };
}

function rampFloor(v: number, x: number, z: number, heightAt: (x: number, z: number) => number) {
  const start = Math.max(9, Math.min(FLOOR + RAMP_START - HALL_FRONT, heightAt(x, z + RAMP_START + 1)));
  return Math.round(FLOOR + (start - FLOOR) * (v - HALL_FRONT) / (RAMP_START - HALL_FRONT));
}

export function citadelTop(x: number, z: number, heightAt: (x: number, z: number) => number) {
  const center = citadelNear(x, z);
  const v = z - center.z;
  if (v >= HALL_FRONT && v <= RAMP_START && Math.abs(x - center.x) <= 2) {
    return rampFloor(v, center.x, center.z, heightAt) + 4;
  }
  return FLOOR + 6;
}

export function citadelBlock(x: number, y: number, z: number,
  heightAt: (x: number, z: number) => number): number | undefined {
  const { x: centerX, z: centerZ } = citadelNear(x, z);
  const u = x - centerX;
  const v = z - centerZ;
  const width = Math.abs(u);
  if (v >= HALL_FRONT && v <= RAMP_START && width <= 2) {
    const step = rampFloor(v, centerX, centerZ, heightAt);
    if (y === step) return CITADEL_BRICK;
    if (y < step + 1 || y > step + 4) return;
    if (width === 2 || (v < RAMP_START - 2 && y === step + 4)) return CITADEL_BRICK;
    return y === step + 1 && u === -1 && v % 7 === 0 ? TORCH : 0;
  }
  if (width > 8 || Math.abs(v) > 6) return;
  if (y === FLOOR || y === FLOOR + 6) return CITADEL_BRICK;
  if (y <= FLOOR || y >= FLOOR + 6) return;
  if (width === 8 || Math.abs(v) === 6) {
    return v === 6 && width <= 1 && y <= FLOOR + 3 ? 0 : CITADEL_BRICK;
  }
  const altarX = Math.abs(u - 3);
  const altarZ = Math.abs(v + 1);
  if (y === FLOOR + 1 && (altarX === 2 && altarZ < 2 || altarZ === 2 && altarX < 2)) return FINAL_SOCKET;
  if (y === FLOOR + 1 && width >= 2 && width <= 6 && Math.abs(v) === 5 && u % 3 === 0) return TORCH;
  return 0;
}

export function sealAt(x: number, y: number, z: number) {
  const temple = citadelNear(x, z);
  if (y !== temple.floor + 1) return;
  const centerX = temple.x + 3;
  const centerZ = temple.z - 1;
  const sockets: [number, number, number][] = [];
  const opening: [number, number, number][] = [];
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    const cell: [number, number, number] = [centerX + dx, y, centerZ + dz];
    const a = Math.abs(dx);
    const b = Math.abs(dz);
    if (a === 2 && b === 2) continue;
    (a === 2 || b === 2 ? sockets : opening).push(cell);
  }
  if (!sockets.some(([sx, , sz]) => sx === x && sz === z)) return;
  return { sockets, opening, home: [temple.x, y, temple.z + 4] as [number, number, number] };
}

export function sealHome(x: number, z: number): [number, number, number] {
  const temple = citadelNear(x, z);
  return [temple.x, temple.floor + 1, temple.z + 4];
}

export function fillSeal(world: World, cell: [number, number, number]) {
  const seal = sealAt(...cell);
  if (!seal || world.realm !== 'overworld' || world.getBase(...cell) !== FINAL_SOCKET) return;
  const count = 1 + seal.sockets.filter(socket => world.getBase(...socket) === SEALED_SOCKET).length;
  if (count === seal.sockets.length && seal.opening.some(block => world.get(...block) !== 0)) {
    return { blocked: true, count: count - 1 };
  }
  world.setMany([[...cell, SEALED_SOCKET], ...(count === seal.sockets.length ?
    seal.opening.map((block): Edit => [...block, FINAL_GATE]) : [])]);
  return { blocked: false, count };
}
