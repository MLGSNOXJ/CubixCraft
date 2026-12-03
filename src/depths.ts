import { createNoise2D } from 'simplex-noise';
import { ASH, BASALT, DUNE, EMBER, SPORE } from './block-ids';

let seed = 997123;
const random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const relief = createNoise2D(random);
const climate = createNoise2D(random);
const detail = createNoise2D(random);
const zones = [
  { top: DUNE, biome: 'Пепельные дюны' },
  { top: SPORE, biome: 'Сумрачные заросли' },
  { top: ASH, biome: 'Пепельные пустоши' },
  { top: EMBER, biome: 'Жароцветный лес' },
  { top: BASALT, biome: 'Чёрные дельты' },
];

export type Realm = 'overworld' | 'depths' | 'island';

export function depthsColumn(x: number, z: number) {
  const temperature = climate(x / 39, z / 39);
  const zone = zones[Math.min(4, Math.floor((temperature + 1) * 2.5))];
  const elevation = relief(x / 29, z / 29);
  const variation = detail(x / 8, z / 8);
  const height = Math.floor(7 + elevation * 13 + variation * 3);
  const roof = Math.floor(35 + elevation * 6 + relief((x + 80) / 17, z / 17) * 5);
  const growth = (zone.top === EMBER || zone.top === SPORE) && variation > .58 && height > 2
    ? 2 + Math.floor(variation * 5) : zone.top === BASALT && variation > .55 ? 3 : 0;
  return { ...zone, height, roof, growth, tree: 0 };
}
