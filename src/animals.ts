import * as THREE from 'three';
import { HIDE } from './armor';
import { clearSight } from './combat';
import { FEATHER, RAW_BIRD, RAW_BOAR } from './items';
import type { GroundItems } from './drops';
import { solid, type World } from './world';

type Triple = [number, number, number];
type Species = 'boar' | 'bird';
export type SavedAnimal = { key: string; species: Species; home: Triple; position: Triple; health: number; respawn: number };

const profiles = {
  boar: { label: 'Лесной кабан', health: 10, center: .61, radius: .60, speed: 1.18, food: RAW_BOAR, count: 2 },
  bird: { label: 'Луговая птица', health: 4, center: .44, radius: .39, speed: 1.05, food: RAW_BIRD, count: 1 },
};
const materials = ['#805747', '#63443c', '#a37962', '#e4dac3', '#382e37',
  '#a6a091', '#d2c2a2', '#927c65', '#c4a06f'].map(color => new THREE.MeshBasicMaterial({ color }));
const geometries = new Map<string, THREE.BoxGeometry>();

function model(species: Species) {
  const mesh = new THREE.Group();
  function piece(w: number, h: number, d: number, x: number, y: number, z: number, material: number) {
    const key = `${w},${h},${d}`;
    let geometry = geometries.get(key);
    if (!geometry) {
      geometry = new THREE.BoxGeometry(w, h, d);
      geometries.set(key, geometry);
    }
    const part = new THREE.Mesh(geometry, materials[material]);
    part.position.set(x, y, z);
    mesh.add(part);
    return part;
  }
  const legs: THREE.Mesh[] = [];
  if (species === 'boar') {
    piece(.67,.62,1.05,0,.60,-.04,0);
    piece(.46,.13,.76,0,.90,-.16,1);
    piece(.49,.47,.45,0,.62,.56,1);
    piece(.33,.22,.21,0,.52,.86,2);
    for (const side of [-1,1]) {
      piece(.12,.22,.13,side*.17,.89,.45,0);
      piece(.06,.05,.025,side*.14,.69,.79,4);
      piece(.053,.115,.07,side*.155,.47,.943,3);
      for (const z of [-.36,.32]) legs.push(piece(.15,.36,.15,side*.21,.19,z,1));
    }
  } else {
    piece(.39,.37,.45,0,.44,0,5);
    piece(.31,.28,.28,0,.63,.24,6);
    piece(.14,.08,.19,0,.62,.44,8);
    piece(.19,.095,.23,0,.54,-.27,7);
    for (const side of [-1,1]) {
      piece(.08,.22,.29,side*.205,.46,-.04,7);
      piece(.045,.044,.026,side*.105,.67,.385,4);
      legs.push(piece(.06,.28,.067,side*.09,.14,.02,8));
    }
  }
  return { mesh, legs };
}

type Animal = {
  key: string; species: Species; home: THREE.Vector3; position: THREE.Vector3;
  health: number; respawn: number; fleeFor: number; direction: number;
  view?: ReturnType<typeof model>;
};

function triple(value: unknown): value is Triple {
  return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
}

export class Animals {
  private states = new Map<string, Animal>();
  private spawnTimer = 0;
  private sphere = new THREE.Sphere(new THREE.Vector3(), .5);
  private point = new THREE.Vector3();
  private sample = new THREE.Vector3();

  constructor(private scene: THREE.Scene, private world: World, private drops: GroundItems, saved?: SavedAnimal[]) {
    if (world.realm !== 'overworld' || !Array.isArray(saved)) return;
    for (const value of saved) {
      if (!value || !(value.species === 'boar' || value.species === 'bird') ||
          typeof value.key !== 'string' || !triple(value.home) || !triple(value.position) ||
          !Number.isFinite(value.health) || !Number.isFinite(value.respawn)) continue;
      this.states.set(value.key, {
        ...value, health: Math.max(0, Math.min(profiles[value.species].health, value.health)),
        home: new THREE.Vector3(...value.home), position: new THREE.Vector3(...value.position),
        respawn: Math.max(0, Math.min(65, value.respawn)), fleeFor: 0, direction: 0,
      });
    }
  }

  serialize(): SavedAnimal[] {
    return Array.from(this.states.values(), animal => ({
      key: animal.key, species: animal.species, home: animal.home.toArray(), position: animal.position.toArray(),
      health: animal.health, respawn: animal.respawn,
    }));
  }

  private clearGround(x: number, y: number, z: number) {
    return solid(this.world.get(x, y - 1, z)) &&
      this.world.get(x, y, z) === 0 && this.world.get(x, y + 1, z) === 0;
  }

  private populate(player: THREE.Vector3) {
    if (player.y < this.world.column(Math.floor(player.x), Math.floor(player.z)).height - 5) return false;
    let changed = false;
    const rx = Math.floor(player.x / 16);
    const rz = Math.floor(player.z / 16);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const cx = rx + dx;
      const cz = rz + dz;
      for (const species of ['boar', 'bird'] as const) {
        const key = `${cx},${cz}:${species}`;
        if (this.states.has(key)) continue;
        const hash = (Math.imul(cx, 313739) ^ Math.imul(cz, 7919) ^ (species === 'boar' ? 343 : 137)) >>> 0;
        for (let i = 0; i < 10; i++) {
          const x = cx * 16 + (hash + i * 7) % 16;
          const z = cz * 16 + ((hash >>> 6) + i * 11) % 16;
          const column = this.world.column(x, z);
          const y = column.height + 1;
          const range = Math.hypot(x + .5 - player.x, z + .5 - player.z);
          if (range < 4 || range > 19 || y <= 8 || Math.abs(y - player.y) > 8 ||
              ![1, 8].includes(column.top) || !this.clearGround(x, y, z)) continue;
          const home = new THREE.Vector3(x + .5, y, z + .5);
          this.states.set(key, {
            key, species, home, position: home.clone(), health: profiles[species].health,
            respawn: 0, fleeFor: 0, direction: hash % 628 / 100,
          });
          changed = true;
          break;
        }
      }
    }
    return changed;
  }

  aim(ray: THREE.Ray, maxDistance: number) {
    let candidate: Animal | undefined;
    let distance = maxDistance;
    for (const animal of this.states.values()) {
      if (!animal.view || !animal.health) continue;
      const profile = profiles[animal.species];
      this.sphere.center.copy(animal.position).y += profile.center;
      this.sphere.radius = profile.radius;
      const hit = ray.intersectSphere(this.sphere, this.point);
      if (!hit) continue;
      const range = ray.origin.distanceTo(hit);
      if (range > distance || !clearSight(this.world, ray.origin, hit, this.sample)) continue;
      distance = range;
      candidate = animal;
    }
    if (!candidate) return;
    const animal = candidate;
    return { position: animal.position, label: profiles[animal.species].label, max: profiles[animal.species].health,
      health: animal.health, hit: (amount: number) => this.hit(animal, amount) };
  }

  private hit(animal: Animal, damage: number) {
    if (!animal.health) return;
    animal.health = Math.max(0, animal.health - damage);
    animal.fleeFor = 3;
    if (animal.health) return;
    animal.view?.mesh.removeFromParent();
    animal.view = undefined;
    animal.respawn = 65;
    const profile = profiles[animal.species];
    const location = animal.position.clone().add(new THREE.Vector3(0, .45, 0));
    this.drops.spawn({ id: profile.food, count: profile.count }, location,
      new THREE.Vector3(.26, 1.35, 0), .28);
    const material = animal.species === 'bird' ? { id: FEATHER, count: 1 } : { id: HIDE, count: 2 };
    this.drops.spawn(material, location.clone(),
      new THREE.Vector3(-.26, 1.25, 0), .28);
  }

  tick(player: THREE.Vector3, dt: number, time: number, daylight = true) {
    if (this.world.realm !== 'overworld') return false;
    this.spawnTimer -= dt;
    let changed = false;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 2;
      if (daylight) changed = this.populate(player);
    }
    for (const animal of this.states.values()) {
      if (animal.home.distanceToSquared(player) > 29 ** 2) {
        animal.view?.mesh.removeFromParent();
        animal.view = undefined;
        continue;
      }
      if (!animal.health) {
        animal.respawn = Math.max(0, animal.respawn - dt);
        changed = true;
        if (animal.respawn || animal.home.distanceToSquared(player) < 4 ** 2 ||
            !this.clearGround(Math.floor(animal.home.x), animal.home.y, Math.floor(animal.home.z))) continue;
        animal.health = profiles[animal.species].health;
        animal.position.copy(animal.home);
        animal.fleeFor = 0;
      }
      if (!animal.view) {
        animal.view = model(animal.species);
        this.scene.add(animal.view.mesh);
      }
      animal.fleeFor = Math.max(0, animal.fleeFor - dt);
      const walking = animal.fleeFor > 0 || Math.sin(time * .92 + animal.home.x) > -.11;
      if (walking) {
        if (animal.fleeFor > 0) {
          animal.direction = Math.atan2(animal.position.x - player.x, animal.position.z - player.z);
        } else if (animal.position.distanceToSquared(animal.home) > 5 ** 2) {
          animal.direction = Math.atan2(animal.home.x - animal.position.x, animal.home.z - animal.position.z);
        }
        const speed = profiles[animal.species].speed * dt * (animal.fleeFor > 0 ? 2.45 : 1);
        const x = animal.position.x + Math.sin(animal.direction) * speed;
        const z = animal.position.z + Math.cos(animal.direction) * speed;
        const y = [animal.position.y, animal.position.y + 1, animal.position.y - 1]
          .find(level => this.clearGround(Math.floor(x), level, Math.floor(z)));
        if (y === undefined) animal.direction += 1.2;
        else {
          animal.position.set(x, y, z);
          changed = true;
        }
      }
      animal.view.mesh.position.copy(animal.position);
      animal.view.mesh.rotation.y = animal.direction;
      animal.view.legs.forEach((leg, index) => {
        leg.rotation.x = walking ? Math.sin(time * (animal.fleeFor ? 16 : 9) + index * Math.PI) * .36 : 0;
      });
    }
    return changed;
  }
}
