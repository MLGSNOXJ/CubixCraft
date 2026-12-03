import { createNoise3D } from 'simplex-noise';

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const tunnels = createNoise3D(random(4111));
const branches = createNoise3D(random(7307));
const rooms = createNoise3D(random(9059));

export function caveColumn(x: number, z: number, bottom: number, surface: number,
  heightAt: (x: number, z: number) => number, offsetX = 0, offsetZ = 0) {
  const carved = new Uint8Array(surface - bottom + 1);
  // One ramp per region provides a walkable route into a larger chamber.
  const entranceX = Math.round((x - 8) / 64) * 64 + 8;
  const entranceZ = Math.round((z + 16) / 64) * 64 - 9;
  const along = entranceZ - z;
  const bend = entranceX + Math.round(2 * Math.sin(Math.max(0, along) / 6));
  const across = Math.abs(x - bend);
  const ramp = along >= 0 && along <= 30 && across <= 1;
  const roomX = x - entranceX - 1;
  const roomZ = along - 28;
  const roomShape = (roomX / 6.5) ** 2 + (roomZ / 8) ** 2;
  const entranceHeight = ramp || roomShape < 1 ? heightAt(entranceX, entranceZ + 1) : 0;
  const floor = Math.max(bottom + 3, entranceHeight - 1 - Math.floor(along * .9));
  const chamberY = Math.max(bottom + 6, entranceHeight - 25);
  for (let y = bottom + 2; y <= surface; y++) {
    if (ramp && y === floor && entranceHeight > 8) continue;
    const opening = entranceHeight > 8 && (
      (ramp && y > floor && y <= floor + 4) ||
      (roomShape + ((y - chamberY) / 5.5) ** 2 < 1)
    );
    const underground = y <= surface - 4;
    const natural = underground && (
      (Math.abs(tunnels((x + offsetX) / 18, y / 12, (z + offsetZ) / 18)) < .20 &&
        Math.abs(branches((x + offsetX) / 19, y / 14, (z + offsetZ) / 19)) < .23) ||
      (y < 0 && rooms((x + offsetX) / 21, y / 12, (z + offsetZ) / 21) > .63)
    );
    if (opening || natural) carved[y - bottom] = 1;
  }
  return carved;
}
