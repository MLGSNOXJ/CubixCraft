import * as THREE from 'three';
import { solid, type World } from './world';

export function blocked(world: World, point: THREE.Vector3) {
  return solid(world.get(Math.floor(point.x), Math.floor(point.y), Math.floor(point.z)));
}

export function clearSight(world: World, from: THREE.Vector3, to: THREE.Vector3, step: THREE.Vector3) {
  const count = Math.ceil(from.distanceTo(to) / .16);
  for (let i = 1; i < count; i++) {
    if (blocked(world, step.lerpVectors(from, to, i / count))) return false;
  }
  return true;
}
