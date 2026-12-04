import * as THREE from 'three';
import { clearSight } from './combat';
import { COAL } from './items';
import type { GroundItems } from './drops';
import { solid, type World } from './world';

type Triple = [number, number, number];
export type SavedWalker = { position: Triple; health: number };
type Walker = { position: THREE.Vector3; health: number; attack: number; mesh: THREE.Group; legs: THREE.Mesh[] };

export const WALKER_HEALTH = 16;
const rock = new THREE.MeshBasicMaterial({ color: '#53666d' });
const darkRock = new THREE.MeshBasicMaterial({ color: '#3c4b58' });
const moss = new THREE.MeshBasicMaterial({ color: '#72826c' });
const geometries = new Map<string, THREE.BoxGeometry>();
const eye = new THREE.MeshBasicMaterial({ color: '#edc287' });

function model() {
  const mesh = new THREE.Group();
  function piece(w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) {
    const key = `${w},${h},${d}`;
    let geometry = geometries.get(key);
    if (!geometry) {
      geometry = new THREE.BoxGeometry(w, h, d);
      geometries.set(key, geometry);
    }
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    mesh.add(part);
    return part;
  }
  piece(.57, .56, .34, 0, .94, 0, darkRock);
  piece(.56, .42, .48, 0, 1.43, .025, rock);
  piece(.42, .09, .24, -.12, 1.65, -.115, moss);
  for (const side of [-1, 1]) {
    piece(.18, .64, .22, side * .36, .86, .035, rock);
    piece(.09, .055, .03, side * .125, 1.47, .276, eye);
  }
  const legs = [-1, 1].map(side => piece(.23, .55, .25, side * .15, .29, 0, rock));
  return { mesh, legs };
}

export class NightWalkers {
  private walkers: Walker[] = [];
  private spawnTimer = 1;
  private sample = new THREE.Vector3();
  private target = new THREE.Vector3();
  private sphere = new THREE.Sphere(new THREE.Vector3(), .61);

  constructor(private scene: THREE.Scene, private world: World, private drops: GroundItems, saved?: SavedWalker[]) {
    if (world.realm !== 'overworld' || !Array.isArray(saved)) return;
    for (const state of saved.slice(0, 3)) {
      if (!state || !Array.isArray(state.position) || state.position.length !== 3 ||
          !state.position.every(Number.isFinite) || !(state.health > 0 && state.health <= WALKER_HEALTH)) continue;
      this.add(new THREE.Vector3(...state.position), state.health);
    }
  }

  private add(position: THREE.Vector3, health = WALKER_HEALTH) {
    const view = model();
    view.mesh.position.copy(position);
    this.scene.add(view.mesh);
    this.walkers.push({ ...view, position, health, attack: .55 });
  }

  serialize(): SavedWalker[] {
    return this.walkers.map(walker => ({ position: walker.position.toArray(), health: walker.health }));
  }

  private walkable(x: number, y: number, z: number) {
    return solid(this.world.get(x, y - 1, z)) &&
      this.world.get(x, y, z) === 0 && this.world.get(x, y + 1, z) === 0;
  }

  private spawn(player: THREE.Vector3) {
    const start = Math.random() * Math.PI * 2;
    for (let i = 0; i < 14; i++) {
      const angle = start + i * Math.PI / 7;
      const radius = 8.5 + (i % 3) * 2.4;
      const x = Math.floor(player.x + Math.cos(angle) * radius);
      const z = Math.floor(player.z + Math.sin(angle) * radius);
      const y = this.world.column(x, z).height + 1;
      if (Math.abs(player.y - y) > 6 || y <= 8 || !this.walkable(x, y, z) ||
          this.world.nearTorch(x + .5, y, z + .5)) continue;
      if (this.walkers.some(other => other.position.distanceToSquared(this.sample.set(x + .5,y,z + .5)) < 4 ** 2)) continue;
      this.add(new THREE.Vector3(x + .5, y, z + .5));
      return true;
    }
    return false;
  }

  private move(walker: Walker, toward: THREE.Vector3, dt: number) {
    const step = toward.clone().setY(0).normalize().multiplyScalar(dt * 2.65);
    const base = walker.position;
    for (const direction of [0, .76, -.76]) {
      const dx = step.x * Math.cos(direction) - step.z * Math.sin(direction);
      const dz = step.x * Math.sin(direction) + step.z * Math.cos(direction);
      const x = base.x + dx;
      const z = base.z + dz;
      for (const dy of [0, 1, -1]) {
        if (!this.walkable(Math.floor(x), base.y + dy, Math.floor(z))) continue;
        base.set(x, base.y + dy, z);
        return true;
      }
    }
    return false;
  }

  aim(ray: THREE.Ray, maxDistance: number) {
    let target: Walker | undefined;
    let distance = maxDistance;
    for (const walker of this.walkers) {
      this.sphere.center.copy(walker.position).y += 1.02;
      const point = ray.intersectSphere(this.sphere, this.target);
      if (!point) continue;
      const range = ray.origin.distanceTo(point);
      if (range > distance || !clearSight(this.world, ray.origin, point, this.sample)) continue;
      distance = range;
      target = walker;
    }
    return target;
  }

  hit(walker: Walker, damage: number) {
    walker.health = Math.max(0, walker.health - damage);
    if (walker.health) return;
    walker.mesh.removeFromParent();
    this.walkers = this.walkers.filter(other => other !== walker);
    this.drops.spawn({ id: COAL, count: 1 }, walker.position.clone().add(new THREE.Vector3(0, .55, 0)),
      new THREE.Vector3(0, 1.3, 0), .28);
  }

  tick(player: THREE.Vector3, dt: number, time: number, night: boolean, hit: () => void) {
    if (this.world.realm !== 'overworld') return false;
    let changed = false;
    for (const walker of this.walkers) {
      if (!night || walker.position.distanceToSquared(player) > 34 ** 2) {
        walker.mesh.removeFromParent();
        walker.health = 0;
        changed = true;
        continue;
      }
      const toward = player.clone().sub(walker.position);
      const distance = Math.hypot(toward.x, toward.z);
      walker.attack -= dt;
      const walking = distance > 1.13 && this.move(walker, toward, dt);
      changed ||= walking;
      if (walker.attack <= 0 && distance < 1.42 && Math.abs(toward.y) < 1.35 &&
          clearSight(this.world, walker.position.clone().setY(walker.position.y + 1),
            player.clone().setY(player.y + 1), this.sample)) {
        hit();
        walker.attack = 1.3;
      }
      walker.mesh.position.copy(walker.position);
      walker.mesh.rotation.y = Math.atan2(toward.x, toward.z);
      walker.legs.forEach((leg, i) => { leg.rotation.x = walking ? Math.sin(time * 10 + i * Math.PI) * .46 : 0; });
    }
    this.walkers = this.walkers.filter(walker => walker.health > 0);
    if (night && this.walkers.length < 3) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const spawned = this.spawn(player);
        this.spawnTimer = spawned ? 7 : 2;
        changed ||= spawned;
      }
    } else if (!night) this.spawnTimer = 1;
    return changed;
  }
}
