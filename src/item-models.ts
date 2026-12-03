import * as THREE from 'three';
import { TORCH } from './block-ids';
import { items } from './items';
import { blockAtlas, faceTile, itemIcon, tileUV } from './textures';

const blockMaterial = new THREE.MeshBasicMaterial({ map: blockAtlas, vertexColors: true });
const blockGeometries = new Map<number, THREE.BoxGeometry>();
const toolGeometry = new THREE.PlaneGeometry(1, 1);
const toolMaterials = new Map<number, THREE.MeshBasicMaterial>();

export function itemModel(id: number): THREE.Mesh {
  if (!items[id].placeable || id === TORCH) {
    let material = toolMaterials.get(id);
    if (!material) {
      const texture = new THREE.TextureLoader().load(itemIcon(id));
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      material = new THREE.MeshBasicMaterial({
        map: texture, alphaTest: .5, side: THREE.DoubleSide,
      });
      toolMaterials.set(id, material);
    }
    return new THREE.Mesh(toolGeometry, material);
  }
  let geometry = blockGeometries.get(id);
  if (!geometry) {
    geometry = new THREE.BoxGeometry();
    const uv = geometry.getAttribute('uv');
    const shades = [.83, .67, 1, .55, .91, .74];
    const colors: number[] = [];
    for (let face = 0; face < 6; face++) {
      const tile = faceTile(id, face === 2 ? 1 : face === 3 ? -1 : 0);
      for (let corner = 0; corner < 4; corner++) {
        uv.setXY(face * 4 + corner, ...tileUV(tile, corner ^ 2));
        colors.push(shades[face], shades[face], shades[face]);
      }
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    blockGeometries.set(id, geometry);
  }
  return new THREE.Mesh(geometry, blockMaterial);
}
