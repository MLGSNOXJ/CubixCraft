import * as THREE from 'three';
import { blockAtlas } from './textures';

const LIGHTS = 12;
const RADIUS = 8.5;

export class TorchLight {
  private positions = new Map<string, THREE.Vector4>();
  private lights = Array.from({ length: LIGHTS }, () => new THREE.Vector4());
  private lastCell = '';
  readonly material = new THREE.MeshBasicMaterial({ vertexColors: true, map: blockAtlas });

  readonly waterMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true, map: blockAtlas, transparent: true,
    opacity: .53, depthWrite: false, side: THREE.DoubleSide,
  });

  private portalTime = { value: 0 };
  readonly portalMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true, map: blockAtlas, transparent: true,
    opacity: .8, depthWrite: false, side: THREE.DoubleSide,
  });

  constructor() {
    this.material.onBeforeCompile = this.waterMaterial.onBeforeCompile = shader => {
      shader.uniforms.torchLights = { value: this.lights };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `
        #include <common>
        attribute float caveLight;
        uniform vec4 torchLights[${LIGHTS}];
      `).replace('#include <color_vertex>', `
        #include <color_vertex>
        vec3 worldVoxel = (modelMatrix * vec4(position, 1.0)).xyz;
        vec3 brightness = vec3(caveLight);
        for (int i = 0; i < ${LIGHTS}; i++) {
          vec4 lamp = torchLights[i];
          if (lamp.w > 0.0 && caveLight < 1.0) {
            float strength = max(0.0, 1.0 - distance(worldVoxel, lamp.xyz) / ${RADIUS});
            brightness = max(brightness, caveLight + min(1.0 - caveLight, strength * 1.45) * vec3(1.0, 0.86, 0.64));
          }
        }
        vColor.rgb *= brightness;
      `);
    };
    this.portalMaterial.onBeforeCompile = (shader, renderer) => {
      this.material.onBeforeCompile(shader, renderer);
      shader.uniforms.portalTime = this.portalTime;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
        '#include <common>\nuniform float portalTime;').replace('#include <color_fragment>', `
          #include <color_fragment>
          diffuseColor.a *= 0.81 + 0.16 * sin(vMapUv.y * 155.0 + vMapUv.x * 91.0 + portalTime * 2.4);
        `);
    };

  }

  updateBlock(x: number, y: number, z: number, torch: boolean) {
    const key = `${x},${y},${z}`;
    if (torch) {
      if (this.positions.has(key)) return;
      this.positions.set(key, new THREE.Vector4(x + .5, y + .69, z + .5, 1));
    }
    else if (!this.positions.delete(key)) return;
    this.lastCell = '';
  }

  updatePlayer({ x, y, z }: THREE.Vector3) {
    this.portalTime.value = performance.now() / 1000;
    const cell = `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
    if (cell === this.lastCell) return;
    this.lastCell = cell;
    const nearby: { lamp: THREE.Vector4; distance: number }[] = [];
    for (const lamp of this.positions.values()) {
      const distance = (x - lamp.x) ** 2 + (y - lamp.y) ** 2 + (z - lamp.z) ** 2;
      if (distance < 26 ** 2) nearby.push({ lamp, distance });
    }
    nearby.sort((a, b) => a.distance - b.distance);
    this.lights.forEach((value, i) => {
      if (nearby[i]) value.copy(nearby[i].lamp);
      else value.w = 0;
    });
  }
}
