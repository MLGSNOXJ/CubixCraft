import * as THREE from 'three';
import { World } from './world';
import { preferences } from './preferences';

export function startPanorama(view: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  view.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#a5d6e5');
  scene.fog = new THREE.Fog('#a5d6e5', 37, 64);
  const world = new World(scene, []);
  const camera = new THREE.PerspectiveCamera(60, 1, .1, 120);
  const focus = new THREE.Vector3(19, 13, 14);
  const resize = () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * preferences.resolution / 100);
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('cuberealms-settings', resize);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (let i = 0; i < 9; i++) world.stream(focus, 3);
  let last = 0;
  renderer.setAnimationLoop(time => {
    if (document.hidden || time - last < 33) return;
    last = time;
    const angle = reduced.matches ? 1.1 : 1.1 + time * .00012;
    camera.position.set(focus.x + Math.cos(angle) * 20, 25 + Math.sin(angle * .8) * 2.8,
      focus.z + Math.sin(angle) * 20);
    camera.lookAt(focus);
    world.stream(focus, 3);
    renderer.render(scene, camera);
  });
}
