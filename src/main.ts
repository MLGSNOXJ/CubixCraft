import * as THREE from 'three';
import { blocks, World, solid, MIN_Y, MAX_Y, type Edit } from './world';
import './style.css';

const SAVE_KEY = 'cuberealms-world-v1';
const DEFAULT_BAR = [1, 2, 3, 4, 5, 6, 8, 0, 0];
const WIDTH = .29;
const HEIGHT = 1.75;
const EYE = 1.59;

interface Save {
  edits: Edit[];
  bar: number[];
  counts: number[];
  position: [number, number, number];
  rotation: [number, number];
  selected: number;
}

function readSave(): Save | undefined {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const save = JSON.parse(raw) as Save;
    if (Array.isArray(save.edits) && save.bar?.length === 9 && save.counts?.length === blocks.length &&
        save.position?.length === 3 && save.rotation?.length === 2 && save.selected >= 0 && save.selected < 9) return save;
  } catch {
    // The game can still run when browser storage is unavailable.
  }
}

const menu = document.querySelector<HTMLElement>('#menu')!;
const play = document.querySelector<HTMLButtonElement>('#play')!;
const notice = document.querySelector<HTMLElement>('#notice')!;
const hud = document.querySelector<HTMLElement>('#hud')!;
const status = document.querySelector<HTMLElement>('#status')!;
const hotbar = document.querySelector<HTMLElement>('#bar')!;
const selectedName = document.querySelector<HTMLElement>('#selected')!;
const keys = new Set<string>();
const saved = readSave();
const scene = new THREE.Scene();
scene.background = new THREE.Color('#a5d6e5');
scene.fog = new THREE.Fog('#a5d6e5', 25, 43);
const camera = new THREE.PerspectiveCamera(71, 1, .06, 110);
camera.rotation.order = 'YXZ';
const world = new World(scene, saved?.edits ?? []);
const spawn = new THREE.Vector3(.5, world.column(0, 0).height + 1.01, .5);
let spawnDistance = Infinity;
for (let dz = -6; dz <= 6; dz++) {
  for (let dx = -6; dx <= 6; dx++) {
    const { height } = world.column(dx, dz);
    const distance = dx * dx + dz * dz;
    if (height <= 8 || distance >= spawnDistance) continue;
    if (world.get(dx, height + 1, dz) || world.get(dx, height + 2, dz)) continue;
    spawn.set(dx + .5, height + 1.01, dz + .5);
    spawnDistance = distance;
  }
}
const player = saved ? new THREE.Vector3(...saved.position) : spawn.clone();
let yaw = saved?.rotation[0] ?? -.55;
let pitch = saved?.rotation[1] ?? -.12;
let speedY = 0;
let grounded = false;
let selected = saved?.selected ?? 0;
const bar = saved?.bar ?? [...DEFAULT_BAR];
const counts = saved?.counts ?? [0, 16, 16, 12, 8, 8, 8, 0, 8, 0];
let dirty = false;
let saveWarning = false;

const outline = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.007, 1.007, 1.007)),
  new THREE.LineBasicMaterial({ color: '#1e2732' }),
);
outline.visible = false;
scene.add(outline);

function renderBar() {
  hotbar.replaceChildren();
  bar.forEach((id, index) => {
    const count = counts[id];
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.classList.toggle('active', index === selected);
    slot.title = count ? blocks[id].name : 'Пусто';
    const number = document.createElement('small');
    number.textContent = String(index + 1);
    slot.append(number);
    if (count) {
      const icon = document.createElement('i');
      icon.style.backgroundColor = blocks[id].color;
      const quantity = document.createElement('b');
      quantity.textContent = String(count);
      slot.append(icon, quantity);
    }
    hotbar.append(slot);
  });
  const id = bar[selected];
  selectedName.textContent = counts[id] ? blocks[id].name : 'Пустой слот';
}
renderBar();

function save() {
  if (!dirty) return;
  const snapshot: Save = {
    edits: world.serialize(), bar, counts, position: player.toArray(), rotation: [yaw, pitch], selected,
  };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
    dirty = false;
  } catch {
    saveWarning = true;
    notice.textContent = 'Браузер не смог сохранить мир.';
  }
}
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) save();
});
window.setInterval(save, 2500);

type Cell = [number, number, number];
const direction = new THREE.Vector3();
function target(): { hit: Cell; clear: Cell } | undefined {
  camera.getWorldDirection(direction);
  const position = camera.position.toArray();
  const vector = direction.toArray();
  const cell = position.map(Math.floor) as Cell;
  const step = vector.map(Math.sign);
  const stepSize = vector.map(value => value === 0 ? Infinity : Math.abs(1 / value));
  const next = vector.map((value, axis) => value === 0 ? Infinity :
    (cell[axis] + (value > 0 ? 1 : 0) - position[axis]) / value);
  let traveled = 0;
  let previous: Cell = [...cell];
  while (traveled <= 6) {
    if (solid(world.get(...cell))) return { hit: cell, clear: previous };
    const axis = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : (next[1] < next[2] ? 1 : 2);
    traveled = next[axis];
    next[axis] += stepSize[axis];
    previous = [...cell];
    cell[axis] += step[axis];
  }
}

function overlaps(x: number, y: number, z: number) {
  return player.x + WIDTH > x && player.x - WIDTH < x + 1 &&
    player.y + HEIGHT > y && player.y < y + 1 &&
    player.z + WIDTH > z && player.z - WIDTH < z + 1;
}

function collides() {
  const limits = [
    [Math.floor(player.x - WIDTH), Math.floor(player.x + WIDTH - 1e-6)],
    [Math.floor(player.y), Math.floor(player.y + HEIGHT - 1e-6)],
    [Math.floor(player.z - WIDTH), Math.floor(player.z + WIDTH - 1e-6)],
  ];
  for (let x = limits[0][0]; x <= limits[0][1]; x++)
    for (let y = limits[1][0]; y <= limits[1][1]; y++)
      for (let z = limits[2][0]; z <= limits[2][1]; z++)
        if (solid(world.get(x, y, z))) return true;
  return false;
}

function move(axis: 'x' | 'y' | 'z', distance: number) {
  const before = player[axis];
  player[axis] += distance;
  if (!collides()) return true;
  let allowed = 0;
  let blocked = 1;
  for (let i = 0; i < 10; i++) {
    const fraction = (allowed + blocked) / 2;
    player[axis] = before + distance * fraction;
    if (collides()) blocked = fraction;
    else allowed = fraction;
  }
  player[axis] = before + distance * allowed;
  return false;
}

function simulate(dt: number) {
  const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
  const sideways = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  const pace = 5.2 * dt / (Math.hypot(forward, sideways) || 1);
  if (forward || sideways) {
    move('x', (sideways * Math.cos(yaw) - forward * Math.sin(yaw)) * pace);
    move('z', (-sideways * Math.sin(yaw) - forward * Math.cos(yaw)) * pace);
    dirty = true;
  }
  const inWater = world.get(Math.floor(player.x), Math.floor(player.y + .2), Math.floor(player.z)) === 7;
  if (keys.has('Space') && (grounded || inWater)) speedY = inWater ? 3.9 : 8;
  speedY = Math.max(speedY - (inWater ? 8 : 24) * dt, inWater ? -2.6 : -22);
  const y = player.y;
  const moved = move('y', speedY * dt);
  grounded = !moved && speedY < 0;
  if (!moved) speedY = 0;
  if (Math.abs(player.y - y) > 1e-5) dirty = true;
}

function start() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  const canvas = renderer.domElement;
  document.querySelector('#view')!.append(canvas);
  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  let running = false;
  play.addEventListener('click', async () => {
    if (!saveWarning) notice.textContent = '';
    try {
      await canvas.requestPointerLock();
    } catch {
      notice.textContent = 'Не удалось захватить мышь. Нажми кнопку ещё раз.';
    }
  });
  document.addEventListener('pointerlockchange', () => {
    running = document.pointerLockElement === canvas;
    menu.hidden = running;
    hud.hidden = !running;
    if (!running) {
      keys.clear();
      play.textContent = 'Продолжить';
      save();
    }
  });
  window.addEventListener('blur', () => {
    keys.clear();
    if (running) document.exitPointerLock();
    save();
  });
  document.addEventListener('mousemove', event => {
    if (!running) return;
    yaw -= event.movementX * .0023;
    pitch = THREE.MathUtils.clamp(pitch - event.movementY * .0023, -1.54, 1.54);
    camera.rotation.set(pitch, yaw, 0);
    dirty = true;
  });

  function select(index: number) {
    selected = index;
    dirty = true;
    renderBar();
  }

  window.addEventListener('keydown', event => {
    if (!running) return;
    keys.add(event.code);
    if (event.code === 'Space') event.preventDefault();
    if (/^Digit[1-9]$/.test(event.code)) select(Number(event.code.slice(-1)) - 1);
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  canvas.addEventListener('wheel', event => {
    if (!running || !event.deltaY) return;
    event.preventDefault();
    select((selected + Math.sign(event.deltaY) + 9) % 9);
  }, { passive: false });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  document.addEventListener('mousedown', event => {
    if (!running) return;
    const aimed = target();
    if (!aimed) return;
    if (event.button === 0) {
      const id = world.get(...aimed.hit);
      if (aimed.hit[1] <= MIN_Y || counts[id] >= 64) return;
      if (!bar.includes(id)) {
        const free = bar.findIndex(item => counts[item] === 0);
        if (free < 0) return;
        bar[free] = id;
      }
      world.set(...aimed.hit, 0);
      counts[id]++;
    } else if (event.button === 2) {
      const id = bar[selected];
      const y = aimed.clear[1];
      if (!counts[id] || y > MAX_Y || y <= MIN_Y || overlaps(...aimed.clear) ||
          solid(world.get(...aimed.clear))) return;
      world.set(...aimed.clear, id);
      counts[id]--;
    } else return;
    renderBar();
    dirty = true;
    save();
  });

  let previous = performance.now();
  renderer.setAnimationLoop(time => {
    const delta = Math.min((time - previous) / 1000, .05);
    previous = time;
    if (running) {
      const steps = Math.ceil(delta / .01);
      for (let i = 0; i < steps; i++) simulate(delta / steps);
    }
    world.stream(player.x, player.z);
    camera.position.copy(player);
    camera.position.y += EYE;
    camera.rotation.set(pitch, yaw, 0);
    const aimed = running ? target() : undefined;
    outline.visible = Boolean(aimed);
    if (aimed) outline.position.set(...aimed.hit).addScalar(.5);
    const x = Math.floor(player.x);
    const z = Math.floor(player.z);
    const label = `${world.column(x, z).biome} · ${x} / ${Math.floor(player.y)} / ${z}`;
    if (status.textContent !== label) status.textContent = label;
    renderer.render(scene, camera);
  });
}

try {
  start();
} catch (error) {
  console.error(error);
  notice.textContent = 'Не удалось запустить 3D. Для игры нужен WebGL 2.';
  play.disabled = true;
}
