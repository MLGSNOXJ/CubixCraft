import * as THREE from 'three';
import { itemModel } from './item-models';
import { readSlots, store, type Slots, type Stack } from './items';
import { World, solid } from './world';

type Triple = [number, number, number];
export type SavedDrop = { stack: Stack; position: Triple; velocity: Triple; delay: number };
type Drop = {
  stack: Stack;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  delay: number;
  phase: number;
  mesh?: THREE.Mesh;
};
const RADIUS = .115;
const PICKUP_RANGE = .86;

function triple(value: unknown): value is Triple {
  return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
}

export class GroundItems {
  private drops: Drop[] = [];

  constructor(private scene: THREE.Scene, private world: World, saved: unknown) {
    if (!Array.isArray(saved)) return;
    for (const drop of saved) {
      if (!drop || !readSlots([drop.stack], 1) || !drop.stack ||
          !triple(drop.position) || !triple(drop.velocity) || !Number.isFinite(drop.delay)) continue;
      this.spawn(drop.stack, new THREE.Vector3(...drop.position), new THREE.Vector3(...drop.velocity),
        THREE.MathUtils.clamp(drop.delay, 0, 2));
    }
  }

  spawn(stack: Stack, position: THREE.Vector3, velocity: THREE.Vector3, delay: number) {
    this.drops.push({ stack, position, velocity, delay, phase: Math.random() * Math.PI * 2 });
  }

  serialize(): SavedDrop[] {
    return this.drops.map(drop => ({
      stack: drop.stack, position: drop.position.toArray(), velocity: drop.velocity.toArray(), delay: drop.delay,
    }));
  }

  private collides({ x, y, z }: THREE.Vector3) {
    for (let bx = Math.floor(x - RADIUS); bx <= Math.floor(x + RADIUS); bx++) {
      for (let by = Math.floor(y - RADIUS); by <= Math.floor(y + RADIUS); by++) {
        for (let bz = Math.floor(z - RADIUS); bz <= Math.floor(z + RADIUS); bz++) {
          if (solid(this.world.get(bx, by, bz))) return true;
        }
      }
    }
    return false;
  }

  private move(drop: Drop, axis: 'x' | 'y' | 'z', delta: number) {
    const before = drop.position[axis];
    drop.position[axis] += delta;
    if (!this.collides(drop.position)) return true;
    drop.position[axis] = before;
    return false;
  }

  tick(player: THREE.Vector3, inventory: Slots, delta: number, active: boolean, time: number) {
    let changed = false;
    let pickedUp = false;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      if (drop.position.distanceToSquared(player) > 46 ** 2) {
        drop.mesh?.removeFromParent();
        drop.mesh = undefined;
        continue;
      }
      if (!drop.mesh) {
        drop.mesh = itemModel(drop.stack.id);
        drop.mesh.scale.setScalar(.23);
        this.scene.add(drop.mesh);
      }

      if (active && delta > 0) {
        const previousDelay = drop.delay;
        drop.delay = Math.max(0, drop.delay - delta);
        changed ||= drop.delay !== previousDelay;
        const steps = Math.ceil(delta / .0125);
        const step = delta / steps;
        for (let j = 0; j < steps; j++) {
          drop.velocity.y = Math.max(-14, drop.velocity.y - 17 * step);
          const landed = !this.move(drop, 'y', drop.velocity.y * step);
          if (!landed) changed = true;
          if (landed) {
            drop.velocity.y = 0;
            drop.velocity.x *= .75;
            drop.velocity.z *= .75;
          }
          for (const axis of ['x', 'z'] as const) {
            if (Math.abs(drop.velocity[axis]) < .02) {
              drop.velocity[axis] = 0;
            } else if (this.move(drop, axis, drop.velocity[axis] * step)) {
              changed = true;
            } else {
              drop.velocity[axis] = 0;
            }
          }
        }
        const { x, y, z } = drop.position;
        const distance = Math.hypot(x - player.x, z - player.z, y - THREE.MathUtils.clamp(y, player.y + .15, player.y + 1.55));
        if (!drop.delay && distance < PICKUP_RANGE && store(drop.stack, inventory)) {
          drop.mesh.removeFromParent();
          this.drops.splice(i, 1);
          pickedUp = changed = true;
          continue;
        }
      }
      drop.mesh.position.copy(drop.position);
      drop.mesh.position.y += .10 + Math.sin(time * 2.4 + drop.phase) * .055;
      drop.mesh.rotation.set(.12, time * 1.1 + drop.phase, .08);
    }
    return { changed, pickedUp };
  }
}
