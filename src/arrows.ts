import * as THREE from 'three';
import { blocked } from './combat';
import type { World } from './world';

type Shot = { mesh: THREE.Group; velocity: THREE.Vector3; time: number; damage: number };
const wood = new THREE.MeshBasicMaterial({ color: '#b59471' });
const point = new THREE.MeshBasicMaterial({ color: '#d1d9e0' });
const shaftGeometry = new THREE.CylinderGeometry(.019, .019, .48, 5);
const tipGeometry = new THREE.ConeGeometry(.043, .13, 5);
const up = new THREE.Vector3(0, 1, 0);

export class Arrows {
  private shots: Shot[] = [];
  private ray = new THREE.Ray();
  private next = new THREE.Vector3();

  constructor(private scene: THREE.Scene, private world: World) {}

  shoot(origin: THREE.Vector3, direction: THREE.Vector3, charge: number) {
    const mesh = new THREE.Group();
    mesh.add(new THREE.Mesh(shaftGeometry, wood));
    const tip = new THREE.Mesh(tipGeometry, point);
    tip.position.y = .28;
    mesh.add(tip);
    const velocity = direction.clone().multiplyScalar(15 + charge * 18);
    mesh.position.copy(origin).addScaledVector(direction, .12);
    mesh.quaternion.setFromUnitVectors(up, direction);
    this.scene.add(mesh);
    this.shots.push({ mesh, velocity, time: 3, damage: Math.round(4 + charge * 5) });
  }

  clear() {
    for (const shot of this.shots) shot.mesh.removeFromParent();
    this.shots = [];
  }

  tick(delta: number, hit: (ray: THREE.Ray, range: number, damage: number) => boolean) {
    this.shots = this.shots.filter(shot => {
      shot.time -= delta;
      shot.velocity.y -= delta * 7.5;
      const steps = Math.max(1, Math.ceil(shot.velocity.length() * delta / .15));
      const distance = shot.velocity.length() * delta / steps;
      this.ray.direction.copy(shot.velocity).normalize();
      for (let i = 0; i < steps; i++) {
        this.ray.origin.copy(shot.mesh.position);
        this.next.copy(this.ray.origin).addScaledVector(this.ray.direction, distance);
        if (blocked(this.world, this.next) || hit(this.ray, distance, shot.damage)) break;
        shot.mesh.position.copy(this.next);
        if (i === steps - 1 && shot.time > 0) {
          shot.mesh.quaternion.setFromUnitVectors(up, this.ray.direction);
          return true;
        }
      }
      shot.mesh.removeFromParent();
      return false;
    });
  }
}
