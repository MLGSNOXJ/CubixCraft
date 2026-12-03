import { createNoise2D } from 'simplex-noise';

let seed = 19377;
const shoreline = createNoise2D(() => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
});

export type Lake = { floor: number; level: number; roof: number; interior: boolean };

function basin(x: number, z: number, anchorX: number, anchorZ: number, spacing: number, sizeX: number, sizeZ: number) {
  const gx = Math.round((x - anchorX) / spacing);
  const gz = Math.round((z - anchorZ) / spacing);
  const cx = gx * spacing + anchorX;
  const cz = gz * spacing + anchorZ;
  const shape = Math.sqrt(((x - cx) / sizeX) ** 2 + ((z - cz) / sizeZ) ** 2);
  return { cx, cz, shape: shape + (shape < 1.65 ? shoreline(x / 5, z / 5) * .17 : 0) };
}

export function surfaceLake(x: number, z: number, heightAt: (x: number, z: number) => number): Lake | undefined {
  const { cx, cz, shape } = basin(x, z, 23, 19, 96, 7.5, 6);
  if (shape > 1.24) return;
  const centerHeight = heightAt(cx, cz);
  const level = Math.max(10, centerHeight - 1);
  if (centerHeight < 9 && (cx !== 23 || cz !== 19)) return;
  const interior = shape < 1;
  return { level, interior, roof: level, floor: interior ? level - 1 - Math.floor((1 - shape) * 3) : level + 1 };
}

export function caveLake(x: number, z: number): Lake | undefined {
  const { shape } = basin(x, z, 12, -38, 64, 8, 6.5);
  if (shape > 1.30) return;
  const level = -23;
  const interior = shape < 1;
  return {
    level, interior,
    floor: interior ? level - 1 - Math.floor((1 - shape) * 3) : level + 1,
    roof: level + Math.round(3 + 5 * Math.sqrt(Math.max(0, 1 - (shape / 1.31) ** 2))),
  };
}
