import * as THREE from 'three';
import { fortressNear } from './fortress';
import { HEAT_ROD } from './items';
import type { GroundItems } from './drops';
import { solid, type World } from './world';

type Triple = [number, number, number];
export type SavedGuardian = {
  key: string;
  home: Triple;
  position: Triple;
  health: number;
  respawn: number;
};
type Guardian = {
  key: string;
  home: THREE.Vector3;
  position: THREE.Vector3;
  health: number;
  respawn: number;
  cooldown: number;
  flash: number;
  mesh?: THREE.Group;
};
type Fireball = { mesh: THREE.Mesh; velocity: THREE.Vector3; remaining: number };

const MAX_HEALTH = 16;
const coreShape = new THREE.OctahedronGeometry(.32);
const coreMaterial = new THREE.MeshBasicMaterial({ color: '#ffb65f' });
const patrolMaterial = new THREE.MeshBasicMaterial({ color: '#624154' });
const armorShape = new THREE.BoxGeometry(.24, .45, .34);
const trimShape = new THREE.BoxGeometry(.25, .085, .35);
const trimMaterial = new THREE.MeshBasicMaterial({ color: '#f38054' });
const ballShape = new THREE.IcosahedronGeometry(.17, 0);
const ballMaterial = new THREE.MeshBasicMaterial({ color: '#ff9651' });

function model() {
  const group = new THREE.Group();
  const core = new THREE.Mesh(coreShape, coreMaterial);
  core.rotation.y = Math.PI / 4;
  group.add(core);
  for (let i = 0; i < 3; i++) {
    const plate = new THREE.Group();
    plate.rotation.y = i * Math.PI * 2 / 3;
    const shield = new THREE.Mesh(armorShape, patrolMaterial);
    shield.position.set(.49, .03, 0);
    const seam = new THREE.Mesh(trimShape, trimMaterial);
    seam.position.set(.49, -.09, 0);
    plate.add(shield, seam);
    group.add(plate);
  }
  return group;
}

function triple(value: unknown): value is Triple {
  return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
}

export class Guardians {
  private states = new Map<string, Guardian>();
  private fireballs: Fireball[] = [];
  private sightStep = new THREE.Vector3();
  private hitPoint = new THREE.Vector3();
  private hitSphere = new THREE.Sphere(new THREE.Vector3(), .61);

  constructor(private scene: THREE.Scene, private world: World, private drops: GroundItems, saved?: SavedGuardian[]) {
    if (world.realm !== 'depths' || !Array.isArray(saved)) return;
    for (const data of saved) {
      if (!data || typeof data.key !== 'string' || !triple(data.home) || !triple(data.position) ||
          !Number.isFinite(data.health) || !Number.isFinite(data.respawn)) continue;
      this.states.set(data.key, {
        key: data.key, home: new THREE.Vector3(...data.home), position: new THREE.Vector3(...data.position),
        health: THREE.MathUtils.clamp(data.health, 0, MAX_HEALTH),
        respawn: THREE.MathUtils.clamp(data.respawn, 0, 40), cooldown: 1.4, flash: 0,
      });
    }
  }

  serialize(): SavedGuardian[] {
    return Array.from(this.states.values(), state => ({
      key: state.key, home: state.home.toArray(), position: state.position.toArray(),
      health: state.health, respawn: state.respawn,
    }));
  }

  private blocked(p: THREE.Vector3) {
    return solid(this.world.get(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)));
  }

  private sees(from: THREE.Vector3, to: THREE.Vector3) {
    const count = Math.ceil(from.distanceTo(to) / .16);
    for (let i = 1; i < count; i++) {
      if (this.blocked(this.sightStep.lerpVectors(from, to, i / count))) return false;
    }
    return true;
  }

  private discover(player: THREE.Vector3) {
    const { x, z, floor } = fortressNear(player.x, player.z);
    if (Math.hypot(player.x - x, player.z - z) > 31) return false;
    let added = false;
    for (const side of [-1, 1]) {
      const key = `${x},${z}:${side}`;
      if (this.states.has(key)) continue;
      const home = new THREE.Vector3(x + side * 2 + .5, floor + 2.15, z + side + .5);
      this.states.set(key, {
        key, home, position: home.clone(), health: MAX_HEALTH, respawn: 0, cooldown: side < 0 ? 1.8 : 2.7, flash: 0,
      });
      added = true;
    }
    return added;
  }

  private fire(from: THREE.Vector3, to: THREE.Vector3) {
    const mesh = new THREE.Mesh(ballShape, ballMaterial);
    const velocity = to.clone().sub(from).normalize().multiplyScalar(6.7);
    mesh.position.copy(from).addScaledVector(velocity, .09);
    this.scene.add(mesh);
    this.fireballs.push({ mesh, velocity, remaining: 3 });
  }

  clearProjectiles() {
    for (const shot of this.fireballs) shot.mesh.removeFromParent();
    this.fireballs = [];
  }

  private updateProjectiles(player: THREE.Vector3, delta: number, onHit: () => void) {
    this.fireballs = this.fireballs.filter(shot => {
      shot.remaining -= delta;
      const distance = shot.velocity.length() * delta;
      const steps = Math.max(1, Math.ceil(distance / .11));
      for (let step = 0; step < steps; step++) {
        const pos = shot.mesh.position.addScaledVector(shot.velocity, delta / steps);
        if (this.blocked(pos)) break;
        if (Math.abs(pos.x - player.x) < .44 && Math.abs(pos.z - player.z) < .44 &&
            pos.y >= player.y && pos.y <= player.y + 1.78) {
          onHit();
          break;
        }
        if (step === steps - 1 && shot.remaining > 0) {
          shot.mesh.rotateY(delta * 6);
          return true;
        }
      }
      shot.mesh.removeFromParent();
      return false;
    });
  }

  aim(ray: THREE.Ray, maxDistance: number) {
    let target: Guardian | undefined;
    let distance = maxDistance;
    for (const state of this.states.values()) {
      if (!state.mesh || !state.health) continue;
      this.hitSphere.center.copy(state.mesh.position);
      const hit = ray.intersectSphere(this.hitSphere, this.hitPoint);
      if (!hit) continue;
      const range = hit.distanceTo(ray.origin);
      if (range > distance || !this.sees(ray.origin, hit)) continue;
      distance = range;
      target = state;
    }
    return target;
  }

  hit(state: Guardian, damage: number) {
    if (!state.health) return;
    state.flash = .19;
    state.health = Math.max(0, state.health - damage);
    if (state.health) return;
    state.mesh?.removeFromParent();
    state.mesh = undefined;
    state.respawn = 40;
    this.drops.spawn({ id: HEAT_ROD, count: 1 }, state.position.clone(), new THREE.Vector3(0, 1.65, 0), .28);
  }

  tick(player: THREE.Vector3, delta: number, time: number, onHit: () => void) {
    if (this.world.realm !== 'depths') return false;
    let changed = this.discover(player);
    const focus = player.clone().add(new THREE.Vector3(0, 1.05, 0));
    for (const state of this.states.values()) {
      if (state.home.distanceToSquared(focus) > 34 ** 2) {
        state.mesh?.removeFromParent();
        state.mesh = undefined;
        continue;
      }
      if (!state.health) {
        state.respawn = Math.max(0, state.respawn - delta);
        changed = true;
        if (state.respawn > 0 || state.home.distanceToSquared(focus) < 3.5 ** 2 || this.blocked(state.home)) continue;
        state.health = MAX_HEALTH;
        state.position.copy(state.home);
        state.cooldown = 2;
      }
      if (!state.mesh) {
        state.mesh = model();
        this.scene.add(state.mesh);
      }
      const distance = state.position.distanceTo(focus);
      const clear = distance < 13 && this.sees(state.position, focus);
      if (clear) {
        state.cooldown -= delta;
        if (state.cooldown <= 0) {
          this.fire(state.position, focus);
          state.cooldown = 2.4;
        }
      } else {
        state.cooldown = Math.max(.85, state.cooldown);
      }
      const turn = time * .85 + state.home.x;
      const next = new THREE.Vector3(state.home.x + Math.cos(turn) * 1.15,
        state.home.y + Math.sin(turn * 1.7) * .17, state.home.z + Math.sin(turn) * 1.15);
      if (!this.blocked(next) && this.sees(state.position, next)) {
        const previous = state.position.clone();
        state.position.lerp(next, Math.min(1, delta * 2.7));
        changed ||= previous.distanceToSquared(state.position) > .000001;
      }
      state.mesh.position.copy(state.position);
      state.mesh.rotation.y = turn * 2;
      state.flash = Math.max(0, state.flash - delta);
      state.mesh.scale.setScalar(state.flash ? .9 : clear && state.cooldown < .38 ? 1.13 : 1);
    }
    this.updateProjectiles(player, delta, onHit);
    return changed;
  }
}
