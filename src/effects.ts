import * as THREE from 'three';
import { TORCH } from './block-ids';
import { items } from './items';
import { itemModel } from './item-models';

const fractures = [
  [[-.02,.35],[.19,.43],[.34,.35],[.49,.53],[.64,.52],[.71,.68],[1.02,.76]],
  [[.34,.35],[.29,.19],[.38,.1],[.35,-.02]],
  [[.49,.53],[.39,.69],[.45,.81],[.4,1.02]],
  [[.64,.52],[.76,.36],[.74,.22],[.88,-.02]],
  [[.19,.43],[.13,.61],[-.02,.66]],
  [[.71,.68],[.62,.83],[.67,1.02]],
  [[.76,.36],[.88,.41],[1.02,.28]],
  [[.39,.69],[.24,.75],[.19,.88],[-.02,.94]],
];

export class BlockCracks {
  private surface = document.createElement('canvas');
  private texture = new THREE.CanvasTexture(this.surface);
  private mesh = new THREE.Mesh(new THREE.BoxGeometry(1.006, 1.006, 1.006),
    new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false }));
  private stage = -1;

  constructor(scene: THREE.Scene) {
    this.surface.width = this.surface.height = 64;
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  attach(scene: THREE.Scene) { scene.add(this.mesh); }

  hide() { this.mesh.visible = false; }

  show(hit: [number, number, number], progress: number) {
    this.mesh.visible = true;
    this.mesh.position.set(...hit).addScalar(.5);
    const stage = Math.min(7, Math.floor(progress * 8));
    if (this.stage === stage) return;
    this.stage = stage;
    const context = this.surface.getContext('2d')!;
    context.clearRect(0, 0, 64, 64);
    context.lineJoin = 'round';
    for (let index = 0; index <= stage; index++) {
      const path = fractures[index];
      context.beginPath();
      path.forEach(([x, y], i) => {
        if (i === 0) context.moveTo(x * 64, y * 64);
        else context.lineTo(x * 64, y * 64);
      });
      context.lineWidth = 3.9;
      context.strokeStyle = '#e5c79882';
      context.stroke();
      context.lineWidth = 2.3;
      context.strokeStyle = '#231e2be8';
      context.stroke();
    }
    this.texture.needsUpdate = true;
  }
}

type Fragment = { mesh: THREE.Mesh; velocity: THREE.Vector3; remaining: number };

export class BlockFragments {
  private fragments: Fragment[] = [];

  constructor(private scene: THREE.Scene) {}

  attach(scene: THREE.Scene) {
    for (const fragment of this.fragments) fragment.mesh.removeFromParent();
    this.fragments = [];
    this.scene = scene;
  }

  burst(hit: [number, number, number], id: number) {
    for (let i = 0; i < 10; i++) {
      const mesh = itemModel(id);
      const scatter = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5);
      mesh.position.set(...hit).addScalar(.5).addScaledVector(scatter, .7);
      mesh.scale.setScalar(.045 + Math.random() * .05);
      mesh.rotation.set(scatter.x * 5, scatter.y * 5, scatter.z * 5);
      this.scene.add(mesh);
      const velocity = scatter.multiplyScalar(3.2);
      velocity.y += 1.65;
      this.fragments.push({ mesh, velocity, remaining: .28 + Math.random() * .22 });
    }
  }

  update(delta: number) {
    this.fragments = this.fragments.filter(fragment => {
      fragment.remaining -= delta;
      if (fragment.remaining <= 0) {
        fragment.mesh.removeFromParent();
        return false;
      }
      fragment.velocity.y -= delta * 9;
      fragment.mesh.position.addScaledVector(fragment.velocity, delta);
      fragment.mesh.rotateY(delta * 4);
      if (fragment.remaining < .1) fragment.mesh.scale.multiplyScalar(Math.max(0, 1 - delta * 9));
      return true;
    });
  }
}

export class FirstPersonHand {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(59, 1, .04, 10);
  private arm = new THREE.Group();
  private grip = new THREE.Group();
  private held?: THREE.Mesh;
  private id = 0;
  private swing = 0;
  private stride = 0;
  private walking = 0;

  constructor() {
    const geometry = new THREE.BoxGeometry(.185, .67, .185);
    const skin = new THREE.MeshLambertMaterial({ color: '#bd8569' });
    const cuff = new THREE.MeshLambertMaterial({ color: '#547677' });
    const forearm = new THREE.Mesh(geometry, skin);
    forearm.position.y = -.285;
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(.204, .36, .204), cuff);
    sleeve.position.y = -.52;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(.208, .055, .208),
      new THREE.MeshLambertMaterial({ color: '#314f58' }));
    seam.position.y = -.34;
    this.grip.position.set(-.018, .075, -.075);
    this.arm.add(forearm, sleeve, seam, this.grip);
    const light = new THREE.DirectionalLight('#fff1dd', 1.65);
    light.position.set(-2, 4, 3);
    this.scene.add(this.arm, new THREE.AmbientLight('#a7d4ee', 1.68), light);
  }

  resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  hit() { this.swing = Number.EPSILON; }

  render(renderer: THREE.WebGLRenderer, delta: number, id: number, moving: boolean, striking: boolean) {
    if (id !== this.id) {
      this.held?.removeFromParent();
      this.id = id;
      if (id) {
        this.held = itemModel(id);
        const block = items[id].placeable && id !== TORCH;
        this.held.scale.setScalar(block ? .245 : .46);
        this.held.position.y = block ? .03 : .085;
        this.held.rotation.set(block ? .3 : -.08, block ? -.45 : -.2, block ? -.12 : -.48);
        this.grip.add(this.held);
      }
    }
    if (this.swing > 0) {
      this.swing += delta * 3.5;
      if (this.swing >= 1) this.swing = striking ? Number.EPSILON : 0;
    }
    this.walking = THREE.MathUtils.lerp(this.walking, Number(moving), Math.min(1, delta * 11));
    this.stride += delta * 11;
    const strike = Math.sin(Math.PI * this.swing);
    const bob = Math.sin(this.stride) * this.walking;
    const right = Math.min(.60, this.camera.aspect * .38);
    this.arm.position.set(right + .014 * bob - .22 * strike, -.30 + .015 * bob - .09 * strike, -1.02 - .25 * strike);
    this.arm.rotation.set(.63 + strike * .85, -.30 - strike * .58, .34 + strike * .34);
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}
