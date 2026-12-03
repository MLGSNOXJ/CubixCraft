import * as THREE from 'three';
import { FINAL_GATE } from './block-ids';
import { CRYSTALS, ISLAND_FLOOR, exitCells } from './island';
import { ISLAND_TROPHY } from './items';
import { clearSight } from './combat';
import type { GroundItems } from './drops';
import type { World } from './world';

const HEALTH = 96;
const CYCLE = 22;
const crystalGeometry = new THREE.OctahedronGeometry(.66);
const glass = new THREE.MeshBasicMaterial({ color: '#bb95ed', transparent: true, opacity: .8 });
const crystalCore = new THREE.OctahedronGeometry(.3);
const strongGlass = new THREE.MeshBasicMaterial({ color: '#fff2ff' });
const shell = new THREE.MeshLambertMaterial({ color: '#514266' });
const wingMaterial = new THREE.MeshBasicMaterial({ color: '#80649c', side: THREE.DoubleSide });
const spineMaterial = new THREE.MeshBasicMaterial({ color: '#a895e0' });

export type SavedBattle = { health: number; crystals: boolean[]; phase: number; defeated: boolean };
type Breath = { mesh: THREE.Mesh; remaining: number; cooldown: number };

function part(width: number, height: number, length: number, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), shell);
  mesh.position.set(x, y, z);
  return mesh;
}

function dragonModel() {
  const group = new THREE.Group();
  group.add(part(1.05, .73, 2.2, 0, 0, 0), part(.67, .57, .81, 0, .13, 1.22));
  for (const sign of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(.13, .08, .03), spineMaterial);
    eye.position.set(sign * .23, .24, 1.64);
    group.add(eye);
  }
  for (let i = 0; i < 3; i++) {
    const crest = new THREE.Mesh(new THREE.ConeGeometry(.15, .41 - i * .06, 4), spineMaterial);
    crest.position.set(0, .39, .58 - i * .55);
    group.add(crest);
  }
  for (let i = 0; i < 4; i++) {
    const s = .48 - i * .08;
    group.add(part(s, s, .61, 0, i * .1, -1.24 - i * .55));
  }
  const wings = [-1, 1].map(side => {
    const wing = new THREE.Group();
    wing.position.x = side * .47;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      0,0,.62, side*2.15,.22,.52, side*3.35,.04,-1.13,
      0,0,.62, side*3.35,.04,-1.13, side*1.5,-.05,-1.22,
      0,0,.62, side*1.5,-.05,-1.22, 0,0,-.8,
    ], 3));
    wing.add(new THREE.Mesh(geometry, wingMaterial));
    group.add(wing);
    return wing;
  });
  return { group, wings };
}

export class FinalBattle {
  private health = HEALTH;
  private aliveCrystals = CRYSTALS.map(() => true);
  private phase = 0;
  private defeated = false;
  private dragon?: ReturnType<typeof dragonModel>;
  private crystals: THREE.Group[] = [];
  private lightLink?: THREE.Line;
  private breath?: Breath;
  private healTime = 0;
  private breathTime = 4;
  private contactTime = 0;
  private sphere = new THREE.Sphere(new THREE.Vector3(), 1);
  private sample = new THREE.Vector3();
  private point = new THREE.Vector3();

  constructor(private scene: THREE.Scene, private world: World, private drops: GroundItems, save?: SavedBattle) {
    if (world.realm !== 'island') return;
    if (save && Number.isFinite(save.health) && Number.isFinite(save.phase) &&
        Array.isArray(save.crystals) && save.crystals.length === CRYSTALS.length) {
      this.defeated = save.defeated === true;
      this.health = this.defeated ? 0 : THREE.MathUtils.clamp(save.health, 1, HEALTH);
      this.phase = THREE.MathUtils.euclideanModulo(save.phase, CYCLE);
      this.aliveCrystals = save.crystals.map(Boolean);
    }
    const fill = new THREE.AmbientLight('#c3b9eb', 1.35);
    const key = new THREE.DirectionalLight('#eee0ff', 1.5);
    key.position.set(-5, 14, 8);
    scene.add(fill, key);
    if (this.defeated) return;
    this.dragon = dragonModel();
    scene.add(this.dragon.group);
    this.crystals = CRYSTALS.map(([x, y, z], i) => {
      const jewel = new THREE.Group();
      jewel.position.set(x + .5, y + .81, z + .5);
      jewel.add(new THREE.Mesh(crystalGeometry, glass), new THREE.Mesh(crystalCore, strongGlass));
      if (this.aliveCrystals[i]) scene.add(jewel);
      return jewel;
    });
    const line = new THREE.BufferGeometry();
    line.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
    this.lightLink = new THREE.Line(line, new THREE.LineBasicMaterial({ color: '#cda7f6', transparent: true, opacity: .64 }));
    this.lightLink.frustumCulled = false;
    this.lightLink.visible = false;
    scene.add(this.lightLink);
    this.pose();
  }

  serialize(): SavedBattle | undefined {
    if (this.world.realm !== 'island') return;
    return { health: this.health, crystals: this.aliveCrystals.slice(), phase: this.phase, defeated: this.defeated };
  }

  get status() {
    return { health: this.health, max: HEALTH, crystals: this.aliveCrystals.filter(Boolean).length,
      landed: this.phase >= 14 && this.phase < 19, defeated: this.defeated };
  }

  private pose() {
    if (!this.dragon) return;
    const phase = this.phase;
    const angle = phase * Math.PI * 2 / 12;
    const orbit = phase < 11.5 ? 1 : phase < 14 ? (14 - phase) / 2.5 :
      phase < 19 ? 0 : (phase - 19) / 3;
    const liftAngle = phase >= 19 ? (phase - CYCLE) * Math.PI * 2 / 12 : angle;
    const position = this.dragon.group.position;
    position.set(Math.cos(liftAngle) * 13 * orbit, ISLAND_FLOOR + 2.15 +
      (5.5 + Math.sin(liftAngle * 1.8)) * orbit, Math.sin(liftAngle) * 13 * orbit);
    this.dragon.group.rotation.y = orbit ? Math.PI - liftAngle : .3;
    this.dragon.wings.forEach((wing, i) => {
      wing.rotation.z = (i === 0 ? 1 : -1) * (this.status.landed ? .4 : Math.sin(phase * 9.5) * .44);
    });
  }

  private victory() {
    this.defeated = true;
    this.dragon?.group.removeFromParent();
    this.dragon = undefined;
    this.lightLink?.removeFromParent();
    this.clearHazards();
    this.world.setMany(exitCells().map(cell => [...cell, FINAL_GATE]));
    this.drops.spawn({ id: ISLAND_TROPHY, count: 1 }, new THREE.Vector3(.5, 9.1, 2.5),
      new THREE.Vector3(0, 1.2, 0), .25);
  }

  clearHazards() {
    if (!this.breath) return;
    this.breath.mesh.removeFromParent();
    this.breath.mesh.geometry.dispose();
    (this.breath.mesh.material as THREE.Material).dispose();
    this.breath = undefined;
  }

  private range(ray: THREE.Ray, center: THREE.Vector3, radius: number, max: number) {
    this.sphere.center.copy(center);
    this.sphere.radius = radius;
    const target = ray.intersectSphere(this.sphere, this.point);
    if (!target || !clearSight(this.world, ray.origin, target, this.sample)) return Infinity;
    const distance = ray.origin.distanceTo(target);
    return distance <= max ? distance : Infinity;
  }

  hit(ray: THREE.Ray, reach: number, damage: number, ranged: boolean) {
    if (!this.dragon || this.defeated) return false;
    let crystal = -1;
    let range = this.range(ray, this.dragon.group.position, 1.23, reach);
    this.crystals.forEach((jewel, i) => {
      if (!this.aliveCrystals[i]) return;
      const distance = this.range(ray, jewel.position, .71, reach);
      if (distance < range) {
        crystal = i;
        range = distance;
      }
    });
    if (!Number.isFinite(range)) return false;
    if (crystal >= 0) {
      this.aliveCrystals[crystal] = false;
      this.crystals[crystal].removeFromParent();
      return true;
    }
    if (ranged || this.status.landed) {
      this.health = Math.max(this.aliveCrystals.some(Boolean) ? 1 : 0, this.health - damage);
      if (!this.health) this.victory();
    }
    return true;
  }

  tick(player: THREE.Vector3, delta: number, time: number, hurt: (amount: number) => void) {
    if (!this.dragon || this.defeated) return false;
    this.phase = (this.phase + delta) % CYCLE;
    this.pose();
    const boss = this.dragon.group.position;
    const closest = this.crystals
      .filter((_, i) => this.aliveCrystals[i])
      .sort((a, b) => a.position.distanceToSquared(boss) - b.position.distanceToSquared(boss))[0];
    for (const [i, jewel] of this.crystals.entries()) {
      if (!this.aliveCrystals[i]) continue;
      jewel.rotation.y = time * .9 + i;
      jewel.position.y = CRYSTALS[i][1] + .81 + Math.sin(time * 2.1 + i) * .12;
    }
    if (this.lightLink) {
      this.lightLink.visible = Boolean(closest);
      if (closest) {
        const points = this.lightLink.geometry.getAttribute('position');
        points.setXYZ(0, boss.x, boss.y, boss.z);
        points.setXYZ(1, closest.position.x, closest.position.y, closest.position.z);
        points.needsUpdate = true;
      }
    }
    this.healTime += delta;
    if (this.healTime >= 1.2) {
      this.healTime -= 1.2;
      if (closest) this.health = Math.min(HEALTH, this.health + 5);
    }
    this.breathTime -= delta;
    if (this.breathTime <= 0 && !this.breath && player.y > 4) {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(2.15, 20),
        new THREE.MeshBasicMaterial({ color: '#e5a0fa', transparent: true, opacity: .27,
          depthWrite: false, side: THREE.DoubleSide }));
      mesh.position.set(player.x, player.y + .025, player.z);
      mesh.rotation.x = -Math.PI / 2;
      this.scene.add(mesh);
      this.breath = { mesh, remaining: 2.45, cooldown: 0 };
      this.breathTime = 5.3;
    }
    if (this.breath) {
      this.breath.remaining -= delta;
      this.breath.cooldown -= delta;
      const { x, y, z } = this.breath.mesh.position;
      if (this.breath.remaining < 1.5) {
        (this.breath.mesh.material as THREE.MeshBasicMaterial).opacity = .55;
        if (this.breath.cooldown <= 0 && Math.hypot(player.x - x, player.z - z) < 2.1 && Math.abs(player.y - y) < 1.3) {
          hurt(3);
          this.breath.cooldown = .65;
        }
      }
      if (this.breath.remaining <= 0) this.clearHazards();
    }
    this.contactTime -= delta;
    if (this.contactTime <= 0 && boss.distanceToSquared(this.point.copy(player).setY(player.y + 1)) < 1.35 ** 2) {
      hurt(2);
      this.contactTime = 1.2;
    }
    return true;
  }
}
