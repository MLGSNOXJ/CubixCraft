import { CITADEL_BRICK, FINAL_SOCKET, TORCH } from './block-ids';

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
