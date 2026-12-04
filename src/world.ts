import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';
import { COAL_ORE, IRON_ORE, DIAMOND_ORE, TORCH, LAVA, WATER, GRAVEL, PORTAL, ASH, FINAL_GATE, CROP_FIRST, GLASS, isCrop } from './block-ids';
import { FluidFlow, liquid } from './fluids';
import { islandBlock, islandColumn } from './island';
import { citadelBlock, citadelTop } from './citadel';
import { fortressBlock } from './fortress';
import { depthsColumn, type Realm } from './depths';
import { caveLake, surfaceLake, type Lake } from './lava-lakes';
import { caveColumn } from './caves';
import { TorchLight } from './torch-light';
import { faceTile, tileUV } from './textures';

export const SIZE = 16;
export const MIN_Y = -32;
export const MAX_Y = 80;
export const blocks = [
  { name: 'Воздух', color: '#ffffff' },
  { name: 'Дёрн', color: '#82ae59', side: '#76774b' },
  { name: 'Земля', color: '#98704d' },
  { name: 'Камень', color: '#798597' },
  { name: 'Песок', color: '#e4bd7b' },
  { name: 'Древесина', color: '#945d40', top: '#c39261' },
  { name: 'Листва', color: '#3e8058' },
  { name: 'Вода', color: '#448db4' },
  { name: 'Снег', color: '#e1eff0' },
  { name: 'Сланец', color: '#4e4c67' },
  { name: 'Доски', color: '#c99557', side: '#b67e47' },
  { name: 'Верстак', color: '#d99c57', side: '#765139', top: '#e8b87d' },
  { name: 'Булыжник', color: '#687483' },
] as const;
export type Edit = [number, number, number, number];
type Column = { height: number; biome: string; top: number; tree: number; caves?: Uint8Array; surfaceLake?: Lake; caveLake?: Lake; roof?: number; growth?: number };

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const terrain = createNoise2D(random(1207));
const weather = createNoise2D(random(1779));
const details = createNoise2D(random(2041));
function terrainHeight(x: number, z: number) {
  const elevation = terrain(x / 77, z / 77);
  return Math.floor(12 + elevation * 11 + details(x / 21, z / 21) * 2 + Math.max(0, elevation - .35) * 24);
}
const SEA = 8;
const key = (x: number, z: number) => `${x},${z}`;
export const solid = (id: number) => id !== 0 && !liquid(id) && !isCrop(id) && id !== TORCH && id !== PORTAL && id !== FINAL_GATE;
const directions = [
  { d: [1, 0, 0], shade: .82, corners: [[1,0,1],[1,0,0],[1,1,1],[1,1,0]] },
  { d: [-1, 0, 0], shade: .69, corners: [[0,0,0],[0,0,1],[0,1,0],[0,1,1]] },
  { d: [0, 1, 0], shade: 1, corners: [[0,1,1],[1,1,1],[0,1,0],[1,1,0]] },
  { d: [0, -1, 0], shade: .55, corners: [[0,0,0],[1,0,0],[0,0,1],[1,0,1]] },
  { d: [0, 0, 1], shade: .9, corners: [[0,0,1],[1,0,1],[0,1,1],[1,1,1]] },
  { d: [0, 0, -1], shade: .74, corners: [[1,0,0],[0,0,0],[1,1,0],[0,1,0]] },
];

export class World {
  private columns = new Map<string, Column>();
  private edits = new Map<string, Map<number, number>>();
  private meshes = new Map<string, THREE.Mesh>();
  private torchLight = new TorchLight();
  private heightAt = (x: number, z: number) => this.column(x, z).height;
  private center = '';
  private flow: FluidFlow;
  private fluidTime = 0;
  private fluidMeshes = new Set<string>();
  private pending: [number, number][] = [];

  private offsetX: number;
  private offsetZ: number;
  private terrainHeight = (x: number, z: number) => terrainHeight(x + this.offsetX, z + this.offsetZ);

  constructor(private scene: THREE.Scene, edits: Edit[], readonly realm: Realm = 'overworld', private seed = 0) {
    this.offsetX = seed ? seed % 4093 - 2046 : 0;
    this.offsetZ = seed ? (seed >>> 12) % 4099 - 2049 : 0;
    this.flow = new FluidFlow((x, y, z) => this.getBase(x, y, z), MIN_Y, MAX_Y, realm === 'depths' ? .13 : .25);
    for (const [x, y, z, id] of edits) this.write(x, y, z, id);
  }

  column(x: number, z: number): Column {
    const k = key(x, z);
    const cached = this.columns.get(k);
    if (cached) return cached;
    if (this.realm === 'island') {
      const result = islandColumn(x, z);
      this.columns.set(k, result);
      return result;
    }
    if (this.realm === 'depths') {
      const result = depthsColumn(x + this.offsetX, z + this.offsetZ);
      this.columns.set(k, result);
      return result;
    }
    const climate = weather((x + this.offsetX) / 100, (z + this.offsetZ) / 100);
    const lake = surfaceLake(x, z, this.terrainHeight);
    const terrain = this.terrainHeight(x, z);
    const height = lake ? (lake.interior ? lake.floor : Math.max(terrain, lake.floor)) : terrain;
    const forest = climate > .17;
    const cold = climate < -.38;
    const mountain = height > 22;
    const biome = height < SEA - 1 ? 'Океан' : mountain ? 'Горы' :
      cold ? 'Снежные земли' : climate > .53 ? 'Пустыня' : forest ? 'Лес' : 'Равнины';
    const shoreGravel = height >= SEA - 1 && height <= SEA + 3 && details((x + this.offsetX + 29) / 8, (z + this.offsetZ - 45) / 8) > .15;
    const top = lake ? 3 : shoreGravel ? GRAVEL : biome === 'Океан' || biome === 'Пустыня' || height <= SEA ? 4 :
      cold || height > 30 ? 8 : mountain ? 3 : 1;
    const tree = (top === 1 || top === 8) && height > SEA + 1 &&
      details((x + this.offsetX) * .74, (z + this.offsetZ) * .74) > (forest ? .79 : .90) ? 4 : 0;
    const result = { height, top, tree, biome, surfaceLake: lake, caveLake: caveLake(x, z) };
    this.columns.set(k, result);
    return result;
  }

  get(x: number, y: number, z: number): number {
    return this.getBase(x, y, z) || this.flow.get(x, y, z)?.id || 0;
  }

  getBase(x: number, y: number, z: number): number {
    if (y < MIN_Y) return this.realm === 'island' ? 0 : 9;
    if (y > MAX_Y) return 0;
    const changed = this.edits.get(key(x, z))?.get(y);
    if (changed !== undefined) return changed;
    const c = this.column(x, z);
    if (this.realm === 'island') return islandBlock(x, y, z, c.height);
    if (y === MIN_Y) return 9;
    if (this.realm === 'depths') {
      const structure = fortressBlock(x, y, z, this.heightAt);
      if (structure !== undefined) return structure;
      if (y === MAX_Y) return 9;
      if (y >= c.roof!) return y === c.roof ? c.top : ASH;
      if (y <= c.height) return y >= c.height - 2 ? c.top : ASH;
      if (y <= 1) return LAVA;
      if (y <= c.height + (c.growth ?? 0)) return c.top;
      return 0;
    }
    const ruins = citadelBlock(x, y, z, this.heightAt);
    if (ruins !== undefined) return ruins;
    const shelf = c.surfaceLake;
    if (shelf?.interior && y > shelf.floor && y <= shelf.level) return LAVA;
    if (shelf && y === c.height) return 3;
    const lake = c.caveLake;
    if (lake && y >= lake.level - 5 && y <= lake.roof && y <= c.height - 4) {
      if (y <= lake.floor) return 3;
      return lake.interior && y <= lake.level ? LAVA : 0;
    }
    if (y <= c.height) {
      c.caves ??= caveColumn(x, z, MIN_Y, c.height, this.heightAt, this.offsetX, this.offsetZ);
      if (c.caves[y - MIN_Y]) return 0;
    }
    if (y === c.height) return c.top;
    if (y < c.height) {
      if (y >= c.height - 3) return c.top === 4 || c.top === GRAVEL ? c.top : 2;
      if (y < 6 && y > MIN_Y + 1) {
        const veinX = x >> 2;
        const veinY = y >> 2;
        const veinZ = z >> 2;
        let hash = Math.imul(veinX, 374761393) ^ Math.imul(veinY, 668265263) ^ Math.imul(veinZ, 2147483647) ^ this.seed;
        hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
        hash = (hash ^ (hash >>> 16)) >>> 0;
        const distance = Math.abs((x & 3) - (hash & 3)) +
          Math.abs((y & 3) - ((hash >>> 2) & 3)) + Math.abs((z & 3) - ((hash >>> 4) & 3));
        if (distance <= 2) {
          const kind = (hash >>> 7) % 12;
          if (kind < 3) return COAL_ORE;
          if (kind < 5 && y <= 1) return IRON_ORE;
          if (kind === 5 && y <= -17 && distance < 2) return DIAMOND_ORE;
        }
      }
      return 3;
    }
    if (!shelf && y <= SEA) return WATER;
    if (c.tree && y <= c.height + c.tree) return 5;
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const distance = Math.abs(dx) + Math.abs(dz);
        if (distance > 2) continue;
        const neighbor = this.column(x + dx, z + dz);
        const relative = y - neighbor.height - neighbor.tree;
        if (neighbor.tree && relative >= -1 && relative <= 1 && (relative < 1 || distance <= 1)) return 6;
      }
    }
    return 0;
  }

  private write(x: number, y: number, z: number, id: number) {
    const k = key(x, z);
    let column = this.edits.get(k);
    if (!column) this.edits.set(k, column = new Map());
    column.set(y, id);
    this.torchLight.updateBlock(x, y, z, id === TORCH);
    this.flow.noteEdit([x, y, z]);
  }

  hasEdit(x: number, y: number, z: number) {
    return this.edits.get(key(x, z))?.has(y) ?? false;
  }

  set(x: number, y: number, z: number, id: number) {
    this.setMany([[x, y, z, id]]);
  }

  setMany(edits: Edit[]) {
    const chunks = new Set<string>();
    for (const [x, y, z, id] of edits) {
      this.write(x, y, z, id);
      for (const [bx, bz] of [[x, z], [x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]) {
        chunks.add(key(Math.floor(bx / SIZE), Math.floor(bz / SIZE)));
      }
    }
    for (const k of chunks) {
      if (this.meshes.has(k)) {
        const [cx, cz] = k.split(',').map(Number);
        this.build(cx, cz);
      }
    }
  }

  advanceFluids(player: THREE.Vector3, delta: number, canHarden: (cell: [number, number, number]) => boolean) {
    this.fluidTime += delta;
    if (this.fluidTime < .08) return false;
    const { changed, solidified } = this.flow.update(player.x, player.z, this.fluidTime, canHarden);
    this.fluidTime = 0;
    for (const [x, , z] of changed) {
      for (const [bx, bz] of [[x, z], [x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]) {
        const chunk = key(Math.floor(bx / SIZE), Math.floor(bz / SIZE));
        if (this.meshes.has(chunk)) this.fluidMeshes.add(chunk);
      }
    }
    if (!solidified.length) return false;
    this.setMany(solidified);
    return true;
  }

  private liquidSurface(x: number, y: number, z: number, id: number) {
    if (this.get(x, y + 1, z) === id) return 1;
    const flow = this.flow.get(x, y, z);
    if (!flow || this.getBase(x, y, z)) return .89;
    return flow.falling ? .91 : .88 - flow.level * (id === WATER ? .09 : .11);
  }

  underwater(position: THREE.Vector3) {
    const x = Math.floor(position.x);
    const y = Math.floor(position.y);
    const z = Math.floor(position.z);
    return this.get(x, y, z) === WATER && position.y - y < this.liquidSurface(x, y, z, WATER);
  }

  serialize(): Edit[] {
    const result: Edit[] = [];
    for (const [k, column] of this.edits) {
      const [x, z] = k.split(',').map(Number);
      for (const [y, id] of column) result.push([x, y, z, id]);
    }
    return result;
  }

  setDaylight(light: number) { this.torchLight.daylight.value = light; }
  nearTorch(x: number, y: number, z: number) { return this.torchLight.nearTorch(x, y, z); }

  stream(player: THREE.Vector3, radius = 2) {
    if (this.realm === 'island' && !this.center) {
      // Draw the small arena as a whole before the first frame after the portal.
      for (let cz = -2; cz <= 1; cz++) for (let cx = -2; cx <= 1; cx++) {
        if (!this.meshes.has(key(cx, cz))) this.build(cx, cz);
      }
    }
    this.torchLight.updatePlayer(player);
    const { x, z } = player;
    const cx = Math.floor(x / SIZE);
    const cz = Math.floor(z / SIZE);
    const streamKey = `${cx},${cz},${radius}`;
    if (this.center !== streamKey) {
      this.center = streamKey;
      const wanted = new Set<string>();
      this.pending = [];
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const k = key(cx + dx, cz + dz);
          wanted.add(k);
          if (!this.meshes.has(k)) this.pending.push([cx + dx, cz + dz]);
        }
      }
      this.pending.sort(([ax, az], [bx, bz]) =>
        (ax - cx) ** 2 + (az - cz) ** 2 - (bx - cx) ** 2 - (bz - cz) ** 2);
      for (const k of this.meshes.keys()) {
        const [mx, mz] = k.split(',').map(Number);
        const arena = this.realm === 'island' && mx >= -2 && mx <= 1 && mz >= -2 && mz <= 1;
        if (!arena && !wanted.has(k)) this.remove(k);
      }
      for (const k of this.columns.keys()) {
        const [bx, bz] = k.split(',').map(Number);
        if (Math.abs(bx - x) > (radius + 2) * SIZE || Math.abs(bz - z) > (radius + 2) * SIZE) this.columns.delete(k);
      }
    }
    const dirty = this.fluidMeshes.values().next().value;
    if (dirty !== undefined) {
      this.fluidMeshes.delete(dirty);
      if (this.meshes.has(dirty)) {
        const [cx, cz] = dirty.split(',').map(Number);
        this.build(cx, cz);
        return;
      }
    }
    const next = this.pending.shift();
    if (next) this.build(...next);
  }

  private remove(k: string) {
    const mesh = this.meshes.get(k);
    if (!mesh) return;
    mesh.removeFromParent();
    mesh.geometry.dispose();
    this.meshes.delete(k);
  }

  private build(cx: number, cz: number) {
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const waterIndices: number[] = [];
    const portalIndices: number[] = [];
    const cutoutIndices: number[] = [];
    const uvs: number[] = [];
    const ambient: number[] = [];
    const startX = cx * SIZE;
    const startZ = cz * SIZE;
    for (let lz = 0; lz < SIZE; lz++) {
      for (let lx = 0; lx < SIZE; lx++) {
        const x = startX + lx;
        const z = startZ + lz;
        const c = this.column(x, z);
        const edited = this.edits.get(key(x, z));
        let ceiling = Math.max(SEA, c.height + 8, this.flow.height(x, z), c.surfaceLake?.level ?? MIN_Y, (c.roof ?? MIN_Y) + 10);
        if (this.realm === 'overworld') ceiling = Math.max(ceiling, citadelTop(x, z, this.heightAt));
        for (const y of edited?.keys() ?? []) ceiling = Math.max(ceiling, y);
        for (let y = MIN_Y; y <= ceiling; y++) {
          const id = this.get(x, y, z);
          if (!id) continue;
          if (id === TORCH && !this.hasEdit(x, y, z)) {
            this.torchLight.updateBlock(x, y, z, true);
          }
          const plant = isCrop(id);
          const isLiquid = liquid(id);
          const portalAlongX = id === PORTAL && (this.get(x - 1, y, z) === PORTAL ||
            this.get(x + 1, y, z) === PORTAL);
          const surfaceY = isLiquid ? this.liquidSurface(x, y, z, id) : 1;
          for (const { d: [dx, dy, dz], corners, shade } of directions) {
            const adjacent = this.get(x + dx, y + dy, z + dz);
            if (plant && dx !== 1 && dz !== 1) continue;
            if (id === FINAL_GATE && dy !== 1) continue;
            if (!plant && (id === PORTAL ? (portalAlongX ? dz !== 1 : dx !== 1) : id !== TORCH && (adjacent === GLASS ? id === GLASS : solid(adjacent)))) continue;
            let faceBase = 0;
            if (isLiquid && adjacent === id) {
              if (dy !== 0) continue;
              faceBase = this.liquidSurface(x + dx, y, z + dz, id);
              if (faceBase >= surfaceY) continue;
            }
            const variation = ((Math.imul(x, 5479) ^ Math.imul(y, 313) ^ Math.imul(z, 7919)) & 15) / 15;
            const tint = shade * (.86 + variation * .22);
            const tile = faceTile(id, dy);
            const cover = this.column(x + dx, z + dz).height - y - dy;
            const sky = id === TORCH || id === LAVA || id === PORTAL || id === FINAL_GATE ? 1.1 :
              this.realm === 'depths' ? .46 : THREE.MathUtils.clamp(1.18 - cover * .19, .13, 1);
            const offset = positions.length / 3;
            corners.forEach(([vx, vy, vz], corner) => {
              if (plant) {
                const u = .08 + (corner % 2) * .84;
                positions.push(lx + u, y + vy * (.27 + (id - CROP_FIRST) * .22), lz + (dx ? u : 1 - u));
              } else if (id === FINAL_GATE) positions.push(lx + vx, y + .09, lz + vz);
              else if (id === PORTAL) positions.push(lx + (portalAlongX ? vx : .5), y + vy, lz + (portalAlongX ? .5 : vz));
              else if (id === TORCH) positions.push(lx + .42 + vx * .16, y + vy * .72, lz + .42 + vz * .16);
              else positions.push(lx + vx, y + faceBase + vy * (surfaceY - faceBase), lz + vz);
              ambient.push(sky);
              colors.push(tint, tint, tint);
              uvs.push(...tileUV(tile, corner));
            });
            const faceIndices = plant || id === GLASS ? cutoutIndices : id === WATER ? waterIndices : id === PORTAL || id === FINAL_GATE ? portalIndices : indices;
            faceIndices.push(offset, offset + 1, offset + 2, offset + 2, offset + 1, offset + 3);
          }
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('caveLight', new THREE.Float32BufferAttribute(ambient, 1));
    geometry.setIndex(indices.concat(waterIndices, portalIndices, cutoutIndices));
    if (indices.length) geometry.addGroup(0, indices.length, 0);
    if (waterIndices.length) geometry.addGroup(indices.length, waterIndices.length, 1);
    if (portalIndices.length) geometry.addGroup(indices.length + waterIndices.length, portalIndices.length, 2);
    if (cutoutIndices.length) geometry.addGroup(indices.length + waterIndices.length + portalIndices.length, cutoutIndices.length, 3);
    const mesh = new THREE.Mesh(geometry, [
      this.torchLight.material, this.torchLight.waterMaterial, this.torchLight.portalMaterial, this.torchLight.cutoutMaterial,
    ]);
    mesh.position.set(startX, 0, startZ);
    const k = key(cx, cz);
    this.remove(k);
    this.meshes.set(k, mesh);
    this.scene.add(mesh);
  }
}
