import * as THREE from 'three';
import { COAL_ORE, IRON_ORE, FURNACE, DIAMOND_ORE, TORCH, WATER, LAVA, OBSIDIAN, GRAVEL, PORTAL, ASH, EMBER, SPORE, DUNE, BASALT, FORTRESS_BRICK, CITADEL_BRICK, FINAL_SOCKET, SEALED_SOCKET, FINAL_GATE, ISLAND_STONE, CHEST, GLASS, SMOOTH_STONE, STONE_BRICKS, SANDSTONE, POLISHED_BASALT, PARQUET, GRAVEL_TILES, isCrop, isFarmland } from './block-ids';
import type { Realm } from './depths';
import { activeGate, arrival, createArrivalGate, gateAt, gateKey, igniteGate, portalsBrokenBy, type Cell, type Gate } from './portals';
import { liquid, pouredBlocks } from './fluids';
import { armorPiece, armorProtection, armorSlots, remainingHealth } from './armor';
import { Farms, type SavedFarm } from './farms';
import { Chests } from './chests';
import { Furnaces, type Furnace } from './furnace';
import { World, solid, MIN_Y, MAX_Y, type Edit } from './world';
import {
  COAL, RAW_IRON, DIAMOND, DIAMOND_PICKAXE, BUCKET, WATER_BUCKET, LAVA_BUCKET, FLINT, FIRESTARTER, STONE_SWORD, IRON_SWORD, SEEKER_EYE, BOW, ARROW, COBBLESTONE, WORKBENCH, WOODEN_PICKAXE, STONE_PICKAXE, IRON_PICKAXE, STONE_HOE, SEEDS, axes, shovels, LOG, PLANKS, foodPoints, emptySlots, items, readSlots, store, type Slots, type Stack,
} from './items';
import { drawStack, InventoryPanel } from './inventory';
import { BlockCracks, BlockFragments, FirstPersonHand } from './effects';
import { Animals, type SavedAnimal } from './animals';
import { Nutrition, MAX_HUNGER, type SavedNutrition } from './nutrition';
import { Daylight, DAY_SECONDS, dayClock, isNight, readDayTime } from './daylight';
import { NightWalkers, WALKER_HEALTH, type SavedWalker } from './night-walkers';
import { Arrows } from './arrows';
import { FinalBattle, type SavedBattle } from './final-battle';
import { ISLAND_SPAWN } from './island';
import { citadelEntrance, fillSeal, sealHome } from './citadel';
import { Shadows, type SavedShadow } from './shadows';
import { Guardians, type SavedGuardian } from './guardians';
import { GroundItems, type SavedDrop } from './drops';
import { audio } from './audio';
import { bindingLabel, bindings, controlOptions, keyCode, slotActions } from './controls';
import { preferences } from './preferences';
import { navigateWorld, selectedWorld, worldKey } from './world-library';

const entry = selectedWorld()!;
const SAVE_KEY = worldKey(entry.id);
const creative = entry.mode === 'creative';
const WIDTH = .29;
const HEIGHT = 1.75;
const EYE = 1.59;
const MAX_HEALTH = 20;
// Base breaking time in seconds, indexed by block ID.
const breakTimes = [0, .6, .5, 3.6, .45, 1.2, .28, 0, .32, 0, .9, 1, 4.2];
const pickaxeTier: Record<number, number> = { [WOODEN_PICKAXE]: 1, [STONE_PICKAXE]: 2, [IRON_PICKAXE]: 3, [DIAMOND_PICKAXE]: 4 };
const woodBlocks = [LOG, PLANKS, WORKBENCH, CHEST, PARQUET];
const looseBlocks = [1, 2, 4, 8, DUNE, GRAVEL];
const rock: Record<number, { drop: number; tier: number; time: number }> = {
  3: { drop: COBBLESTONE, tier: 1, time: 3.6 },
  [COBBLESTONE]: { drop: COBBLESTONE, tier: 1, time: 4.2 },
  [COAL_ORE]: { drop: COAL, tier: 1, time: 4.2 },
  [IRON_ORE]: { drop: RAW_IRON, tier: 2, time: 4.8 },
  [DIAMOND_ORE]: { drop: DIAMOND, tier: 3, time: 5.2 },
  [OBSIDIAN]: { drop: OBSIDIAN, tier: 4, time: 34 },
  [ASH]: { drop: ASH, tier: 1, time: 2 },
  [EMBER]: { drop: EMBER, tier: 1, time: 1.8 },
  [SPORE]: { drop: SPORE, tier: 1, time: 1.8 },
  [DUNE]: { drop: DUNE, tier: 0, time: .55 },
  [ISLAND_STONE]: { drop: ISLAND_STONE, tier: 1, time: 3.8 },
  [CITADEL_BRICK]: { drop: CITADEL_BRICK, tier: 1, time: 3.8 },
  [FORTRESS_BRICK]: { drop: FORTRESS_BRICK, tier: 1, time: 4.2 },
  [BASALT]: { drop: BASALT, tier: 1, time: 4.1 },
  [SMOOTH_STONE]: { drop: SMOOTH_STONE, tier: 1, time: 3 },
  [STONE_BRICKS]: { drop: STONE_BRICKS, tier: 1, time: 3.5 },
  [SANDSTONE]: { drop: SANDSTONE, tier: 1, time: 2 },
  [POLISHED_BASALT]: { drop: POLISHED_BASALT, tier: 1, time: 4 },
  [GRAVEL_TILES]: { drop: GRAVEL_TILES, tier: 1, time: 2.8 },
  [FURNACE]: { drop: FURNACE, tier: 1, time: 4.2 },
};

interface RealmSave {
  edits: Edit[];
  drops?: SavedDrop[];
  furnaces?: [string, Furnace][];
  chests?: [string, Slots][];
  guardians?: SavedGuardian[];
  shadows?: SavedShadow[];
  walkers?: SavedWalker[];
  animals?: SavedAnimal[];
  farms?: SavedFarm[];
  battle?: SavedBattle;
}

interface Save extends RealmSave {
  realm?: Realm;
  depths?: RealmSave;
  island?: RealmSave;
  islandReturn?: Cell;
  links?: [string, Gate][];
  inventory: Slots;
  equipment?: Slots;
  personal: Slots;
  bench: Slots;
  hand: Slots;
  health: number;
  flying?: boolean;
  dayTime?: number;
  nutrition?: SavedNutrition;
  deathCause?: 'lava' | 'fall' | 'guardian' | 'shadow' | 'walker' | 'void' | 'dragon' | 'hunger';
  position: [number, number, number];
  rotation: [number, number];
  selected: number;
}

function readSave(): Save | undefined {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const save = JSON.parse(raw) as Save & { bar?: number[]; counts?: number[] };
    if (!Array.isArray(save.edits) || save.position?.length !== 3 ||
        !save.position.every(Number.isFinite) || save.rotation?.length !== 2 ||
        !save.rotation.every(Number.isFinite) || !Number.isInteger(save.selected) ||
        save.selected < 0 || save.selected >= 9) return;
    const inventory = readSlots(save.inventory, 36);
    if (inventory) {
      return { ...save, inventory, personal: readSlots(save.personal, 4) ?? emptySlots(4),
        bench: readSlots(save.bench, 9) ?? emptySlots(9),
        hand: readSlots(save.hand, 1) ?? emptySlots(1),
        health: Number.isFinite(save.health) ? THREE.MathUtils.clamp(save.health, 0, MAX_HEALTH) : MAX_HEALTH };
    }
    if (save.bar?.length !== 9 || !Array.isArray(save.counts)) return;
    const migrated = emptySlots(36);
    const assigned = new Set<number>();
    save.bar.forEach((id, index) => {
      const count = save.counts![id];
      if (!id || !items[id] || assigned.has(id) || !Number.isInteger(count) || count <= 0) return;
      migrated[index] = { id, count: Math.min(count, items[id].limit) };
      assigned.add(id);
    });
    save.counts.forEach((count, id) => {
      if (id > 0 && items[id] && !assigned.has(id) && Number.isInteger(count) && count > 0) {
        store({ id, count: Math.min(count, items[id].limit) }, migrated);
      }
    });
    return { position: save.position, rotation: save.rotation, selected: save.selected, edits: save.edits,
      inventory: migrated, personal: emptySlots(4), bench: emptySlots(9), hand: emptySlots(1), health: MAX_HEALTH };
  } catch {
    // The game can still run when browser storage is unavailable.
  }
}

const menu = document.querySelector<HTMLElement>('#menu')!;
const play = document.querySelector<HTMLButtonElement>('#play')!;
const description = document.querySelector<HTMLElement>('#menu-description')!;
const notice = document.querySelector<HTMLElement>('#notice')!;
const hud = document.querySelector<HTMLElement>('#hud')!;
const status = document.querySelector<HTMLElement>('#status')!;
const hotbar = document.querySelector<HTMLElement>('#bar')!;
const selectedName = document.querySelector<HTMLElement>('#selected')!;
const keys = new Set<string>();
const saved = readSave();
const sky = new THREE.Color('#a5d6e5');
const deepWater = new THREE.Color('#276078');
const ashSky = new THREE.Color('#392330');
const islandSky = new THREE.Color('#1e1a34');
const fog = new THREE.Fog(sky, 25, 43);
const camera = new THREE.PerspectiveCamera(71, 1, .06, 110);
camera.rotation.order = 'YXZ';

function loadRealm(realm: Realm, data?: RealmSave) {
  const scene = new THREE.Scene();
  scene.background = realm === 'depths' ? ashSky : realm === 'island' ? islandSky : sky;
  scene.fog = fog;
  const world = new World(scene, Array.isArray(data?.edits) ? data.edits : [], realm, entry.seed);
  const drops = new GroundItems(scene, world, data?.drops);
  return { scene, world, furnaces: new Furnaces(world, data?.furnaces), chests: new Chests(world, data?.chests), drops,
    guardians: new Guardians(scene, world, drops, data?.guardians),
    shadows: new Shadows(scene, world, drops, data?.shadows),
    walkers: new NightWalkers(scene, world, drops, data?.walkers),
    animals: new Animals(scene, world, drops, data?.animals),
    battle: new FinalBattle(scene, world, drops, data?.battle), arrows: new Arrows(scene, world) };
}

const realms = { overworld: loadRealm('overworld', saved), depths: loadRealm('depths', saved?.depths),
  island: loadRealm('island', saved?.island) };
let realm: Realm = saved?.realm === 'depths' || saved?.realm === 'island' ? saved.realm : 'overworld';
let islandReturn = saved?.islandReturn?.length === 3 && saved.islandReturn.every(Number.isSafeInteger) ?
  saved.islandReturn : undefined;
let { scene, world, furnaces, chests, drops, guardians, shadows, walkers, animals, battle, arrows } = realms[realm];
const surfaceWorld = realms.overworld.world;
const farms = new Farms(surfaceWorld, saved?.farms);
const daylight = new Daylight(realms.overworld.scene);
let dayTime = readDayTime(saved?.dayTime);
const gateLinks = new Map<string, Gate>();
if (Array.isArray(saved?.links)) {
  for (const entry of saved.links) {
    if (!Array.isArray(entry) || typeof entry[0] !== 'string') continue;
    const gate = entry[1];
    if ((gate?.axis === 'x' || gate?.axis === 'z') && gate.base?.length === 3 &&
        gate.base.every(Number.isSafeInteger)) gateLinks.set(entry[0], gate);
  }
}
const spawn = new THREE.Vector3(.5, surfaceWorld.column(0, 0).height + 1.01, .5);
let spawnDistance = Infinity;
const spawnRadius = entry.seed ? 52 : 6;
for (let dz = -spawnRadius; dz <= spawnRadius; dz++) {
  for (let dx = -spawnRadius; dx <= spawnRadius; dx++) {
    const { height } = surfaceWorld.column(dx, dz);
    const distance = dx * dx + dz * dz;
    if (height <= 8 || distance >= spawnDistance) continue;
    if (!solid(surfaceWorld.get(dx, height, dz))) continue;
    if (surfaceWorld.get(dx, height + 1, dz) || surfaceWorld.get(dx, height + 2, dz)) continue;
    spawn.set(dx + .5, height + 1.01, dz + .5);
    spawnDistance = distance;
  }
}
const player = saved ? new THREE.Vector3(...saved.position) : spawn.clone();
let yaw = saved?.rotation[0] ?? -.55;
let pitch = saved?.rotation[1] ?? -.12;
let speedY = 0;
let flying = creative && saved?.flying === true;
let grounded = false;
let fallPeak = player.y;
let health = creative ? MAX_HEALTH : saved?.health ?? MAX_HEALTH;
let deathCause: NonNullable<Save['deathCause']> = saved?.deathCause === 'lava' || saved?.deathCause === 'guardian' || saved?.deathCause === 'shadow' || saved?.deathCause === 'walker' || saved?.deathCause === 'void' || saved?.deathCause === 'dragon' || saved?.deathCause === 'hunger'
  ? saved.deathCause : 'fall';
const nutrition = new Nutrition(saved?.nutrition);
let lavaCooldown = 0;
let stepDistance = 0;
let selected = saved?.selected ?? 0;
const inventory = saved?.inventory ?? emptySlots(36);
const equipment = (readSlots(saved?.equipment, armorSlots.length) ?? emptySlots(armorSlots.length))
  .map((stack, index) => stack && armorPiece(stack.id)?.slot === index ? stack : null);
const armorMeter = document.querySelector<HTMLElement>('#armor-meter')!;
function renderArmor() {
  const protection = armorProtection(equipment);
  armorMeter.hidden = creative || !protection;
  armorMeter.textContent = `Броня ${protection}%`;
}
renderArmor();
const personal = saved?.personal ?? emptySlots(4);
const bench = saved?.bench ?? emptySlots(9);
const hand = saved?.hand ?? emptySlots(1);
const healthMeter = document.querySelector<HTMLElement>('#health')!;
const healthPips = document.querySelector<HTMLElement>('#health-pips')!;
const hearts = Array.from({ length: MAX_HEALTH / 2 }, () => {
  const heart = document.createElement('span');
  heart.className = 'heart';
  healthPips.append(heart);
  return heart;
});
const healthLabel = document.querySelector<HTMLElement>('#health-label')!;
healthMeter.hidden = creative;
const hungerMeter = document.querySelector<HTMLElement>('#hunger')!;
const hungerPips = document.querySelector<HTMLElement>('#hunger-pips')!;
const hungerLabel = document.querySelector<HTMLElement>('#hunger-label')!;
hungerMeter.hidden = creative;
const rations = Array.from({ length: MAX_HUNGER / 2 }, () => {
  const icon = document.createElement('span');
  icon.className = 'ration';
  hungerPips.append(icon);
  return icon;
});
function renderHunger() {
  hungerMeter.setAttribute('aria-valuenow', String(nutrition.fullness));
  rations.forEach((ration, index) => {
    ration.dataset.fill = String(Math.max(0, Math.min(2, nutrition.fullness - index * 2)));
  });
  hungerLabel.textContent = `${nutrition.fullness} / ${MAX_HUNGER}`;
}
renderHunger();
document.querySelector<HTMLElement>('#creative-controls')!.hidden = !creative;
function renderHealth() {
  healthMeter.setAttribute('aria-valuenow', String(health));
  hearts.forEach((heart, index) => {
    const fill = Math.max(0, Math.min(2, Math.ceil(health) - index * 2));
    heart.dataset.fill = String(fill);
  });
  healthLabel.textContent = `${health.toLocaleString('ru')} / ${MAX_HEALTH} ОЗ`;
}
renderHealth();
const gameplayHint = document.querySelector<HTMLElement>('#gameplay-hint')!;
let hintUntil = 0;
function showHint(message: string) {
  gameplayHint.textContent = message;
  hintUntil = performance.now() + 3200;
}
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
  inventory.slice(0, 9).forEach((stack, index) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.classList.toggle('active', index === selected);
    drawStack(slot, stack, 'Пусто');
    const number = document.createElement('small');
    number.textContent = bindingLabel(bindings[slotActions[index]]);
    slot.append(number);
    hotbar.append(slot);
  });
  const stack = inventory[selected];
  const arrowsLeft = stack?.id === BOW ?
    inventory.reduce((count, item) => count + (item?.id === ARROW ? item.count : 0), 0) : 0;
  selectedName.textContent = stack?.id === BOW ? `Лук · стрелы: ${creative ? '∞' : arrowsLeft}` :
    stack ? items[stack.id].name : 'Пустой слот';
}
renderBar();
window.addEventListener('cuberealms-controls', () => {
  keys.clear();
  renderBar();
});

function save() {
  if (!dirty) return;
  if (!selectedWorld()) {
    dirty = false;
    return;
  }
  const snapshotOf = (state: typeof realms.overworld): RealmSave => ({
    edits: state.world.serialize(), drops: state.drops.serialize(), furnaces: state.furnaces.serialize(), chests: state.chests.serialize(), guardians: state.guardians.serialize(),
    shadows: state.shadows.serialize(), walkers: state.walkers.serialize(), animals: state.animals.serialize(), battle: state.battle.serialize(),
  });
  const snapshot: Save = {
    ...snapshotOf(realms.overworld), farms: farms.serialize(), depths: snapshotOf(realms.depths), island: snapshotOf(realms.island), islandReturn, realm, links: [...gateLinks],
    inventory, equipment, personal, bench, hand, health, flying, dayTime, nutrition: nutrition.serialize(), deathCause, position: player.toArray(), rotation: [yaw, pitch], selected,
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

const direction = new THREE.Vector3();
function target(includeLiquids = false): { hit: Cell; clear: Cell } | undefined {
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
    const block = world.get(...cell);
    if (solid(block) || isCrop(block) || block === TORCH || (includeLiquids && liquid(block))) return { hit: cell, clear: previous };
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

function hurt(amount: number, cause: NonNullable<Save['deathCause']>) {
  if (creative) return;
  health = remainingHealth(health, amount, cause, armorProtection(equipment));
  deathCause = cause;
  audio.play(cause === 'lava' || cause === 'guardian' ? 'ember' : 'hurt');
  renderHealth();
  dirty = true;
  save();
}

function simulate(dt: number) {
  const forward = Number(keys.has(bindings.forward)) - Number(keys.has(bindings.back));
  const sideways = Number(keys.has(bindings.right)) - Number(keys.has(bindings.left));
  if (creative && player.y < -25) {
    flying = true;
    player.y = -24.9;
    dirty = true;
  }
  const pace = (flying ? 8.5 : 5.2) * dt / (Math.hypot(forward, sideways) || 1);
  if (forward || sideways) {
    const x = player.x;
    const z = player.z;
    move('x', (sideways * Math.cos(yaw) - forward * Math.sin(yaw)) * pace);
    move('z', (-sideways * Math.sin(yaw) - forward * Math.cos(yaw)) * pace);
    if (grounded && !flying) {
      stepDistance += Math.hypot(player.x - x, player.z - z);
      if (stepDistance >= 1.65) {
        stepDistance = 0;
        const underfoot = world.get(Math.floor(player.x), Math.floor(player.y - .06), Math.floor(player.z));
        audio.play('step', underfoot);
      }
    }
    dirty = true;
  }
  if (flying) {
    const vertical = Number(keys.has(bindings.jump)) - Number(keys.has(bindings.descend));
    const nextY = THREE.MathUtils.clamp(player.y + vertical * 7 * dt, -25, MAX_Y + 28);
    if (nextY !== player.y) {
      move('y', nextY - player.y);
      dirty = true;
    }
    grounded = false;
    speedY = 0;
    fallPeak = player.y;
    return;
  }
  const x = Math.floor(player.x);
  const z = Math.floor(player.z);
  const feet = world.get(x, Math.floor(player.y + .2), z);
  const chest = world.get(x, Math.floor(player.y + 1.15), z);
  const inWater = feet === WATER;
  if (!creative && (feet === LAVA || chest === LAVA)) {
    lavaCooldown -= dt;
    if (lavaCooldown <= 0) {
      lavaCooldown = .65;
      hurt(4, 'lava');
    }
    if (!health) return;
  } else {
    lavaCooldown = 0;
  }
  const swimming = liquid(feet);
  if (keys.has(bindings.jump) && (grounded || swimming)) speedY = swimming ? (inWater ? 3.9 : 2.8) : 8;
  speedY = Math.max(speedY - (swimming ? 8 : 24) * dt, swimming ? -2.6 : -22);
  const y = player.y;
  const moved = move('y', speedY * dt);
  grounded = !moved && speedY < 0;
  if (swimming) {
    fallPeak = player.y;
  } else if (grounded) {
    if (speedY < -6) audio.play('step', world.get(x, Math.floor(player.y - .06), z));
    const damage = Math.max(0, Math.ceil(fallPeak - player.y - 3.05));
    if (damage) hurt(damage, 'fall');
    fallPeak = player.y;
  } else {
    fallPeak = Math.max(fallPeak, player.y);
  }
  if (!moved) speedY = 0;
  if (realm === 'island' && player.y < -25) hurt(MAX_HEALTH, 'void');
  if (Math.abs(player.y - y) > 1e-5) dirty = true;
}

function start() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  const canvas = renderer.domElement;
  const cracks = new BlockCracks(scene);
  const fragments = new BlockFragments(scene);
  const firstPerson = new FirstPersonHand();
  renderer.autoClear = false;
  const view = document.querySelector<HTMLElement>('#view')!;
  view.append(canvas);
  let underwater = false;
  let portalCharge = 0;
  let portalLatch = true;
  const portalMeter = document.querySelector<HTMLProgressElement>('#portal-meter')!;
  const enemyLabel = document.querySelector<HTMLElement>('#enemy-label')!;
  const combatRay = new THREE.Ray();
  let attackCooldown = 0;
  let drawStarted = 0;
  let eatStarted = 0;
  let eatingId = 0;
  const EAT_MS = 850;
  const foodMeter = document.querySelector<HTMLProgressElement>('#food-meter')!;

  function tickEating(time: number) {
    if (!eatStarted) return;
    const stack = inventory[selected];
    if (!stack || stack.id !== eatingId) {
      cancelUsing();
      return;
    }
    const progress = (time - eatStarted) / EAT_MS;
    foodMeter.hidden = false;
    foodMeter.value = Math.min(1, progress);
    if (progress < 1) return;
    cancelUsing();
    if (!nutrition.eat(foodPoints[stack.id])) return;
    if (--stack.count === 0) inventory[selected] = null;
    audio.play('eat');
    firstPerson.hit();
    renderBar();
    renderHunger();
    dirty = true;
    save();
  }
  const bowMeter = document.querySelector<HTMLProgressElement>('#bow-meter')!;
  const battlePanel = document.querySelector<HTMLElement>('#battle-panel')!;
  const battleMeter = document.querySelector<HTMLProgressElement>('#battle-meter')!;
  const battleText = document.querySelector<HTMLElement>('#battle-text')!;

  function updateBattle() {
    battlePanel.hidden = !running || realm !== 'island';
    if (battlePanel.hidden) return;
    const state = battle.status;
    battleMeter.hidden = state.defeated;
    battleMeter.value = state.health;
    const text = state.defeated ? 'Стеклокрыл повержен · Путь домой открыт' :
      `Стеклокрыл · ${state.landed ? 'на земле' : 'в воздухе'} · Кристаллы: ${state.crystals}`;
    if (battleText.textContent !== text) battleText.textContent = text;
  }

  function cancelUsing() {
    drawStarted = 0;
    eatStarted = 0;
    bowMeter.hidden = foodMeter.hidden = true;
  }

  function attackRanged(ray: THREE.Ray, range: number, damage: number) {
    if (realm === 'island') {
      if (!battle.hit(ray, range, damage, true)) return false;
    } else if (realm === 'depths') {
      const enemy = guardians.aim(ray, range);
      if (!enemy) return false;
      guardians.hit(enemy, damage);
    } else {
      const enemy = aimSurfaceEnemy(ray, range);
      if (!enemy) return false;
      enemy.hit(damage);
    }
    dirty = true;
    save();
    return true;
  }

  const seeker = document.querySelector<HTMLElement>('#seeker')!;
  const seekerArrow = document.querySelector<HTMLElement>('#seeker-arrow')!;
  const seekerDistance = document.querySelector<HTMLElement>('#seeker-distance')!;
  let guidingUntil = 0;

  function aimSurfaceEnemy(ray: THREE.Ray, range: number) {
    const shadow = shadows.aim(ray, range);
    const walker = walkers.aim(ray, range);
    const animal = animals.aim(ray, range);
    const targets = [
      shadow && { position: shadow.position, label: 'Странник Тени', health: shadow.health, max: 20,
        hit: (damage: number) => shadows.hit(shadow, damage) },
      walker && { position: walker.position, label: 'Каменный бродяга', health: walker.health, max: WALKER_HEALTH,
        hit: (damage: number) => walkers.hit(walker, damage) },
      animal,
    ];
    return targets.filter(target => target !== undefined).sort((a, b) =>
      ray.origin.distanceToSquared(a.position) - ray.origin.distanceToSquared(b.position))[0];
  }

  function aimAtEnemy() {
    combatRay.origin.copy(camera.position);
    camera.getWorldDirection(combatRay.direction);
    if (realm === 'depths') {
      const enemy = guardians.aim(combatRay, 3.35);
      return enemy && { label: 'Угольный страж', health: enemy.health, max: 16,
        hit: (damage: number) => guardians.hit(enemy, damage) };
    }
    if (realm === 'overworld') return aimSurfaceEnemy(combatRay, 3.35);
  }

  function updateSeeker(time: number) {
    const active = running && guidingUntil > time && realm === 'overworld' && inventory[selected]?.id === SEEKER_EYE;
    seeker.hidden = !active;
    if (!active) return;
    const goal = citadelEntrance(player.x, player.z);
    const dx = goal.x + .5 - player.x;
    const dz = goal.z + .5 - player.z;
    const distance = Math.round(Math.hypot(dx, dz));
    seekerArrow.hidden = distance <= 2;
    seekerArrow.style.transform = `rotate(${Math.atan2(dx, -dz) + yaw}rad)`;
    const label = distance <= 2 ? 'Вход в цитадель рядом' : `Цитадель · ${distance} м`;
    if (seekerDistance.textContent !== label) seekerDistance.textContent = label;
  }

  function changeRealm(destination: Realm) {
    guardians.clearProjectiles();
    arrows.clear();
    battle.clearHazards();
    cancelUsing();
    realm = destination;
    guidingUntil = 0;
    ({ scene, world, furnaces, chests, drops, guardians, shadows, walkers, animals, battle, arrows } = realms[realm]);
    scene.add(outline);
    cracks.attach(scene);
    fragments.attach(scene);
    underwater = false;
    view.classList.remove('underwater');
    const deep = realm === 'depths';
    const background = deep ? ashSky : realm === 'island' ? islandSky : sky;
    scene.background = background;
    fog.color.copy(background);
    updateFogDistance();
  }
  changeRealm(realm);

  function enterGate(gate: Gate) {
    const destination = realm === 'overworld' ? 'depths' : 'overworld';
    const target = realms[destination].world;
    const key = `${realm}:${gateKey(gate)}`;
    const ratio = realm === 'overworld' ? 1 / 8 : 8;
    const linked = gateLinks.get(key);
    const counterpart = linked && activeGate(target, linked) ? linked :
      createArrivalGate(target, Math.floor(gate.base[0] * ratio), Math.floor(gate.base[2] * ratio), gate.axis);
    if (!counterpart) {
      showHint('На другой стороне нет места для портала.');
      return;
    }
    gateLinks.set(key, counterpart);
    gateLinks.set(`${destination}:${gateKey(counterpart)}`, gate);
    changeRealm(destination);
    const [x, y, z] = arrival(counterpart);
    const outsideSafe = !solid(world.get(x, y, z)) && !liquid(world.get(x, y, z)) &&
      !solid(world.get(x, y + 1, z)) && solid(world.get(x, y - 1, z));
    if (outsideSafe) player.set(x + .5, y + .02, z + .5);
    else {
      const [bx, by, bz] = counterpart.base;
      player.set(bx + (counterpart.axis === 'x' ? 1.5 : .5), by + 1.02,
        bz + (counterpart.axis === 'z' ? 1.5 : .5));
    }
    finishTravel(realm === 'depths' ? 'Пепельные глубины' : 'Обычный мир');
  }

  function finishTravel(message: string) {
    speedY = 0;
    stepDistance = 0;
    fallPeak = player.y;
    grounded = false;
    lavaCooldown = 0;
    keys.clear();
    endMining();
    showHint(message);
    audio.play('portal');
    dirty = true;
    save();
  }

  function finalTravel(cell: Cell) {
    if (realm === 'overworld') {
      islandReturn = sealHome(cell[0], cell[2]);
      changeRealm('island');
      const [x,y,z] = ISLAND_SPAWN;
      player.set(x + .5, y + .02, z + .5);
      yaw = 0;
      pitch = -.06;
      finishTravel('Сначала уничтожь кристаллы на башнях.');
    } else if (realm === 'island' && battle.status.defeated) {
      changeRealm('overworld');
      const [x,y,z] = islandReturn ?? spawn.clone().floor().toArray();
      if (!world.get(x,y,z) && !world.get(x,y+1,z) && solid(world.get(x,y-1,z))) {
        player.set(x + .5, y + .02, z + .5);
      } else {
        player.copy(spawn);
      }
      finishTravel('Стеклокрыл повержен. Ты вернулся домой.');
    }
  }

  function tickPortal(delta: number) {
    const cell: Cell = [Math.floor(player.x), Math.floor(player.y + .2), Math.floor(player.z)];
    const id = world.getBase(...cell);
    if (id !== PORTAL && id !== FINAL_GATE) {
      portalCharge = 0;
      portalLatch = false;
      portalMeter.hidden = true;
      return;
    }
    if (portalLatch) return;
    portalCharge += delta;
    portalMeter.hidden = false;
    portalMeter.value = portalCharge;
    if (portalCharge < portalMeter.max) return;
    portalLatch = true;
    portalMeter.hidden = true;
    if (id === FINAL_GATE) finalTravel(cell);
    else if (realm !== 'island') {
      const gate = gateAt(world, cell);
      if (gate) enterGate(gate);
    }
  }

  function updateWaterView() {
    const submerged = world.underwater(camera.position);
    if (submerged === underwater) return;
    underwater = submerged;
    if (running) audio.play('splash');
    const background = submerged ? deepWater : realm === 'island' ? islandSky : realm === 'depths' ? ashSky : sky;
    scene.background = background;
    fog.color.copy(background);
    fog.near = submerged ? .8 : realm === 'depths' ? 11 : 25;
    fog.far = submerged ? 15 : realm === 'island' ? 58 : realm === 'depths' ? 35 : 43;
    view.classList.toggle('underwater', submerged);
  }
  function updateFogDistance() {
    const far = preferences.chunks * 16 + 11;
    fog.far = underwater ? 15 : realm === 'depths' ? Math.min(far, 35) : realm === 'island' ? 58 : far;
    fog.near = underwater ? .8 : realm === 'depths' ? 11 : Math.round(fog.far * .58);
  }

  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65) * preferences.resolution / 100);
    camera.fov = preferences.fov;
    updateFogDistance();
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    firstPerson.resize(camera.aspect);
  }
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('cuberealms-settings', resize);
  document.querySelector('#pause-title')!.addEventListener('click', () => {
    save();
    if (!dirty) navigateWorld();
  });

  let running = false;
  let miningHeld = false;
  let mining: { key: string; seconds: number } | undefined;

  function resetMining() {
    mining = undefined;
    cracks.hide();
  }

  function endMining() {
    miningHeld = false;
    resetMining();
  }

  function tickMining(hit: Cell | undefined, delta: number) {
    if (!miningHeld || !hit || hit[1] <= MIN_Y) {
      resetMining();
      return;
    }
    const block = world.get(...hit);
    const tool = inventory[selected]?.id;
    const mineral = rock[block];
    const tier = pickaxeTier[tool ?? 0] ?? 0;
    const specialistTier = woodBlocks.includes(block) ? axes.indexOf(tool ?? 0) :
      looseBlocks.includes(block) || isFarmland(block) ? shovels.indexOf(tool ?? 0) : -1;
    const baseDuration = mineral ? mineral.time * [1, .236, .17, .12, .09][tier] :
      block === GLASS ? .34 : block === PARQUET ? 1 : block === CHEST ? .85 : block === GRAVEL ? .65 : block === TORCH || isCrop(block) ? .16 : isFarmland(block) ? .5 : breakTimes[block];
    const normalDuration = baseDuration * ([.55, .38, .25][specialistTier] ?? 1);
    const duration = creative && normalDuration ? .055 : normalDuration;
    if (!duration) {
      resetMining();
      return;
    }
    const key = `${hit.join(',')}/${block}/${selected}/${tool}`;
    if (mining?.key !== key) {
      mining = { key, seconds: 0 };
      audio.play('chip', block);
    }
    const before = mining.seconds;
    mining.seconds += delta;
    if (Math.floor(before / .28) !== Math.floor(mining.seconds / .28)) audio.play('chip', block);
    cracks.show(hit, mining.seconds / duration);
    if (mining.seconds < duration) return;

    const drop = creative || block === GLASS ? 0 : mineral ? (tier >= mineral.tier ? mineral.drop : 0) :
      block === GRAVEL && Math.random() < .28 ? FLINT : isCrop(block) ? 0 : isFarmland(block) ? 2 : block;
    const portalEdits = block === OBSIDIAN ? portalsBrokenBy(world, hit) : [];
    const edits: Edit[] = [[...hit, 0], ...portalEdits];
    const harvest = realm === 'overworld' && (isCrop(block) || isFarmland(block)) ? farms.remove(hit, block, edits) : [];
    world.setMany(edits);
    fragments.burst(hit, block);
    audio.play('break', block);
    const contents = block === FURNACE ? furnaces.remove(hit) : block === CHEST ? chests.remove(hit) : [];
    const stacks = drop ? [{ id: drop, count: 1 }, ...contents] : [...contents];
    if (!creative) {
      stacks.push(...harvest);
      if (block === 1 && Math.random() < .35) stacks.push({ id: SEEDS, count: 1 });
    }
    const above: Cell = [hit[0], hit[1] + 1, hit[2]];
    if (world.get(...above) === TORCH) {
      world.set(...above, 0);
      if (!creative) drops.spawn({ id: TORCH, count: 1 }, new THREE.Vector3(...above).addScalar(.5),
        new THREE.Vector3(0, .8, 0), .28);
    }
    for (const stack of stacks) {
      if (!stack) continue;
      drops.spawn(stack, new THREE.Vector3(...hit).addScalar(.5),
        new THREE.Vector3((Math.random() - .5) * 1.2, 1.65, (Math.random() - .5) * 1.2), .28);
    }
    if (!creative && mineral && !drop) {
      const required = ['', 'деревянная', 'каменная', 'железная', 'алмазная'][mineral.tier];
      showHint(`Для добычи нужна ${required} кирка или лучше.`);
    }
    renderBar();
    dirty = true;
    save();
    resetMining();
  }

  function showDeath() {
    running = false;
    keys.clear();
    endMining();
    const deathMessages: Record<NonNullable<Save['deathCause']>, string> = {
      lava: 'Лава оказалась слишком горячей.',
      guardian: 'Тебя одолел Угольный страж.',
      shadow: 'Тебя одолел Странник Тени.',
      walker: 'Тебя одолел Каменный бродяга.',
      dragon: 'Тебя одолел Стеклокрыл.',
      void: 'Ты упал за край острова.',
      fall: 'Ты погиб от падения.',
      hunger: 'Ты погиб от голода.',
    };
    description.textContent = `${deathMessages[deathCause]} Можно вернуться в мир.`;
    guardians.clearProjectiles();
    battle.clearHazards();
    cancelUsing();
    play.textContent = 'Возродиться';
    refreshView();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }

  function refreshView() {
    menu.hidden = running || panel.visible;
    hud.hidden = !running || panel.visible;
  }

  async function captureMouse() {
    if (!saveWarning) notice.textContent = '';
    try {
      await canvas.requestPointerLock();
    } catch {
      notice.textContent = 'Не удалось захватить мышь. Нажми кнопку ещё раз.';
    }
  }

  const panel = new InventoryPanel(inventory, personal, bench, hand, equipment, () => {
    renderBar();
    renderArmor();
    dirty = true;
    save();
  }, closeInventory, throwItem, creative, () => selected);

  function closeInventory() {
    panel.close();
    for (let index = 0; index < bench.length; index++) {
      const stack = bench[index];
      if (stack && store(stack, inventory)) {
        bench[index] = null;
        dirty = true;
      }
    }
    renderBar();
    save();
    refreshView();
    if (!running) void captureMouse();
  }

  function openInventory(size: 2 | 3, furnace?: Furnace, chest?: Slots) {
    endMining();
    cancelUsing();
    panel.open(size, furnace, chest);
    running = false;
    keys.clear();
    refreshView();
    document.exitPointerLock();
  }

  play.addEventListener('click', () => {
    if (!health) {
      if (realm !== 'overworld') changeRealm('overworld');
      const x = Math.floor(spawn.x);
      const z = Math.floor(spawn.z);
      let surface = MAX_Y;
      while (surface > MIN_Y && !solid(world.get(x, surface, z))) surface--;
      player.set(spawn.x, surface + 1.01, spawn.z);
      fallPeak = player.y;
      speedY = 0;
      grounded = false;
      lavaCooldown = 0;
      health = MAX_HEALTH;
      nutrition.reset();
      renderHunger();
      renderHealth();
      description.textContent = 'Исследуй мир, добывай блоки и строй.';
      play.textContent = 'Продолжить';
      dirty = true;
      save();
    }
    dirty = true;
    save();
    void captureMouse();
  });
  if (!health) showDeath();
  document.addEventListener('pointerlockchange', () => {
    running = document.pointerLockElement === canvas && !panel.visible;
    refreshView();
    if (!running) {
      keys.clear();
      cancelUsing();
      endMining();
      if (health) play.textContent = 'Продолжить';
      save();
    }
  });
  window.addEventListener('blur', () => {
    keys.clear();
    endMining();
    if (running) document.exitPointerLock();
    save();
  });
  document.addEventListener('mousemove', event => {
    if (!running) return;
    const speed = .0023 * preferences.sensitivity / 100;
    yaw -= event.movementX * speed;
    pitch = THREE.MathUtils.clamp(pitch - event.movementY * speed * (controlOptions.invertY ? -1 : 1), -1.54, 1.54);
    camera.rotation.set(pitch, yaw, 0);
    dirty = true;
  });

  function select(index: number) {
    if (index !== selected) audio.play('equip');
    selected = index;
    cancelUsing();
    resetMining();
    dirty = true;
    renderBar();
  }

  function throwItem(stack: { id: number; count: number }) {
    camera.getWorldDirection(direction);
    const position = player.clone();
    position.y += EYE;
    const velocity = direction.clone().multiplyScalar(5);
    velocity.y += 1.55;
    drops.spawn(stack, position, velocity, 1.45);
    dirty = true;
  }

  function dropSelected() {
    const stack = inventory[selected];
    if (!stack) return;
    throwItem({ id: stack.id, count: 1 });
    if (--stack.count === 0) inventory[selected] = null;
    renderBar();
    save();
  }

  let lastSpace = -Infinity;
  window.addEventListener('keydown', event => {
    const code = keyCode(event.code);
    if (panel.visible && code === bindings.inventory && event.target instanceof HTMLInputElement) return;
    if (panel.visible && (code === bindings.inventory || event.code === 'Escape')) {
      event.preventDefault();
      if (!event.repeat) closeInventory();
      return;
    }
    if (!running) return;
    if (code === bindings.drop) {
      event.preventDefault();
      if (!event.repeat) dropSelected();
      return;
    }
    if (code === bindings.inventory) {
      event.preventDefault();
      if (!event.repeat) openInventory(2);
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (code === bindings.attack || code === bindings.use) {
      event.preventDefault();
      if (!event.repeat) beginAction(code === bindings.attack ? 'attack' : 'use', event.shiftKey);
      return;
    }
    keys.add(code);
    if (code === bindings.jump) {
      event.preventDefault();
      if (creative && !event.repeat) {
        const now = performance.now();
        if (now - lastSpace < 350) {
          flying = !flying;
          grounded = false;
          speedY = 0;
          fallPeak = player.y;
          lastSpace = -Infinity;
          audio.play('fly');
          showHint(flying ? 'Полёт включён' : 'Полёт выключен');
          dirty = true;
          save();
        } else lastSpace = now;
      }
    }
    const slot = slotActions.findIndex(action => bindings[action] === code);
    if (slot >= 0) {
      event.preventDefault();
      select(slot);
    }
  });
  window.addEventListener('keyup', event => {
    const code = keyCode(event.code);
    keys.delete(code);
    releaseAction(code);
  });
  canvas.addEventListener('wheel', event => {
    if (!running || !controlOptions.wheel || !event.deltaY) return;
    event.preventDefault();
    select((selected + Math.sign(event.deltaY) + 9) % 9);
  }, { passive: false });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('auxclick', event => {
    const code = `Mouse${event.button}`;
    if (running && (code === bindings.attack || code === bindings.use)) event.preventDefault();
  });
  window.addEventListener('mouseup', event => releaseAction(`Mouse${event.button}`));
  function releaseAction(code: string) {
    if (code === bindings.attack) endMining();
    if (code !== bindings.use) return;
    if (eatStarted) cancelUsing();
    if (!drawStarted) return;
    const charge = Math.min(1, (performance.now() - drawStarted) / 720);
    cancelUsing();
    if (!running || inventory[selected]?.id !== BOW || charge < .12) return;
    const ammo = inventory.findIndex(stack => stack?.id === ARROW);
    if (!creative && ammo < 0) {
      showHint('Для лука нужны стрелы.');
      return;
    }
    if (!creative) {
      const stack = inventory[ammo]!;
      if (--stack.count === 0) inventory[ammo] = null;
    }
    camera.getWorldDirection(combatRay.direction);
    arrows.shoot(camera.position, combatRay.direction, charge);
    audio.play('bow');
    firstPerson.hit();
    renderBar();
    dirty = true;
    save();
  }
  function useBucket(stack: Stack, aimed: NonNullable<ReturnType<typeof target>>) {
    const source = world.getBase(...aimed.hit);
    if (stack.id === BUCKET) {
      if (!liquid(source)) {
        showHint('Ведром можно зачерпнуть только источник воды или лавы.');
        return;
      }
      const filled = { id: source === WATER ? WATER_BUCKET : LAVA_BUCKET, count: 1 };
      if (stack.count === 1) inventory[selected] = filled;
      else {
        if (!store(filled, inventory)) {
          showHint('В инвентаре нет места для полного ведра.');
          return;
        }
        stack.count--;
      }
      world.set(...aimed.hit, 0);
    } else {
      const [, y] = aimed.clear;
      if (y <= MIN_Y || y > MAX_Y || world.getBase(...aimed.clear) !== 0) return;
      if (stack.id === WATER_BUCKET && realm === 'depths') {
        if (!creative) inventory[selected] = { id: BUCKET, count: 1 };
        showHint('Вода испаряется в Пепельных глубинах.');
        firstPerson.hit();
        renderBar();
        dirty = true;
        save();
        return;
      }
      const edits = pouredBlocks(world, aimed.clear, stack.id === WATER_BUCKET ? WATER : LAVA);
      if (edits.some(([x, by, z, id]) => id === OBSIDIAN && overlaps(x, by, z))) {
        showHint('Отойди от места, где образуется обсидиан.');
        return;
      }
      world.setMany(edits);
      if (edits.some(([, , , id]) => id === OBSIDIAN)) showHint('Лава остыла и превратилась в обсидиан.');
      if (!creative) inventory[selected] = { id: BUCKET, count: 1 };
    }
    firstPerson.hit();
    audio.play('splash');
    renderBar();
    dirty = true;
    save();
  }

  function isBucket(id: number | undefined) {
    return id === BUCKET || id === WATER_BUCKET || id === LAVA_BUCKET;
  }

  canvas.addEventListener('mousedown', event => {
    if (!running) return;
    const code = `Mouse${event.button}`;
    if (code !== bindings.attack && code !== bindings.use) return;
    event.preventDefault();
    beginAction(code === bindings.attack ? 'attack' : 'use', event.shiftKey);
  });

  function beginAction(action: 'attack' | 'use', shifting: boolean) {
    if (action === 'attack') {
      if (eatStarted) cancelUsing();
      const held = inventory[selected]?.id;
      if (realm === 'island' && attackCooldown <= 0) {
        combatRay.origin.copy(camera.position);
        camera.getWorldDirection(combatRay.direction);
        if (battle.hit(combatRay, 3.55, held === IRON_SWORD ? 10 : held === STONE_SWORD ? 8 : 3, false)) {
          endMining();
          audio.play('swing');
          attackCooldown = .37;
          firstPerson.hit();
          dirty = true;
          save();
          return;
        }
      }
      const enemy = aimAtEnemy();
      if (enemy) {
        endMining();
        if (attackCooldown > 0) return;
        audio.play('swing');
        enemy.hit(held === IRON_SWORD ? 8 : held === STONE_SWORD ? 6 : 2);
        attackCooldown = .37;
        firstPerson.hit();
        dirty = true;
        save();
        return;
      }
      miningHeld = true;
      firstPerson.hit();
      return;
    }
    const stack = inventory[selected];
    const aimed = target(isBucket(stack?.id));
    const targetBlock = aimed ? world.get(...aimed.hit) : 0;
    if (!shifting && aimed && targetBlock === CHEST) {
      openInventory(2, undefined, chests.open(aimed.hit));
      return;
    }
    if (stack && foodPoints[stack.id]) {
      if (!creative && nutrition.fullness < MAX_HUNGER) {
        eatingId = stack.id;
        eatStarted = performance.now();
        endMining();
      } else if (!creative) showHint('Ты уже сыт.');
      return;
    }
    if (stack?.id === BOW) {
      if (!creative && !inventory.some(item => item?.id === ARROW)) showHint('Для лука нужны стрелы.');
      else drawStarted = performance.now();
      return;
    }
    if (stack?.id === SEEKER_EYE) {
      if (realm !== 'overworld') showHint('Око указывает путь к цитадели в Обычном мире.');
      else {
        const aimed = target();
        const socket = aimed ? world.getBase(...aimed.hit) : 0;
        if (aimed && socket === FINAL_SOCKET) {
          const result = fillSeal(world, aimed.hit);
          if (!result) return;
          if (result.blocked) {
            showHint('Освободи девять ячеек в центре печати.');
            return;
          }
          if (!creative && --stack.count === 0) inventory[selected] = null;
          audio.play('seal');
          showHint(result.count === 12 ? 'Печать открыта. Встань в центр.' : `Гнёзда печати: ${result.count} / 12`);
          firstPerson.hit();
          renderBar();
          dirty = true;
          save();
        } else if (socket === SEALED_SOCKET) showHint('В этом гнезде уже есть Око.');
        else guidingUntil = performance.now() + 8500;
      }
      return;
    }
    if (!aimed) return;
    if (!shifting) {
      if (targetBlock === WORKBENCH) {
        openInventory(3);
        return;
      }
      if (targetBlock === FURNACE) {
        openInventory(2, furnaces.open(aimed.hit));
        return;
      }
    }
    if (stack?.id === STONE_HOE || stack?.id === SEEDS) {
      const hoe = stack.id === STONE_HOE;
      if (realm !== 'overworld') {
        showHint('Пшеница растёт в Обычном мире.');
        return;
      }
      const changed = hoe ? farms.till(aimed.hit) : farms.plant(aimed.hit, aimed.clear);
      if (!changed) {
        showHint(hoe ? 'Вспаши землю или дёрн, над которыми ничего нет.' : 'Посади семена на верхнюю грань грядки.');
        return;
      }
      firstPerson.hit();
      audio.play('place', 2);
      if (!hoe && !creative && --stack.count === 0) inventory[selected] = null;
      renderBar();
      dirty = true;
      save();
      return;
    }
    if (stack?.id === FIRESTARTER) {
      if (igniteGate(world, aimed.hit)) {
        firstPerson.hit();
        showHint('Портал открыт. Встань внутрь, чтобы перейти.');
        audio.play('portal');
        dirty = true;
        save();
      } else {
        showHint('Для огнива нужна целая обсидиановая рамка 4×5 с пустым проёмом.');
      }
      return;
    }
    if (stack && isBucket(stack.id)) {
      useBucket(stack, aimed);
      return;
    }
    const y = aimed.clear[1];
    if (!stack || !items[stack.id].placeable || y > MAX_Y || y <= MIN_Y ||
        overlaps(...aimed.clear) || solid(world.get(...aimed.clear))) return;
    const [x, , z] = aimed.clear;
    const occupied = world.get(...aimed.clear);
    if (occupied === TORCH || occupied === PORTAL || occupied === FINAL_GATE) return;
    if (stack.id === TORCH && (occupied || !solid(world.get(x, y - 1, z)))) {
      showHint('Факел устанавливается на верхнюю грань твёрдого блока.');
      return;
    }
    world.set(...aimed.clear, stack.id);
    audio.play('place', stack.id);
    firstPerson.hit();
    if (!creative && --stack.count === 0) inventory[selected] = null;
    renderBar();
    dirty = true;
    save();
  }

  let previous = performance.now();
  renderer.setAnimationLoop(time => {
    const elapsed = (time - previous) / 1000;
    const delta = Math.min(elapsed, .05);
    previous = time;
    if (running) {
      const steps = Math.ceil(delta / .01);
      for (let i = 0; i < steps && health; i++) simulate(delta / steps);
      if (!health) showDeath();
      else {
        tickPortal(delta);
        attackCooldown = Math.max(0, attackCooldown - delta);
        if (guardians.tick(player, delta, time / 1000, () => {
          if (health) {
            hurt(3, 'guardian');
            showHint('Огненный снаряд Угольного стража!');
          }
        })) dirty = true;
        if (realm === 'overworld') {
          if (!document.hidden) {
            dayTime = (dayTime + Math.min(elapsed, .25)) % DAY_SECONDS;
            farms.tick(Math.min(elapsed, .25), player);
            dirty = true;
          }
          if (animals.tick(player, delta, time / 1000, !isNight(dayTime))) dirty = true;
          if (walkers.tick(player, delta, time / 1000, isNight(dayTime), () => {
            if (health) hurt(3, 'walker');
          })) dirty = true;
          camera.getWorldDirection(combatRay.direction);
          combatRay.origin.copy(player);
          combatRay.origin.y += EYE;
          if (shadows.tick(player, combatRay.origin, combatRay.direction, delta, () => {
            if (health) hurt(4, 'shadow');
          })) dirty = true;
        }
        if (battle.tick(player, delta, time / 1000, amount => {
          if (health) hurt(amount, 'dragon');
        })) dirty = true;
        arrows.tick(delta, attackRanged);
        if (!creative && health && !document.hidden) {
          const prior = nutrition.fullness;
          const moving = [bindings.forward, bindings.left, bindings.back, bindings.right].some(key => keys.has(key));
          const effect = nutrition.tick(Math.min(elapsed, .25), moving, health < MAX_HEALTH);
          if (prior !== nutrition.fullness) renderHunger();
          dirty = true;
          if (effect === 'heal') {
            health = Math.min(MAX_HEALTH, Math.round((health + 1) * 100) / 100);
            renderHealth();
          } else if (effect === 'starve') hurt(1, 'hunger');
          if (health) tickEating(time);
        }
        if (!health) showDeath();
      }
    }
    if (running && world.advanceFluids(player, Math.min(elapsed, .25), cell => !overlaps(...cell))) {
      dirty = true;
      save();
    }
    world.stream(player, preferences.chunks);
    camera.position.copy(player);
    camera.position.y += EYE;
    updateWaterView();
    if (realm === 'overworld') {
      daylight.update(dayTime, camera.position, !underwater);
      world.setDaylight(daylight.light);
      if (!underwater) {
        scene.background = daylight.color;
        fog.color.copy(daylight.color);
      }
    }
    camera.rotation.set(pitch, yaw, 0);
    updateSeeker(time);
    updateBattle();
    bowMeter.hidden = !drawStarted;
    if (drawStarted) bowMeter.value = Math.min(1, (time - drawStarted) / 720);
    const enemy = running ? aimAtEnemy() : undefined;
    const labelText = enemy ? `${enemy.label} · ${enemy.health} / ${enemy.max}` : '';
    if (enemyLabel.textContent !== labelText) enemyLabel.textContent = labelText;
    const aimed = running && !enemy ? target(isBucket(inventory[selected]?.id)) : undefined;
    if (running) tickMining(aimed?.hit, delta);
    outline.visible = Boolean(aimed);
    if (aimed) outline.position.set(...aimed.hit).addScalar(.5);
    const x = Math.floor(player.x);
    const z = Math.floor(player.z);
    const clock = realm === 'overworld' ? ` · ${dayClock(dayTime)}` : '';
    const label = `${creative ? (flying ? 'Креатив · Полёт · ' : 'Креатив · ') : ''}${realm === 'depths' ? 'Глубины · ' : ''}${world.column(x, z).biome} · ${x} / ${Math.floor(player.y)} / ${z}${clock}`;
    if (status.textContent !== label) status.textContent = label;
    if (gameplayHint.textContent && time > hintUntil) gameplayHint.textContent = '';
    const { changed, pickedUp } = drops.tick(player, inventory, delta, running, time / 1000);
    if (changed) dirty = true;
    if (pickedUp) {
      audio.play('pickup');
      renderBar();
      save();
    }
    if (!document.hidden && (running || panel.visible) && furnaces.tick(Math.min(elapsed, .25))) dirty = true;
    panel.updateFurnace();
    fragments.update(delta);
    renderer.clear();
    renderer.render(scene, camera);
    if (running) {
      const walking = grounded && [bindings.forward, bindings.left, bindings.back, bindings.right].some(key => keys.has(key));
      firstPerson.render(renderer, delta, inventory[selected]?.id ?? 0, walking, miningHeld,
        drawStarted ? Math.min(1, (time - drawStarted) / 720) : 0);
    }
  });
}

try {
  start();
} catch (error) {
  console.error(error);
  notice.textContent = 'Не удалось запустить 3D. Для игры нужен WebGL 2.';
  play.disabled = true;
}
