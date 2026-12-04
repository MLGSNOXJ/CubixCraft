import * as THREE from 'three';
import { GLASS, TORCH } from './block-ids';
import { items } from './items';
import { blockAtlas, faceTile, itemIcon, itemSprite, tileUV } from './textures';

const blockMaterial = new THREE.MeshBasicMaterial({ map: blockAtlas, vertexColors: true });
const glassMaterial = new THREE.MeshBasicMaterial({ map: blockAtlas, vertexColors: true, alphaTest: .5 });
const blockGeometries = new Map<number, THREE.BoxGeometry>();
const voxelMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
const voxelGeometries = new Map<number, THREE.BufferGeometry>();
const toolGeometry = new THREE.PlaneGeometry(1, 1);
const toolMaterials = new Map<number, THREE.MeshBasicMaterial>();

function voxelGeometry(sprite: Uint8ClampedArray) {
  const size = 16;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const color = new THREE.Color();
  const depth = 1.25 / size;
  const present = (x: number, y: number) =>
    x >= 0 && x < size && y >= 0 && y < size && sprite[(y * size + x) * 4 + 3] > 127;

  function face(corners: number[][], shade: number) {
    const index = positions.length / 3;
    for (const corner of corners) {
      positions.push(...corner);
      colors.push(color.r * shade, color.g * shade, color.b * shade);
    }
    indices.push(index, index + 1, index + 2, index + 2, index + 1, index + 3);
  }

  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (!present(x, y)) continue;
    const i = (y * size + x) * 4;
    color.setRGB(sprite[i] / 255, sprite[i + 1] / 255, sprite[i + 2] / 255, THREE.SRGBColorSpace);
    const l = x / size - .5;
    const r = (x + 1) / size - .5;
    const b = .5 - (y + 1) / size;
    const t = .5 - y / size;
    const f = depth;
    const k = -depth;
    face([[l,b,f],[r,b,f],[l,t,f],[r,t,f]], 1);
    face([[r,b,k],[l,b,k],[r,t,k],[l,t,k]], .82);
    if (!present(x - 1, y)) face([[l,b,k],[l,b,f],[l,t,k],[l,t,f]], .63);
    if (!present(x + 1, y)) face([[r,b,f],[r,b,k],[r,t,f],[r,t,k]], .72);
    if (!present(x, y - 1)) face([[l,t,f],[r,t,f],[l,t,k],[r,t,k]], 1.05);
    if (!present(x, y + 1)) face([[l,b,k],[r,b,k],[l,b,f],[r,b,f]], .57);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

export function itemModel(id: number): THREE.Mesh {
  if (!items[id].placeable || id === TORCH) {
    const sprite = itemSprite(id);
    if (sprite) {
      let geometry = voxelGeometries.get(id);
      if (!geometry) {
        geometry = voxelGeometry(sprite);
        voxelGeometries.set(id, geometry);
      }
      return new THREE.Mesh(geometry, voxelMaterial);
    }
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
  return new THREE.Mesh(geometry, id === GLASS ? glassMaterial : blockMaterial);
}

export function heldBowModel() {
  const group = new THREE.Group();
  const limbMaterial = new THREE.MeshBasicMaterial({ color: '#b48054' });
  const gripMaterial = new THREE.MeshBasicMaterial({ color: '#665144' });
  const tipMaterial = new THREE.MeshBasicMaterial({ color: '#d6bb81' });
  const stringMaterial = new THREE.MeshBasicMaterial({ color: '#e4dfbd' });
  const segmentGeometry = new THREE.BoxGeometry(1, 1, 1);
  const points = [
    new THREE.Vector3(.17, -.43, 0), new THREE.Vector3(.065, -.34, 0),
    new THREE.Vector3(-.015, -.21, 0), new THREE.Vector3(-.044, -.08, 0),
    new THREE.Vector3(-.044, .08, 0), new THREE.Vector3(-.015, .21, 0),
    new THREE.Vector3(.065, .34, 0), new THREE.Vector3(.17, .43, 0),
  ];

  function segment(mesh: THREE.Mesh, start: THREE.Vector3, end: THREE.Vector3, width: number, depth: number) {
    mesh.position.copy(start).lerp(end, .5);
    mesh.scale.set(width, start.distanceTo(end) + width * .35, depth);
    mesh.rotation.z = Math.atan2(start.x - end.x, end.y - start.y);
  }

  for (let i = 1; i < points.length; i++) {
    const limb = new THREE.Mesh(segmentGeometry, i === 4 ? gripMaterial :
      i === 1 || i === points.length - 1 ? tipMaterial : limbMaterial);
    segment(limb, points[i - 1], points[i], i === 4 ? .088 : .062, .09);
    group.add(limb);
  }
  const lower = new THREE.Mesh(segmentGeometry, stringMaterial);
  const upper = new THREE.Mesh(segmentGeometry, stringMaterial);
  const center = new THREE.Vector3();
  group.add(lower, upper);
  function draw(tension: number) {
    center.set(.17 + .29 * tension, 0, 0);
    segment(lower, points[0], center, .018, .021);
    segment(upper, center, points[points.length - 1], .018, .021);
  }
  draw(0);
  return { group, draw };
}
