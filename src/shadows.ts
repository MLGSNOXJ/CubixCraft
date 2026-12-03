import * as THREE from 'three';
import { clearSight } from './combat';
import { SHADOW_PEARL } from './items';
import type { GroundItems } from './drops';
import { solid, type World } from './world';

type Triple = [number, number, number];
export type SavedShadow = {
  key: string;
  home: Triple;
  position: Triple;
  health: number;
  hostile: boolean;
  respawn: number;
};
type Shadow = {
  key: string;
  home: THREE.Vector3;
  position: THREE.Vector3;
  health: number;
  hostile: boolean;
  respawn: number;
  attention: number;
  jump: number;
  cooldown: number;
  mesh?: THREE.Group;
};

const HEALTH = 20;
const hood = new THREE.BoxGeometry(.52, .48, .46);
const robe = new THREE.CylinderGeometry(.22, .43, 1.18, 5);
const eye = new THREE.BoxGeometry(.085, .038, .018);
const dark = new THREE.MeshBasicMaterial({ color: '#222439' });
const cloth = new THREE.MeshBasicMaterial({ color: '#374055' });
const teal = new THREE.MeshBasicMaterial({ color: '#a8ebc2' });
const amber = new THREE.MeshBasicMaterial({ color: '#ffac79' });

function shadowModel() {
  const group = new THREE.Group();
  const head = new THREE.Mesh(hood, dark);
  head.position.y = 1.47;
  const body = new THREE.Mesh(robe, cloth);
  body.position.y = .76;
  group.add(head, body);
  for (const x of [-.11, .11]) {
    const glint = new THREE.Mesh(eye, teal);
    glint.position.set(x, 1.49, .236);
    group.add(glint);
  }
  return group;
}

function triple(value: unknown): value is Triple {
  return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
}

export class Shadows {
  private states = new Map<string, Shadow>();
  private discoverDelay = 0;
  private sample = new THREE.Vector3();
  private hitPoint = new THREE.Vector3();
  private sphere = new THREE.Sphere(new THREE.Vector3(), .61);

  constructor(private scene: THREE.Scene, private world: World, private drops: GroundItems, saved?: SavedShadow[]) {
    if (world.realm !== 'overworld' || !Array.isArray(saved)) return;
    for (const entry of saved) {
      if (!entry || typeof entry.key !== 'string' || !triple(entry.home) || !triple(entry.position) ||
          !Number.isFinite(entry.health) || !Number.isFinite(entry.respawn)) continue;
      this.states.set(entry.key, {
        key: entry.key, home: new THREE.Vector3(...entry.home), position: new THREE.Vector3(...entry.position),
        health: THREE.MathUtils.clamp(entry.health, 0, HEALTH), hostile: entry.hostile === true,
        respawn: THREE.MathUtils.clamp(entry.respawn, 0, 35), attention: 0, jump: 2, cooldown: 0,
      });
    }
  }

  serialize(): SavedShadow[] {
    return Array.from(this.states.values(), state => ({
      key: state.key, home: state.home.toArray(), position: state.position.toArray(),
      health: state.health, hostile: state.hostile, respawn: state.respawn,
    }));
  }

  private walkable(x: number, y: number, z: number) {
    return solid(this.world.get(x, y - 1, z)) && !this.world.get(x, y, z) && !this.world.get(x, y + 1, z);
  }

  private ground(x: number, y: number, z: number) {
    const bx = Math.floor(x);
    const bz = Math.floor(z);
    for (const offset of [0, -1, 1, -2, 2]) {
      const by = Math.floor(y) + offset;
      if (this.walkable(bx, by, bz)) return new THREE.Vector3(bx + .5, by, bz + .5);
    }
  }

  private discover(player: THREE.Vector3) {
    if (player.y >= this.world.column(Math.floor(player.x), Math.floor(player.z)).height - 4) return false;
    const key = `${Math.floor(player.x / 24)},${Math.floor(player.z / 24)}`;
    if (this.states.has(key)) return false;
    for (const radius of [5, 7, 9]) {
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        const home = this.ground(player.x + Math.cos(angle) * radius, player.y, player.z + Math.sin(angle) * radius);
        if (!home || home.y >= this.world.column(Math.floor(home.x), Math.floor(home.z)).height - 3) continue;
        this.states.set(key, {
          key, home, position: home.clone(), health: HEALTH, hostile: false, respawn: 0,
          attention: 0, jump: 2.2, cooldown: .5,
        });
        return true;
      }
    }
    return false;
  }

  private teleport(state: Shadow, player: THREE.Vector3) {
    const start = Math.random() * Math.PI * 2;
    for (let i = 0; i < 12; i++) {
      const angle = start + i * Math.PI / 6;
      const position = this.ground(player.x + Math.cos(angle) * 3.2, player.y, player.z + Math.sin(angle) * 3.2);
      if (!position || position.distanceToSquared(state.position) < 2) continue;
      const head = position.clone().add(new THREE.Vector3(0, 1.1, 0));
      const playerChest = player.clone().add(new THREE.Vector3(0, 1, 0));
      if (!clearSight(this.world, head, playerChest, this.sample)) continue;
      state.position.copy(position);
      state.cooldown = Math.max(.45, state.cooldown);
      return true;
    }
    return false;
  }

  aim(ray: THREE.Ray, maxDistance: number) {
    let target: Shadow | undefined;
    let distance = maxDistance;
    for (const state of this.states.values()) {
      if (!state.mesh || !state.health) continue;
      this.sphere.center.copy(state.position).y += 1.08;
      const hit = ray.intersectSphere(this.sphere, this.hitPoint);
      if (!hit) continue;
      const range = hit.distanceTo(ray.origin);
      if (range > distance || !clearSight(this.world, ray.origin, hit, this.sample)) continue;
      distance = range;
      target = state;
    }
    return target;
  }

  hit(state: Shadow, damage: number) {
    if (!state.health) return;
    state.hostile = true;
    state.health = Math.max(0, state.health - damage);
    if (state.health) return;
    state.mesh?.removeFromParent();
    state.mesh = undefined;
    state.respawn = 35;
    this.drops.spawn({ id: SHADOW_PEARL, count: 1 }, state.position.clone().add(new THREE.Vector3(0, .6, 0)),
      new THREE.Vector3(0, 1.5, 0), .28);
  }

  tick(player: THREE.Vector3, eyes: THREE.Vector3, look: THREE.Vector3, delta: number, onHit: () => void) {
    if (this.world.realm !== 'overworld') return false;
    let changed = false;
    this.discoverDelay -= delta;
    if (this.discoverDelay <= 0) {
      this.discoverDelay = 1;
      changed = this.discover(player);
    }
    for (const state of this.states.values()) {
      if (state.position.distanceToSquared(player) > 31 ** 2) {
        state.mesh?.removeFromParent();
        state.mesh = undefined;
        continue;
      }
      if (!state.health) {
        state.respawn = Math.max(0, state.respawn - delta);
        changed = true;
        if (state.respawn || state.home.distanceToSquared(player) < 4 ** 2 ||
            !this.walkable(Math.floor(state.home.x), Math.floor(state.home.y), Math.floor(state.home.z))) continue;
        state.health = HEALTH;
        state.position.copy(state.home);
        state.hostile = false;
        state.attention = 0;
        state.jump = 2.2;
      }
      if (!state.mesh) {
        state.mesh = shadowModel();
        this.scene.add(state.mesh);
      }
      const toward = player.clone().sub(state.position);
      const distance = Math.hypot(toward.x, toward.z);
      const face = state.position.clone().add(new THREE.Vector3(0, 1.46, 0));
      const visible = distance < 13 && clearSight(this.world, eyes, face, this.sample);
      if (!state.hostile) {
        const facing = face.sub(eyes).normalize().dot(look) > .992;
        state.attention = visible && facing ? state.attention + delta : 0;
        if (state.attention >= .34) {
          state.hostile = true;
          state.jump = .7;
          changed = true;
        }
      } else {
        state.jump -= delta;
        state.cooldown -= delta;
        if (state.jump <= 0 && distance < 16) {
          if (this.teleport(state, player)) changed = true;
          state.jump = 2.8;
        } else if (visible && distance > 1.18) {
          const step = state.position.clone().addScaledVector(toward.setY(0).normalize(), delta * 2.05);
          if (this.walkable(Math.floor(step.x), Math.floor(step.y), Math.floor(step.z))) {
            state.position.copy(step);
            changed = true;
          }
        } else if (visible && distance <= 1.32 && Math.abs(toward.y) < 1.5 && state.cooldown <= 0) {
          onHit();
          state.cooldown = 1.18;
        }
      }
      state.mesh.position.copy(state.position);
      state.mesh.rotation.y = Math.atan2(player.x - state.position.x, player.z - state.position.z);
      for (const child of state.mesh.children.slice(2)) {
        (child as THREE.Mesh).material = state.hostile ? amber : teal;
      }
    }
    return changed;
  }
}
