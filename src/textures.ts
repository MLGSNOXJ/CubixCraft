import * as THREE from 'three';
import { COAL_ORE, IRON_ORE, FURNACE, DIAMOND_ORE, TORCH, LAVA, OBSIDIAN, GRAVEL, PORTAL, ASH, EMBER, SPORE, DUNE, BASALT, FORTRESS_BRICK, CITADEL_BRICK, FINAL_SOCKET, SEALED_SOCKET, FINAL_GATE, ISLAND_STONE } from './block-ids';

const TILE = 16;
const COLUMNS = 8;
const ROWS = 8;

type Pixel = [x: number, y: number, width: number, height: number, color: string];

function canvas(width: number, height: number) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return image.getContext('2d')!;
}

function pixels(context: CanvasRenderingContext2D, marks: Pixel[]) {
  for (const [x, y, width, height, color] of marks) {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  }
}

function grain(context: CanvasRenderingContext2D, seed: number, palette: string[], width = 2) {
  context.fillStyle = palette[0];
  context.fillRect(0, 0, TILE, TILE);
  for (let index = 0; index < 95; index++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const x = seed >>> 28;
    const y = (seed >>> 20) & 15;
    context.fillStyle = palette[(seed >>> 12) % palette.length];
    context.fillRect(x, y, width, 1 + ((seed >>> 8) & 1));
  }
}

const atlas = canvas(COLUMNS * TILE, ROWS * TILE);
const tiles: string[] = [];
const dirt = ['#895a3d', '#a16e49', '#694633', '#b17d55'];
const grass = ['#6b963e', '#81ad4c', '#567e36', '#a0bc59'];
const wood = ['#895339', '#ad7650', '#613f34', '#bf8860'];
const stone = ['#7a8591', '#909a9f', '#626d78', '#a5b0b0'];
const palettes: Record<number, string[]> = {
  1: grass, 2: dirt, 3: stone, 4: ['#dcb678', '#f4d396', '#c4a265', '#e9c383'],
  5: wood, 6: ['#39704a', '#4b8c54', '#305c44', '#6a9c5e'],
  7: ['#3b83ad', '#64b0c1', '#479ab7', '#3684a8'],
  8: ['#e1eceb', '#c6dce1', '#f4f6ed', '#acc6cf'],
  9: ['#514b65', '#635f79', '#39374e', '#746982'],
  10: ['#bd8952', '#d2a568', '#9d6c44', '#e3b978'],
  11: wood, 12: stone, 13: dirt, 14: wood, 15: dirt,
  16: stone, 17: stone, 18: stone, 19: stone, 20: stone, 21: wood,
  22: ['#ed6427', '#b04431', '#ffad44', '#ffe07d'],
  23: ['#332247', '#4c4165', '#221c36', '#655278'],
  24: ['#827b76', '#a2978d', '#655d5d', '#b6ada2'],
  25: ['#6740a2', '#9d64df', '#c188f1', '#744ebe'],
  26: ['#72474c', '#9b5b59', '#523b47', '#845157'],
  27: ['#b6554e', '#e08261', '#843c49', '#ff9b72'],
  28: ['#3b696c', '#57938c', '#304952', '#80ac9c'],
  29: ['#9f745d', '#c69774', '#745866', '#b98a73'],
  30: ['#424251', '#5b5768', '#30323e', '#6f687a'],
  31: ['#52383e', '#64444b', '#3a2935', '#77505b'],
  32: ['#697970', '#849285', '#50615d', '#a8ab91'],
  33: ['#536b64', '#729387', '#3f5754', '#91b097'],
  34: ['#696d62', '#8e9571', '#505852', '#a6a87c'],
  35: ['#abb297', '#d2d7a8', '#788d7c', '#9cbb9d'],
  36: ['#2f3156', '#544871', '#8756b1', '#b48ad0'],
  37: ['#b2aa95', '#c4bca7', '#9c9488', '#d5c7aa'],
};

for (let index = 1; index < 38; index++) {
  const tile = canvas(TILE, TILE);
  grain(tile, index * 941, palettes[index], index === 4 ? 1 : 2);
  if (index === 5 || index === 11) {
    for (const x of [2, 6, 11, 14]) pixels(tile, [[x, 0, 1, 16, '#6d4937']]);
  }
  if (index === 10) {
    for (const y of [3, 7, 11, 15]) {
      pixels(tile, [[0, y, 16, 1, '#845432'], [(y % 3) * 4 + 2, y - 3, 1, 3, '#9d6c44']]);
    }
  }
  if (index === 11) {
    pixels(tile, [[0, 0, 16, 3, '#d2a568'], [2, 5, 3, 8, '#b7a798'], [10, 5, 3, 6, '#bf8860']]);
  }
  if (index === 12) {
    pixels(tile, [[0, 5, 16, 1, '#495661'], [0, 11, 16, 1, '#495661'],
      [4, 0, 1, 5, '#495661'], [11, 6, 1, 5, '#495661'], [7, 12, 1, 4, '#495661']]);
  }
  if (index === 13) {
    pixels(tile, [[2, 2, 12, 12, '#a47145'], [3, 3, 10, 10, '#d1a063'],
      [5, 5, 6, 6, '#ae7c49'], [6, 6, 4, 4, '#d6ad70'], [7, 7, 2, 2, '#8a5738']]);
  }
  if (index === 14) {
    pixels(tile, [[1, 1, 14, 14, '#d4a36a'], [5, 1, 1, 14, '#805838'],
      [10, 1, 1, 14, '#805838'], [1, 5, 14, 1, '#805838'], [1, 10, 14, 1, '#805838']]);
  }
  if (index === 15) {
    pixels(tile, [[0, 0, 16, 3, '#69883f'], [1, 3, 3, 2, '#779d44'],
      [7, 3, 3, 3, '#688b3e'], [12, 3, 3, 1, '#84a74e']]);
  }
  if (index === 16 || index === 17 || index === 20) {
    const dark = index === 16 ? '#30353f' : index === 17 ? '#9d624a' : '#31868f';
    const light = index === 16 ? '#535866' : index === 17 ? '#d39a78' : '#91dfda';
    for (const [x, y] of [[2, 3], [8, 1], [10, 7], [5, 10], [13, 12], [1, 13]]) {
      pixels(tile, [[x, y, 3, 2, dark], [x + 1, y - 1, 2, 2, light]]);
    }
  }
  if (index === 18 || index === 19) {
    pixels(tile, [[0, 0, 16, 1, '#a3aeb1'], [0, 15, 16, 1, '#4b535d'],
      [0, 0, 1, 16, '#a3aeb1'], [15, 0, 1, 16, '#4b535d']]);
    if (index === 19) pixels(tile, [[3, 3, 10, 10, '#454852'], [4, 5, 8, 7, '#242932'],
      [5, 9, 6, 2, '#744d3a'], [6, 9, 2, 1, '#af7956']]);
  }
  if (index === 21) {
    pixels(tile, [[0, 0, 16, 5, '#e58a47'], [1, 0, 13, 3, '#ffe280'],
      [4, 0, 8, 2, '#fff5a9'], [1, 5, 14, 2, '#6d4937']]);
  }
  if (index === 25) {
    for (let i = 0; i < 16; i++) {
      const x = (i * 3) % 16;
      pixels(tile, [[x, i, 3, 1, '#e7a9fa'], [(x + 7) % 16, i, 2, 1, '#593eaa']]);
    }
  }
  if (index === 30) {
    for (const x of [3, 8, 13]) pixels(tile, [[x, 0, 1, 16, '#363542']]);
  }
  if (index === 31 || index === 32) {
    const grout = index === 31 ? '#362935' : '#495952';
    for (const y of [3, 7, 11, 15]) {
      pixels(tile, [[0, y, 16, 1, grout], [y % 8 + 1, y - 3, 1, 3, grout],
        [(y + 3) % 8 + 8, y - 3, 1, 3, grout]]);
    }
  }
  if (index === 35) pixels(tile, [[2, 2, 12, 12, '#a4b797'], [3, 3, 10, 10, '#547471'],
    [5, 5, 6, 6, '#9fd2a8'], [7, 5, 2, 6, '#3e5b55'], [8, 7, 2, 1, '#e3efbb']]);
  if (index === 34) pixels(tile, [[2, 2, 12, 12, '#a4b797'], [3, 3, 10, 10, '#405852'],
    [5, 5, 6, 6, '#2f3c3b'], [7, 7, 2, 2, '#0f2929']]);
  tiles[index] = tile.canvas.toDataURL();
  atlas.drawImage(tile.canvas, index % COLUMNS * TILE, Math.floor(index / COLUMNS) * TILE);
}

export const blockAtlas = new THREE.CanvasTexture(atlas.canvas);
blockAtlas.colorSpace = THREE.SRGBColorSpace;
blockAtlas.magFilter = THREE.NearestFilter;
blockAtlas.minFilter = THREE.NearestFilter;
blockAtlas.generateMipmaps = false;

export function faceTile(id: number, vertical: number) {
  if (id === GRAVEL) return 24;
  if (id === PORTAL) return 25;
  if (id === ASH) return 26;
  if (id === EMBER) return 27;
  if (id === SPORE) return 28;
  if (id === DUNE) return 29;
  if (id === BASALT) return 30;
  if (id === FORTRESS_BRICK) return 31;
  if (id === CITADEL_BRICK) return 32;
  if (id === FINAL_SOCKET) return vertical > 0 ? 34 : 33;
  if (id === SEALED_SOCKET) return vertical > 0 ? 35 : 33;
  if (id === FINAL_GATE) return 36;
  if (id === ISLAND_STONE) return 37;
  if (id === DIAMOND_ORE) return 20;
  if (id === TORCH) return 21;
  if (id === LAVA) return 22;
  if (id === OBSIDIAN) return 23;
  if (id === COAL_ORE) return 16;
  if (id === IRON_ORE) return 17;
  if (id === FURNACE) return vertical === 0 ? 19 : 18;
  if (id === 1 && vertical === 0) return 15;
  if (id === 5 && vertical !== 0) return 13;
  if (id === 11 && vertical === 1) return 14;
  return id === 1 && vertical < 0 ? 2 : id;
}

export function tileUV(tile: number, corner: number): [number, number] {
  const right = corner % 2 !== 0;
  const top = corner >= 2;
  const column = tile % COLUMNS;
  const row = Math.floor(tile / COLUMNS);
  return [
    (column + (right ? .999 : .001)) / COLUMNS,
    1 - (row + (top ? .001 : .999)) / ROWS,
  ];
}

const itemIcons: string[] = [];
for (const id of [13, 14, 21, 22, 25]) {
  const icon = canvas(TILE, TILE);
  for (let i = 0; i < (id === 13 ? 10 : 9); i++) {
    pixels(icon, [[3 + i, 13 - i, 2, 2, '#70442f'], [3 + i, 13 - i, 1, 1, '#cea06a']]);
  }
  if (id !== 13) {
    const colors = id === 14 ? ['#af764b', '#dca46b', '#bc8753', '#925d3b'] :
      id === 21 ? ['#596774', '#9cabb6', '#798996', '#4b5662'] :
        id === 22 ? ['#a0b1bc', '#e4eff0', '#bacdd1', '#788e9d'] :
          ['#31868f', '#91f0e2', '#68cdcc', '#3e9ba8'];
    pixels(icon, [[6, 2, 5, 2, colors[0]], [9, 3, 4, 2, colors[1]],
      [11, 4, 2, 3, colors[2]], [12, 6, 2, 3, colors[3]]]);
  }
  itemIcons[id] = icon.canvas.toDataURL();
}

for (const id of [18, 19, 20]) {
  const icon = canvas(TILE, TILE);
  const palette = id === 18 ? ['#2b2e37', '#475260', '#656c77'] :
    id === 19 ? ['#785648', '#b9866a', '#dfac89'] : ['#6b828e', '#a8bdc6', '#e4edf0'];
  pixels(icon, [[3, 6, 10, 7, palette[0]], [4, 5, 9, 6, palette[1]], [6, 4, 6, 2, palette[2]],
    [3, 8, 2, 3, palette[1]], [11, 7, 2, 2, palette[2]], [5, 7, 3, 2, palette[2]]]);
  itemIcons[id] = icon.canvas.toDataURL();
}

const diamond = canvas(TILE, TILE);
pixels(diamond, [[5, 3, 6, 10, '#329ca4'], [3, 5, 10, 5, '#57c6c7'], [5, 4, 6, 5, '#a3f4e3'],
  [5, 7, 7, 3, '#72e1d7'], [7, 10, 2, 4, '#329ca4']]);
itemIcons[24] = diamond.canvas.toDataURL();
const torch = canvas(TILE, TILE);
pixels(torch, [[7, 5, 3, 10, '#895339'], [7, 8, 1, 6, '#c58a55'], [5, 4, 7, 4, '#e58a47'],
  [6, 2, 5, 5, '#ffe280'], [8, 1, 2, 4, '#fff5a9']]);
itemIcons[TORCH] = torch.canvas.toDataURL();

for (const id of [29, 30, 31]) {
  const bucket = canvas(TILE, TILE);
  const liquid = id === 30 ? '#5eaeca' : id === 31 ? '#ff9c40' : '#505764';
  pixels(bucket, [[3, 5, 10, 7, '#798493'], [4, 12, 8, 2, '#4d5463'],
    [2, 4, 12, 2, '#d6dfe2'], [3, 5, 10, 2, liquid], [5, 7, 4, 5, '#aeb9c4'],
    [10, 8, 2, 4, '#697583'], [4, 2, 8, 1, '#aeb9c4'],
    [3, 3, 1, 2, '#8996a1'], [12, 3, 1, 2, '#8996a1']]);
  itemIcons[id] = bucket.canvas.toDataURL();
}

const flint = canvas(TILE, TILE);
pixels(flint, [[4, 5, 8, 7, '#4d5364'], [6, 3, 5, 6, '#717b91'], [3, 8, 6, 5, '#313744'],
  [5, 6, 2, 3, '#9ba6af']]);
itemIcons[33] = flint.canvas.toDataURL();
const spark = canvas(TILE, TILE);
pixels(spark, [[3, 3, 10, 2, '#c6d0d5'], [3, 5, 2, 7, '#8999a4'], [5, 11, 6, 2, '#697a88'],
  [10, 6, 3, 5, '#596472'], [12, 4, 2, 2, '#ffb65c'], [14, 2, 1, 2, '#ffe090']]);
itemIcons[34] = spark.canvas.toDataURL();

const heatRod = canvas(TILE, TILE);
for (let i = 0; i < 10; i++) {
  pixels(heatRod, [[3 + i, 12 - i, 2, 2, '#c75435'], [3 + i, 12 - i, 1, 1, '#ffb65c']]);
}
itemIcons[42] = heatRod.canvas.toDataURL();
const powder = canvas(TILE, TILE);
pixels(powder, [[4, 8, 8, 5, '#ab4939'], [5, 6, 6, 5, '#f18845'], [6, 5, 3, 3, '#ffcf77'],
  [2, 11, 2, 2, '#e57745'], [11, 9, 3, 3, '#ffab53'], [10, 4, 2, 2, '#dc6644']]);
itemIcons[43] = powder.canvas.toDataURL();
for (const id of [44, 45]) {
  const sword = canvas(TILE, TILE);
  const edge = id === 44 ? '#9aabb7' : '#e1e9e9';
  const bevel = id === 44 ? '#566475' : '#9bacb7';
  for (let i = 0; i < 8; i++) {
    pixels(sword, [[6 + i, 8 - i, 2, 2, bevel], [6 + i, 8 - i, 1, 1, edge]]);
  }
  pixels(sword, [[3, 11, 3, 2, '#765343'], [2, 13, 2, 2, '#604437'],
    [4, 8, 2, 2, '#778995'], [5, 9, 3, 2, '#a7b6ba'], [7, 11, 2, 2, '#778995']]);
  itemIcons[id] = sword.canvas.toDataURL();
}

const pearl = canvas(TILE, TILE);
pixels(pearl, [[5, 3, 6, 10, '#37746f'], [3, 5, 10, 6, '#54a99b'], [5, 4, 6, 6, '#73beac'],
  [5, 5, 3, 2, '#b4e5cf'], [7, 10, 4, 2, '#3c7c75']]);
itemIcons[46] = pearl.canvas.toDataURL();
const eye = canvas(TILE, TILE);
pixels(eye, [[1, 6, 14, 4, '#466d63'], [3, 4, 10, 8, '#b5c990'], [5, 4, 6, 8, '#73aa81'],
  [7, 5, 2, 6, '#334f44'], [9, 6, 2, 2, '#dcf3b2']]);
itemIcons[47] = eye.canvas.toDataURL();

const heart = canvas(TILE, TILE);
pixels(heart, [[4, 4, 8, 8, '#ae93d5'], [2, 5, 12, 4, '#795eaf'], [5, 3, 6, 5, '#d6c6fb'],
  [6, 10, 4, 4, '#9e81c6'], [7, 6, 3, 3, '#f2e7fb']]);
itemIcons[53] = heart.canvas.toDataURL();
const bow = canvas(TILE, TILE);
pixels(bow, [[10, 2, 2, 12, '#d1d6b7'], [7, 2, 3, 2, '#c28c54'], [5, 4, 3, 3, '#a6744b'],
  [4, 6, 2, 4, '#d1a26a'], [5, 10, 3, 3, '#a6744b'], [7, 12, 3, 2, '#c28c54']]);
itemIcons[54] = bow.canvas.toDataURL();
const arrow = canvas(TILE, TILE);
for (let i = 0; i < 10; i++) pixels(arrow, [[3 + i, 12 - i, 1, 2, '#a58a69']]);
pixels(arrow, [[10, 2, 4, 4, '#bac7ce'], [3, 10, 3, 3, '#ccd0b8']]);
itemIcons[55] = arrow.canvas.toDataURL();
const fiber = canvas(TILE, TILE);
pixels(fiber, [[4, 5, 7, 2, '#afbd85'], [3, 7, 2, 4, '#819d74'], [5, 10, 6, 2, '#d1d8a6'],
  [10, 6, 2, 4, '#a0b579'], [6, 6, 2, 4, '#ccd6a3']]);
itemIcons[56] = fiber.canvas.toDataURL();

export function itemIcon(id: number) {
  return itemIcons[id] ?? tiles[faceTile(id, id === FURNACE ? 0 : 1)];
}
