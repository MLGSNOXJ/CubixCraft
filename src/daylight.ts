import * as THREE from 'three';

export const DAY_SECONDS = 1200;

export function readDayTime(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ?
    THREE.MathUtils.euclideanModulo(value, DAY_SECONDS) : 0;
}

export function dayClock(seconds: number) {
  const hour = (6 + seconds / DAY_SECONDS * 24) % 24;
  const minutes = Math.floor(hour * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function isNight(seconds: number) { return seconds >= DAY_SECONDS / 2; }

const day = new THREE.Color('#a5d6e5');
const twilight = new THREE.Color('#b78268');
const night = new THREE.Color('#1a2945');

export class Daylight {
  private dome = new THREE.Group();
  private starsMaterial = new THREE.PointsMaterial({ color: '#c4d9e7', size: 2, sizeAttenuation: false,
    transparent: true, opacity: 0, fog: false, depthWrite: false });
  private sun = new THREE.Mesh(new THREE.BoxGeometry(5.4, 5.4, .45),
    new THREE.MeshBasicMaterial({ color: '#ffe6ad', fog: false }));
  private moon = new THREE.Mesh(new THREE.BoxGeometry(3.9, 3.9, .45),
    new THREE.MeshBasicMaterial({ color: '#c8e3f7', fog: false }));
  readonly color = new THREE.Color();
  light = 1;

  constructor(scene: THREE.Scene) {
    const points: number[] = [];
    let seed = 12035;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 165; i++) {
      const height = .04 + random() * .96;
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(1 - height * height);
      points.push(Math.cos(angle) * radius * 90, height * 90, Math.sin(angle) * radius * 90);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.dome.add(new THREE.Points(geometry, this.starsMaterial), this.sun, this.moon);
    scene.add(this.dome);
  }

  update(seconds: number, position: THREE.Vector3, visible: boolean) {
    const angle = seconds / DAY_SECONDS * Math.PI * 2;
    const height = Math.sin(angle);
    const sunlit = THREE.MathUtils.smoothstep(height, -.11, .33);
    const dusk = (1 - THREE.MathUtils.smoothstep(Math.abs(height), .01, .34)) * .66;
    this.light = .18 + sunlit * .82;
    this.color.copy(night).lerp(day, sunlit).lerp(twilight, dusk);
    this.dome.visible = visible;
    this.dome.position.copy(position);
    this.starsMaterial.opacity = .78 * (1 - THREE.MathUtils.smoothstep(height, -.35, -.07));
    this.sun.position.set(Math.cos(angle) * 86, height * 86, -7);
    this.moon.position.copy(this.sun.position).multiplyScalar(-1);
    this.sun.visible = height > -.02;
    this.moon.visible = height < .02;
    this.sun.lookAt(position);
    this.moon.lookAt(position);
  }
}
