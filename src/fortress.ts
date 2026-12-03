import { FORTRESS_BRICK, TORCH } from './block-ids';

const SPACING = 96;
const FLOOR = 16;

export function fortressNear(x: number, z: number) {
  return {
    x: Math.round((x - 18) / SPACING) * SPACING + 18,
    z: Math.round((z + 18) / SPACING) * SPACING - 18,
    floor: FLOOR,
  };
}

export function fortressBlock(x: number, y: number, z: number, heightAt: (x: number, z: number) => number): number | undefined {
  const center = fortressNear(x, z);
  const u = x - center.x;
  const v = z - center.z;
  const width = Math.abs(v);
  if (u >= -22 && u <= -8 && width <= 2) {
    const start = Math.max(3, Math.min(FLOOR, heightAt(center.x - 22, center.z) + 1));
    const ramp = Math.round(start + (FLOOR - start) * (u + 22) / 14);
    if (y === ramp || (y < ramp && u % 4 === 0 && v === 0)) return FORTRESS_BRICK;
    if (y === ramp + 1 && width === 2) return FORTRESS_BRICK;
    if (y > ramp && y <= ramp + 3) return 0;
  }
  if (Math.abs(u) > 7 || width > 6) return;
  if (y < FLOOR && Math.abs(u) === 7 && (width === 6 || v === 0)) return FORTRESS_BRICK;
  if (y === FLOOR || y === FLOOR + 6) return FORTRESS_BRICK;
  if (y < FLOOR + 1 || y > FLOOR + 5) return;
  if (Math.abs(u) === 7 || width === 6) {
    const entrance = u === -7 && width <= 1 && y <= FLOOR + 3;
    const slit = width === 6 && [2, 5].includes(Math.abs(u)) && y === FLOOR + 3;
    return entrance || slit ? 0 : FORTRESS_BRICK;
  }
  if ((u === -3 || u === 4) && width >= 2 && y < FLOOR + 4) return FORTRESS_BRICK;
  if (y === FLOOR + 1 && width === 5 && [1, 6].includes(Math.abs(u))) return TORCH;
  return 0;
}
