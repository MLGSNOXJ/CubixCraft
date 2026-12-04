import * as THREE from 'three';
import { TORCH } from './block-ids';
import { BOW, DIAMOND_PICKAXE, IRON_PICKAXE, IRON_SWORD, STONE_HOE, STONE_PICKAXE, STONE_SWORD, WOODEN_PICKAXE, axes, shovels, items } from './items';
import { heldBowModel, itemModel } from './item-models';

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
  private held?: THREE.Object3D;
  private readonly bow = heldBowModel();
  private id = 0;
  private swing = 0;
  private stride = 0;
  private walking = 0;
  private tension = 0;

  constructor() {
    const skin = new THREE.MeshLambertMaterial({ color: '#b98363' });
    const knuckles = new THREE.MeshLambertMaterial({ color: '#c99472' });
    const leather = new THREE.MeshLambertMaterial({ color: '#493b37' });
    const cloth = new THREE.MeshLambertMaterial({ color: '#4d6565' });
    const stitch = new THREE.MeshLambertMaterial({ color: '#a1ac79' });
    const add = (width: number, height: number, length: number, x: number, y: number, z: number,
      material: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), material);
      mesh.position.set(x, y, z);
      this.arm.add(mesh);
    };
    add(.188, .171, .55, 0, -.018, .335, cloth);
    add(.191, .176, .022, 0, -.014, .19, stitch);
    add(.204, .182, .095, 0, -.01, .13, leather);
    add(.167, .146, .20, 0, 0, .012, skin);
    add(.143, .024, .061, 0, .077, -.049, knuckles);
    add(.052, .076, .109, -.083, .016, .001, skin);
    this.grip.position.set(-.018, .038, -.027);
    this.arm.add(this.grip);
    const light = new THREE.DirectionalLight('#fff1dd', 1.65);
    light.position.set(-2, 4, 3);
    this.scene.add(this.arm, new THREE.AmbientLight('#a7d4ee', 1.68), light);
  }

  resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  hit() { this.swing = Number.EPSILON; }

  render(renderer: THREE.WebGLRenderer, delta: number, id: number, moving: boolean, striking: boolean, bowCharge = 0) {
    if (id !== this.id) {
      this.held?.removeFromParent();
      this.id = id;
      if (id) {
        this.held = id === BOW ? this.bow.group : itemModel(id);
        const block = items[id].placeable && id !== TORCH;
        const pickaxe = [WOODEN_PICKAXE, STONE_PICKAXE, IRON_PICKAXE, DIAMOND_PICKAXE, STONE_HOE, ...axes, ...shovels].includes(id);
        const sword = id === STONE_SWORD || id === IRON_SWORD;
        const handle = new THREE.Vector3();
        if (block) {
          this.held.scale.setScalar(.234);
          this.held.rotation.set(.24, -.43, -.15);
          handle.set(0, -.55, .26);
        } else if (sword) {
          this.held.scale.setScalar(.61);
          this.held.rotation.set(-.49, .29, .37);
          handle.set(.03, -.345, .052);
        } else if (pickaxe) {
          this.held.scale.setScalar(.52);
          this.held.rotation.set(-.65, -.35, -.30);
          handle.set(.03, -.25, .055);
        } else if (id === BOW) {
          this.held.scale.setScalar(.66);
          this.held.rotation.set(-.42, .16, -.26);
          handle.set(-.048, 0, .04);
        } else {
          this.held.scale.setScalar(.39);
          this.held.rotation.set(-.42, -.30, -.21);
          handle.set(0, -.20, .04);
        }
        this.held.position.copy(handle.applyEuler(this.held.rotation).multiplyScalar(-this.held.scale.x));
        this.grip.add(this.held);
      }
    }
    if (this.swing > 0) {
      this.swing += delta * 3.5;
      if (this.swing >= 1) this.swing = striking ? Number.EPSILON : 0;
    }
    this.walking = THREE.MathUtils.lerp(this.walking, Number(moving), Math.min(1, delta * 11));
    this.tension = THREE.MathUtils.lerp(this.tension, id === BOW ? bowCharge : 0, Math.min(1, delta * 14));
    if (id === BOW) this.bow.draw(this.tension);
    this.stride += delta * 11;
    const strike = Math.sin(Math.PI * this.swing);
    const bob = Math.sin(this.stride) * this.walking;
    const right = Math.min(.60, this.camera.aspect * .32);
    this.arm.position.set(right + .022 * bob - .27 * strike - .15 * this.tension,
      -.331 + .016 * Math.cos(this.stride * 2) * this.walking + .081 * strike + .07 * this.tension,
      -1.03 - .30 * strike + .18 * this.tension);
    this.arm.rotation.set(.31 + .48 * strike, .23 + .66 * strike - .30 * this.tension,
      -.12 + .49 * strike);
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}
