import { HIDE, armorId, armorSets } from './armor';
import * as THREE from 'three';
import { COAL_ORE, IRON_ORE, FURNACE, DIAMOND_ORE, TORCH, LAVA, OBSIDIAN, GRAVEL, PORTAL, ASH, EMBER, SPORE, DUNE, BASALT, FORTRESS_BRICK, CITADEL_BRICK, FINAL_SOCKET, SEALED_SOCKET, FINAL_GATE, ISLAND_STONE, CHEST, GLASS, SMOOTH_STONE, GRAVEL_TILES, CROP_FIRST, WET_FARMLAND, isCrop, isFarmland } from './block-ids';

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
  let state = seed;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  context.fillStyle = palette[0];
  context.fillRect(0, 0, TILE, TILE);
  for (let index = 0; index < 19; index++) {
    const x = Math.floor(next() * TILE);
    const y = Math.floor(next() * TILE);
    const color = palette[index % 5 === 0 ? 2 : 1];
    context.globalAlpha = .68;
    pixels(context, [[x, y, width + Math.floor(next() * 3), 1, color],
      [x + 1, y + 1, width + Math.floor(next() * 2), 1, color]]);
  }
  context.globalAlpha = .9;
  for (let index = 0; index < 34; index++) {
    const x = Math.floor(next() * TILE);
    const y = Math.floor(next() * TILE);
    pixels(context, [[x, y, 1, 1, palette[index % 5 === 0 ? 3 : index % 3 === 0 ? 2 : 1]]]);
  }
  context.globalAlpha = 1;
}

function treeRings(tile: CanvasRenderingContext2D) {
  pixels(tile, [[0, 0, 16, 16, '#6d4e3b'], [1, 1, 14, 14, '#906748'],
    [2, 2, 12, 12, '#a97d52'], [3, 3, 10, 10, '#c09561'], [4, 4, 8, 8, '#b58a57'],
    [5, 5, 6, 6, '#cba36c'], [6, 6, 4, 4, '#a97a50'], [7, 7, 2, 2, '#d3a76a'],
    [8, 1, 1, 5, '#a5764e'], [9, 1, 1, 2, '#845941'], [8, 10, 1, 4, '#986d49'],
    [1, 10, 3, 1, '#7b563d'], [12, 12, 2, 1, '#be925e']]);
}

const atlas = canvas(COLUMNS * TILE, ROWS * TILE);
const tiles: string[] = [];
const dirt = ['#8c634a', '#a47757', '#73503f', '#b58964'];
const grass = ['#6e9052', '#86a462', '#557548', '#a8b277'];
const wood = ['#79563f', '#92694b', '#574234', '#a37853'];
const stone = ['#7c8384', '#929894', '#666f70', '#a1a39b'];
const palettes: Record<number, string[]> = {
  1: grass, 2: dirt, 3: stone, 4: ['#dcb678', '#f4d396', '#c4a265', '#e9c383'],
  5: wood, 6: ['#47704c', '#578558', '#35583f', '#7c9f68'],
  7: ['#438ba6', '#63a6b8', '#397d99', '#83b3bd'],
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
  if (index === 1 || index === 6) {
    for (const [x, y] of [[1,2], [6,0], [11,5], [3,9], [9,12], [13,10]]) {
      pixels(tile, [[x, y, 3, 1, palettes[index][1]], [x + 1, y + 1, 1, 2, palettes[index][2]]]);
    }
  }
  if ([3, 9, 16, 17, 20, 23, 26, 30, 37].includes(index)) {
    const [, light, dark] = palettes[index];
    pixels(tile, [[1, 5, 4, 1, dark], [5, 6, 3, 1, dark], [8, 7, 2, 1, dark],
      [4, 4, 3, 1, light], [9, 11, 5, 1, dark], [11, 10, 3, 1, light]]);
  }
  if (index === 5 || index === 11) {
    for (const [x, start, end] of [[1,0,10], [4,4,16], [7,0,8], [11,7,16], [14,0,12]]) {
      pixels(tile, [[x, start, 1, end - start, '#624734'], [x + 1, start + 1, 1, end - start - 2, '#946a49']]);
    }
    pixels(tile, [[5, 9, 2, 2, '#5e4232'], [6, 11, 1, 3, '#674838']]);
  }
  if (index === 7 || index === 22) {
    const [, light, dark, accent] = palettes[index];
    for (const [x, y, w] of [[1,3,5], [9,6,6], [3,10,7], [10,14,4]]) {
      pixels(tile, [[x, y, w, 1, dark], [x + 1, y - 1, w - 2, 1, light], [x + 2, y - 1, 1, 1, accent]]);
    }
  }
  if (index === 10) {
    for (const y of [3, 7, 11, 15]) {
      pixels(tile, [[0, y, 16, 1, '#886344'], [0, (y + 1) % 16, 16, 1, '#d8ad77'],
        [(y % 3) * 4 + 2, y - 2, 1, 2, '#a67b52']]);
    }
  }
  if (index === 11) {
    pixels(tile, [[0, 0, 16, 3, '#c39861'], [2, 5, 3, 8, '#a4a39b'], [10, 5, 3, 6, '#b8865f']]);
  }
  if (index === 12) {
    pixels(tile, [[0, 5, 6, 1, '#535b5c'], [6, 6, 5, 1, '#535b5c'], [11, 5, 5, 1, '#535b5c'],
      [0, 11, 16, 1, '#535b5c'], [4, 0, 1, 5, '#535b5c'],
      [10, 7, 1, 4, '#535b5c'], [7, 12, 1, 4, '#535b5c']]);
  }
  if (index === 13) treeRings(tile);
  if (index === 14) {
    pixels(tile, [[1, 1, 14, 14, '#d4a36a'], [5, 1, 1, 14, '#805838'],
      [10, 1, 1, 14, '#805838'], [1, 5, 14, 1, '#805838'], [1, 10, 14, 1, '#805838']]);
  }
  if (index === 15) {
    pixels(tile, [[0, 0, 16, 2, grass[0]], [0, 0, 16, 1, grass[1]],
      [0, 2, 3, 2, grass[2]], [3, 2, 2, 4, grass[0]], [5, 2, 5, 1, grass[2]],
      [9, 2, 3, 3, grass[0]], [12, 2, 2, 2, grass[2]], [14, 2, 2, 1, grass[0]]]);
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

for (const index of [38, 39, 40, 41, 42, 43]) {
  const tile = canvas(TILE, TILE);
  if (index < 40) {
    const wet = index === 39;
    grain(tile, 8401, wet ? ['#694732', '#84593d', '#50372c', '#9c6d51'] :
      ['#9a704e', '#b38460', '#755538', '#c3986f']);
    for (const y of [2, 6, 10, 14]) pixels(tile, [[0, y, 16, 1, wet ? '#39291f' : '#654531']]);
  } else {
    const stage = index - 40;
    const stem = ['#659c46', '#82ad49', '#9eae52', '#b69644'][stage];
    const head = ['#a0c55e', '#adcb61', '#c0c068', '#f3c768'][stage];
    for (const [x, y] of [[3, 5], [7, 2], [12, 4], [14, 8]]) {
      pixels(tile, [[x, y, 1, 16 - y, stem], [x - 2, y + 4, 3, 2, stem],
        [x + 1, y + 6, 2, 1, stem], [x - 1, y, 3, stage + 1, head]]);
    }
  }
  tiles[index] = tile.canvas.toDataURL();
  atlas.drawImage(tile.canvas, index % COLUMNS * TILE, Math.floor(index / COLUMNS) * TILE);
}

for (const index of [44, 45]) {
  const tile = canvas(TILE, TILE);
  grain(tile, 804, ['#ab7444', '#c89159', '#855733', '#d2a372']);
  pixels(tile, [[0, 0, 16, 1, '#523b31'], [0, 15, 16, 1, '#523b31'],
    [0, 0, 1, 16, '#654733'], [15, 0, 1, 16, '#654733'], [2, 1, 12, 1, '#dfab6e']]);
  if (index === 44) {
    pixels(tile, [[0, 5, 16, 1, '#593b2d'], [0, 6, 16, 1, '#cb945d'],
      [6, 4, 4, 5, '#533f36'], [7, 4, 2, 4, '#e0b770'], [7, 5, 2, 1, '#f3d49a']]);
  } else {
    pixels(tile, [[0, 5, 16, 1, '#855733'], [0, 10, 16, 1, '#855733']]);
  }
  tiles[index] = tile.canvas.toDataURL();
  atlas.drawImage(tile.canvas, index % COLUMNS * TILE, Math.floor(index / COLUMNS) * TILE);
}

const constructionPalettes = [
  ['#939e9b', '#a6b0ad', '#798684', '#c4ceca'],
  ['#87928c', '#9ca7a1', '#717e78', '#abb7ab'],
  ['#cfab79', '#e3bd89', '#b59062', '#edcc98'],
  ['#565360', '#6b6574', '#3a3944', '#827e8b'],
  ['#be8651', '#d2a06b', '#8e613e', '#e2b785'],
  ['#9b8a82', '#af9e93', '#746460', '#c7b5a9'],
];
for (let index = 46; index <= 52; index++) {
  const tile = canvas(TILE, TILE);
  if (index === 46) {
    pixels(tile, [[0, 0, 16, 1, '#c6e7e5'], [0, 15, 16, 1, '#7fa8aa'],
      [0, 1, 1, 14, '#a7cccd'], [15, 1, 1, 14, '#7fa8aa'],
      [9, 3, 3, 1, '#c9e8e7'], [8, 4, 2, 1, '#c9e8e7'], [5, 6, 3, 1, '#c9e8e7']]);
  } else {
    grain(tile, index * 731, constructionPalettes[index - 47]);
    if (index === 47 || index === 50) {
      const [, light, dark] = constructionPalettes[index - 47];
      pixels(tile, [[0, 0, 16, 1, light], [0, 15, 16, 1, dark], [15, 0, 1, 16, dark]]);
    }
    if (index === 48 || index === 52) {
      const grout = index === 48 ? '#59635e' : '#655652';
      pixels(tile, [[0, 7, 16, 1, grout], [0, 15, 16, 1, grout],
        [4, 0, 1, 7, grout], [11, 0, 1, 7, grout], [7, 8, 1, 7, grout]]);
    }
    if (index === 49) {
      pixels(tile, [[0, 4, 12, 1, '#b59062'], [4, 9, 12, 1, '#e3bd89'], [0, 13, 16, 1, '#b59062']]);
    }
    if (index === 51) {
      for (let n = 0; n < 16; n += 4) {
        const half = n < 8 ? 0 : 8;
        pixels(tile, [[n, half, 1, 8, '#875738'], [8 - half, n, 8, 1, '#875738']]);
      }
    }
  }
  tiles[index] = tile.canvas.toDataURL();
  atlas.drawImage(tile.canvas, index % COLUMNS * TILE, Math.floor(index / COLUMNS) * TILE);
}

export const blockAtlas = new THREE.CanvasTexture(atlas.canvas);
blockAtlas.colorSpace = THREE.SRGBColorSpace;
blockAtlas.magFilter = THREE.NearestFilter;
blockAtlas.minFilter = THREE.NearestFilter;
blockAtlas.generateMipmaps = false;

export function faceTile(id: number, vertical: number) {
  if (id === GLASS) return 46;
  if (id >= SMOOTH_STONE && id <= GRAVEL_TILES) return 47 + id - SMOOTH_STONE;
  if (id === CHEST) return vertical === 0 ? 44 : 45;
  if (isCrop(id)) return 40 + id - CROP_FIRST;
  if (isFarmland(id)) return vertical > 0 ? (id === WET_FARMLAND ? 39 : 38) : 2;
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
const itemPixels = new Map<number, Uint8ClampedArray>();

function registerIcon(id: number, surface: CanvasRenderingContext2D) {
  itemIcons[id] = surface.canvas.toDataURL();
  itemPixels.set(id, surface.getImageData(0, 0, TILE, TILE).data);
}

export function itemSprite(id: number) { return itemPixels.get(id); }
for (const id of [13, 14, 21, 22, 25]) {
  const icon = canvas(TILE, TILE);
  pixels(icon, [[7, 5, 3, 10, '#674636'], [7, 5, 1, 9, '#b78c5d'],
    [8, 6, 1, 7, '#906848'], [7, 13, 3, 1, '#47372d']]);
  if (id !== 13) {
    const colors = id === 14 ? ['#91654a', '#c49768', '#6c4938'] :
      id === 21 ? ['#78838a', '#aab4b4', '#515b62'] :
      id === 22 ? ['#acb8bc', '#e3ece8', '#697e85'] :
        ['#519394', '#99dace', '#347473'];
    pixels(icon, [[2, 5, 2, 3, colors[2]], [3, 4, 3, 3, colors[0]],
      [5, 3, 7, 3, colors[0]], [5, 3, 7, 1, colors[1]], [12, 4, 2, 4, colors[0]],
      [13, 6, 2, 4, colors[2]], [13, 6, 1, 3, colors[1]], [8, 5, 2, 2, colors[2]]]);
  }
  registerIcon(id, icon);
}

for (const id of [18, 19, 20]) {
  const icon = canvas(TILE, TILE);
  const palette = id === 18 ? ['#2b2e37', '#475260', '#656c77'] :
    id === 19 ? ['#785648', '#b9866a', '#dfac89'] : ['#6b828e', '#a8bdc6', '#e4edf0'];
  pixels(icon, [[3, 6, 10, 7, palette[0]], [4, 5, 9, 6, palette[1]], [6, 4, 6, 2, palette[2]],
    [3, 8, 2, 3, palette[1]], [11, 7, 2, 2, palette[2]], [5, 7, 3, 2, palette[2]]]);
  registerIcon(id, icon);
}

const diamond = canvas(TILE, TILE);
pixels(diamond, [[5, 3, 6, 10, '#329ca4'], [3, 5, 10, 5, '#57c6c7'], [5, 4, 6, 5, '#a3f4e3'],
  [5, 7, 7, 3, '#72e1d7'], [7, 10, 2, 4, '#329ca4']]);
registerIcon(24, diamond);
const torch = canvas(TILE, TILE);
pixels(torch, [[7, 5, 3, 10, '#895339'], [7, 8, 1, 6, '#c58a55'], [5, 4, 7, 4, '#e58a47'],
  [6, 2, 5, 5, '#ffe280'], [8, 1, 2, 4, '#fff5a9']]);
registerIcon(TORCH, torch);

for (const id of [29, 30, 31]) {
  const bucket = canvas(TILE, TILE);
  const liquid = id === 30 ? '#5eaeca' : id === 31 ? '#ff9c40' : '#505764';
  pixels(bucket, [[3, 5, 10, 7, '#798493'], [4, 12, 8, 2, '#4d5463'],
    [2, 4, 12, 2, '#d6dfe2'], [3, 5, 10, 2, liquid], [5, 7, 4, 5, '#aeb9c4'],
    [10, 8, 2, 4, '#697583'], [4, 2, 8, 1, '#aeb9c4'],
    [3, 3, 1, 2, '#8996a1'], [12, 3, 1, 2, '#8996a1']]);
  registerIcon(id, bucket);
}

const flint = canvas(TILE, TILE);
pixels(flint, [[4, 5, 8, 7, '#4d5364'], [6, 3, 5, 6, '#717b91'], [3, 8, 6, 5, '#313744'],
  [5, 6, 2, 3, '#9ba6af']]);
registerIcon(33, flint);
const spark = canvas(TILE, TILE);
pixels(spark, [[3, 3, 10, 2, '#c6d0d5'], [3, 5, 2, 7, '#8999a4'], [5, 11, 6, 2, '#697a88'],
  [10, 6, 3, 5, '#596472'], [12, 4, 2, 2, '#ffb65c'], [14, 2, 1, 2, '#ffe090']]);
registerIcon(34, spark);

const heatRod = canvas(TILE, TILE);
for (let i = 0; i < 10; i++) {
  pixels(heatRod, [[3 + i, 12 - i, 2, 2, '#c75435'], [3 + i, 12 - i, 1, 1, '#ffb65c']]);
}
registerIcon(42, heatRod);
const powder = canvas(TILE, TILE);
pixels(powder, [[4, 8, 8, 5, '#ab4939'], [5, 6, 6, 5, '#f18845'], [6, 5, 3, 3, '#ffcf77'],
  [2, 11, 2, 2, '#e57745'], [11, 9, 3, 3, '#ffab53'], [10, 4, 2, 2, '#dc6644']]);
registerIcon(43, powder);
for (const id of [44, 45]) {
  const sword = canvas(TILE, TILE);
  const edge = id === 44 ? '#a4b0b1' : '#e5ece5';
  const bevel = id === 44 ? '#647175' : '#86999c';
  pixels(sword, [[8, 0, 1, 2, edge], [7, 2, 3, 10, bevel], [7, 2, 1, 9, edge],
    [8, 2, 1, 9, '#c2cecc'], [5, 11, 7, 1, '#665045'], [6, 11, 5, 1, '#af8961'],
    [7, 12, 3, 4, '#795440'], [7, 12, 1, 3, '#b1825d'], [6, 15, 5, 1, '#505b63']]);
  registerIcon(id, sword);
}

const pearl = canvas(TILE, TILE);
pixels(pearl, [[5, 3, 6, 10, '#37746f'], [3, 5, 10, 6, '#54a99b'], [5, 4, 6, 6, '#73beac'],
  [5, 5, 3, 2, '#b4e5cf'], [7, 10, 4, 2, '#3c7c75']]);
registerIcon(46, pearl);
const eye = canvas(TILE, TILE);
pixels(eye, [[1, 6, 14, 4, '#466d63'], [3, 4, 10, 8, '#b5c990'], [5, 4, 6, 8, '#73aa81'],
  [7, 5, 2, 6, '#334f44'], [9, 6, 2, 2, '#dcf3b2']]);
registerIcon(47, eye);

const heart = canvas(TILE, TILE);
pixels(heart, [[4, 4, 8, 8, '#ae93d5'], [2, 5, 12, 4, '#795eaf'], [5, 3, 6, 5, '#d6c6fb'],
  [6, 10, 4, 4, '#9e81c6'], [7, 6, 3, 3, '#f2e7fb']]);
registerIcon(53, heart);
const bow = canvas(TILE, TILE);
pixels(bow, [[10, 2, 2, 12, '#d1d6b7'], [7, 2, 3, 2, '#c28c54'], [5, 4, 3, 3, '#a6744b'],
  [4, 6, 2, 4, '#d1a26a'], [5, 10, 3, 3, '#a6744b'], [7, 12, 3, 2, '#c28c54']]);
registerIcon(54, bow);
const arrow = canvas(TILE, TILE);
for (let i = 0; i < 10; i++) pixels(arrow, [[3 + i, 12 - i, 1, 2, '#a58a69']]);
pixels(arrow, [[10, 2, 4, 4, '#bac7ce'], [3, 10, 3, 3, '#ccd0b8']]);
registerIcon(55, arrow);
const fiber = canvas(TILE, TILE);
pixels(fiber, [[4, 5, 7, 2, '#afbd85'], [3, 7, 2, 4, '#819d74'], [5, 10, 6, 2, '#d1d8a6'],
  [10, 6, 2, 4, '#a0b579'], [6, 6, 2, 4, '#ccd6a3']]);
registerIcon(56, fiber);

const foodColors = [
  ['#834851','#b96c69','#e2a494'], ['#744735','#ad6c48','#daa06e'],
  ['#9a5962','#d88d84','#f2bea1'], ['#815437','#c5854b','#edbd79'],
];
foodColors.forEach(([dark, body, light], index) => {
  const icon = canvas(TILE, TILE);
  if (index >= 2) {
    pixels(icon, [[8,3,5,7,dark],[6,4,7,5,body],[8,3,3,2,light],[5,7,3,4,body],
      [3,10,4,2,'#d7c4a0'],[2,11,3,3,'#ebdfbf'],[5,12,2,1,'#b29f83']]);
  } else {
    pixels(icon, [[4,4,8,2,dark],[2,6,12,6,dark],[4,12,8,2,dark],
      [3,6,10,5,body],[5,5,5,7,body],[4,6,6,1,light],[3,7,2,1,light],[7,10,4,1,light]]);
  }
  registerIcon(57 + index, icon);
});
const feather = canvas(TILE, TILE);
pixels(feather, [[4,11,2,3,'#9b856a'],[5,9,2,3,'#b3a082'],[6,6,3,5,'#c7c0a8'],
  [8,4,4,5,'#e1d8be'],[10,2,3,4,'#eae2ca'],[7,8,2,2,'#f3ead1']]);
registerIcon(61, feather);

const hoe = canvas(TILE, TILE);
for (let i = 0; i < 10; i++) pixels(hoe, [[3 + i, 13 - i, 2, 2, i % 2 ? '#c28e5a' : '#94633e']]);
pixels(hoe, [[7, 2, 7, 3, '#89969d'], [7, 2, 6, 1, '#bec9c9'], [7, 4, 3, 3, '#54616a']]);
registerIcon(68, hoe);

const seeds = canvas(TILE, TILE);
for (const [x, y] of [[3, 9], [6, 5], [9, 10], [11, 6]]) {
  pixels(seeds, [[x, y, 3, 2, '#4d763b'], [x + 1, y - 1, 2, 2, '#a0b85a']]);
}
registerIcon(69, seeds);

const wheat = canvas(TILE, TILE);
for (const [x, y] of [[5, 6], [8, 2], [11, 5]]) {
  pixels(wheat, [[x, y, 1, 14 - y, '#a68042'], [x - 1, y, 3, 5, '#d6a64c'], [x, y, 1, 4, '#f2cd71']]);
}
pixels(wheat, [[5, 11, 7, 2, '#b78251']]);
registerIcon(70, wheat);

const bread = canvas(TILE, TILE);
pixels(bread, [[4, 4, 9, 1, '#94552e'], [2, 5, 12, 7, '#ac6a36'],
  [4, 12, 9, 1, '#94552e'], [3, 5, 10, 5, '#db9a4f'], [4, 5, 8, 1, '#eab467'],
  [5, 6, 2, 2, '#f3c783'], [9, 6, 2, 2, '#f3c783']]);
registerIcon(71, bread);

for (const [tier, colors] of [
  ['#98623d', '#d9a875', '#eac293'],
  ['#555f69', '#8795a0', '#b2bdc3'],
  ['#77858e', '#adbfc5', '#e1eaeb'],
].entries()) {
  const [shadow, body, light] = colors;
  for (const shovel of [false, true]) {
    const tool = canvas(TILE, TILE);
    for (let n = 0; n < 10; n++) pixels(tool, [[3 + n, 13 - n, 2, 2, n % 2 ? '#c28e5a' : '#94633e']]);
    if (shovel) {
      pixels(tool, [[9, 3, 5, 4, shadow], [10, 2, 3, 6, shadow],
        [10, 3, 3, 3, body], [11, 2, 2, 1, light], [10, 3, 1, 2, light]]);
    } else {
      pixels(tool, [[7, 2, 7, 5, shadow], [5, 3, 4, 5, shadow],
        [6, 3, 7, 3, body], [7, 2, 6, 1, light], [5, 4, 2, 3, light]]);
    }
    registerIcon((shovel ? 83 : 80) + tier, tool);
  }
}

const hide = canvas(TILE, TILE);
pixels(hide, [[5, 2, 6, 12, '#7b513c'], [3, 4, 10, 8, '#7b513c'], [4, 5, 8, 6, '#bd865e'],
  [5, 3, 5, 9, '#ac7657'], [6, 4, 4, 2, '#d3a279'], [7, 9, 3, 1, '#d3a279']]);
registerIcon(HIDE, hide);

for (const [tier, { colors: [dark, base, light] }] of armorSets.entries()) {
  const designs: Pixel[][] = [
    [[3, 3, 10, 10, dark], [2, 6, 12, 4, dark], [4, 4, 8, 5, base],
      [4, 4, 8, 1, light], [6, 9, 4, 4, '#26383f'], [3, 8, 2, 3, base], [11, 8, 2, 3, base]],
    [[2, 3, 12, 6, dark], [4, 6, 8, 8, dark], [5, 5, 6, 8, base],
      [2, 4, 3, 3, light], [11, 4, 3, 3, light], [6, 7, 4, 2, light]],
    [[3, 3, 10, 5, dark], [3, 7, 4, 7, dark], [9, 7, 4, 7, dark],
      [4, 4, 8, 3, base], [4, 7, 2, 5, base], [10, 7, 2, 5, base], [4, 4, 8, 1, light]],
    [[3, 4, 4, 8, dark], [9, 4, 4, 8, dark], [2, 10, 5, 4, dark], [9, 10, 5, 4, dark],
      [4, 5, 2, 7, base], [10, 5, 2, 7, base], [2, 11, 4, 1, light], [10, 11, 4, 1, light]],
  ];
  designs.forEach((marks, slot) => {
    const icon = canvas(TILE, TILE);
    pixels(icon, marks);
    registerIcon(armorId(tier, slot), icon);
  });
}

export function itemIcon(id: number) {
  return itemIcons[id] ?? tiles[faceTile(id, id === FURNACE || id === CHEST ? 0 : 1)];
}
