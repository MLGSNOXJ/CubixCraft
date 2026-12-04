import { actionNames, assignBinding, bindingLabel, bindings, controlOptions, keyCode,
  resetControls, saveControls, updateControlHints, type Action } from './controls';
import { audio } from './audio';
import { defaults, preferences, ranges, savePreferences, type Preference } from './preferences';
import { navigateWorld, newWorld, readLibrary, saveLibrary, selectedWorld, worldKey, type WorldEntry } from './world-library';
import './style.css';
import './menu.css';

function get<T extends HTMLElement = HTMLElement>(id: string) {
  return document.querySelector<T>(`#${id}`)!;
}

const settings = get<HTMLDialogElement>('settings-panel');
const settingsList = get('settings-list');
const settingsNotice = get('settings-notice');
const settingGroups: { name: string; fields: [Preference, string, string][] }[] = [
  { name: 'Графика', fields: [
    ['chunks', 'Радиус прорисовки (чанки)', ''],
    ['resolution', 'Масштаб рендера', '%'],
    ['fov', 'Угол обзора', '°'],
  ] },
  { name: 'Управление', fields: [['sensitivity', 'Чувствительность мыши', '%']] },
  { name: 'Звук', fields: [
    ['volume', 'Общая громкость', '%'],
    ['music', 'Музыка', '%'],
    ['effects', 'Звуки игры', '%'],
    ['interfaceVolume', 'Звуки меню', '%'],
  ] },
];

function persistSettings() {
  try {
    savePreferences();
    settingsNotice.textContent = '';
  } catch {
    settingsNotice.textContent = 'Браузер не смог сохранить настройки.';
  }
  audio.refreshMusic();
  window.dispatchEvent(new Event('cuberealms-settings'));
}

function drawSettings() {
  settingsList.replaceChildren();
  for (const { name, fields } of settingGroups) {
    const fieldset = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = name;
    fieldset.append(legend);
    for (const [key, name, suffix] of fields) {
      const row = document.createElement('label');
      const nameLabel = document.createElement('span');
      const input = document.createElement('input');
      const value = document.createElement('output');
      const [min, max, step] = ranges[key];
      input.type = 'range';
      input.name = key;
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(preferences[key]);
      value.textContent = input.value + suffix;
      nameLabel.textContent = name;
      input.addEventListener('input', () => {
        preferences[key] = Number(input.value);
        value.textContent = input.value + suffix;
        persistSettings();
      });
      input.addEventListener('change', () => audio.play(key === 'effects' ? 'step' : 'menu'));
      row.append(nameLabel, value, input);
      fieldset.append(row);
    }
    if (name === 'Управление') {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = 'open-controls';
      button.className = 'secondary';
      button.textContent = 'Клавиши и кнопки';
      button.addEventListener('click', openControls);
      fieldset.append(button);
    }
    settingsList.append(fieldset);
  }
}

const controlsPanel = get<HTMLDialogElement>('controls-panel');
const controlsList = get('control-bindings');
const controlsNotice = get('controls-notice');
const invert = get<HTMLInputElement>('invert-mouse');
const wheel = get<HTMLInputElement>('wheel-hotbar');
let recording: Action | undefined;

function drawControls() {
  invert.checked = controlOptions.invertY;
  wheel.checked = controlOptions.wheel;
  controlsList.replaceChildren();
  for (const action of Object.keys(bindings) as Action[]) {
    const label = document.createElement('span');
    label.textContent = actionNames[action];
    const button = document.createElement('button');
    button.className = 'secondary';
    button.type = 'button';
    button.dataset.binding = action;
    button.textContent = recording === action ? 'Ожидание ввода…' : bindingLabel(bindings[action]);
    button.setAttribute('aria-label', `${actionNames[action]}: ${button.textContent}`);
    button.addEventListener('click', () => {
      recording = action;
      controlsNotice.textContent = 'Нажми клавишу. Для добычи и использования можно выбрать кнопку мыши. Esc отменяет.';
      drawControls();
      controlsList.querySelector<HTMLButtonElement>(`[data-binding="${action}"]`)?.focus();
    });
    controlsList.append(label, button);
  }
}

function persistControls() {
  try {
    saveControls();
    controlsNotice.textContent = '';
  } catch {
    controlsNotice.textContent = 'Браузер не смог сохранить управление.';
  }
  updateControlHints();
  window.dispatchEvent(new Event('cuberealms-controls'));
  drawControls();
}

function finishBinding(code: string) {
  if (!recording) return;
  if (!assignBinding(recording, code)) {
    controlsNotice.textContent = 'Это назначение недоступно. Выбери другую клавишу или кнопку.';
    return;
  }
  const action = recording;
  recording = undefined;
  persistControls();
  controlsList.querySelector<HTMLButtonElement>(`[data-binding="${action}"]`)?.focus();
}

controlsPanel.addEventListener('keydown', event => {
  if (!recording) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.code === 'Escape') {
    recording = undefined;
    controlsNotice.textContent = '';
    drawControls();
  } else if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
    finishBinding(keyCode(event.code));
  }
});
controlsPanel.addEventListener('mousedown', event => {
  if (!recording || event.target instanceof Element && event.target.closest('#controls-close, #controls-reset')) return;
  event.preventDefault();
  event.stopPropagation();
  finishBinding(`Mouse${event.button}`);
});
controlsPanel.addEventListener('contextmenu', event => event.preventDefault());
controlsPanel.addEventListener('close', () => { recording = undefined; });
get('controls-close').addEventListener('click', () => controlsPanel.close());
get('controls-reset').addEventListener('click', () => {
  recording = undefined;
  resetControls();
  persistControls();
});
invert.addEventListener('change', () => {
  controlOptions.invertY = invert.checked;
  persistControls();
});
wheel.addEventListener('change', () => {
  controlOptions.wheel = wheel.checked;
  persistControls();
});
function openControls() {
  recording = undefined;
  controlsNotice.textContent = '';
  drawControls();
  controlsPanel.showModal();
}
updateControlHints();

for (const id of ['title-settings', 'pause-settings']) get(id).addEventListener('click', () => {
  drawSettings();
  settings.showModal();
});
get('settings-close').addEventListener('click', () => settings.close());
get('settings-reset').addEventListener('click', () => {
  Object.assign(preferences, defaults);
  persistSettings();
  drawSettings();
});
window.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
window.addEventListener('keydown', () => audio.unlock(), { capture: true });
document.addEventListener('click', event => {
  const button = event.target instanceof Element && event.target.closest('button');
  if (button && !button.closest('#inventory-panel')) {
    audio.unlock();
    queueMicrotask(() => audio.play('menu'));
  }
});

function setupLibrary() {
  const title = get('title-screen');
  const home = get('title-home');
  const library = get('world-library');
  const create = get('world-create');
  const list = get('world-list');
  const confirmation = get<HTMLDialogElement>('delete-world');
  const message = get('delete-message');
  const error = get('library-notice');
  let worlds = readLibrary();
  let deleting: WorldEntry | undefined;
  let createBack = library;

  function show(target: HTMLElement) {
    for (const panel of [home, library, create]) panel.hidden = panel !== target;
  }

  function drawWorlds() {
    list.replaceChildren();
    if (!worlds.length) {
      const empty = document.createElement('p');
      empty.className = 'empty-worlds';
      empty.textContent = 'Здесь появятся твои миры.';
      list.append(empty);
      return;
    }
    for (const world of [...worlds].sort((a, b) => b.played - a.played)) {
      const row = document.createElement('div');
      row.className = 'world-entry';
      const text = document.createElement('div');
      const heading = document.createElement('h3');
      const seed = document.createElement('p');
      heading.textContent = world.name;
      seed.textContent = `${world.mode === 'creative' ? 'Креатив' : 'Выживание'} · Seed: ${world.seedLabel}`;
      text.append(heading, seed);
      const play = document.createElement('button');
      play.textContent = 'Играть';
      play.setAttribute('aria-label', `Играть: ${world.name}`);
      play.addEventListener('click', () => {
        world.played = Date.now();
        try { saveLibrary(readLibrary().map(item => item.id === world.id ? world : item)); } catch { /* The existing save can still be opened. */ }
        navigateWorld(world.id);
      });
      const remove = document.createElement('button');
      remove.className = 'secondary';
      remove.textContent = 'Удалить';
      remove.setAttribute('aria-label', `Удалить: ${world.name}`);
      remove.addEventListener('click', () => {
        deleting = world;
        message.textContent = `Мир «${world.name}» и его сохранение будут удалены.`;
        confirmation.showModal();
      });
      row.append(text, play, remove);
      list.append(row);
    }
  }

  get('worlds-open').addEventListener('click', () => {
    error.textContent = '';
    worlds = readLibrary();
    drawWorlds();
    show(library);
  });
  get('worlds-back').addEventListener('click', () => show(home));
  function openCreate(back: HTMLElement) {
    createBack = back;
    get<HTMLFormElement>('world-form').reset();
    get('world-create-error').textContent = '';
    show(create);
    get('world-name').focus();
  }
  get('title-create').addEventListener('click', () => openCreate(home));
  get('world-create-open').addEventListener('click', () => openCreate(library));
  get('world-create-back').addEventListener('click', () => show(createBack));
  get('world-form').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const form = get<HTMLFormElement>('world-form');
      const mode = new FormData(form).get('world-mode') === 'creative' ? 'creative' : 'survival';
      const world = newWorld(get<HTMLInputElement>('world-name').value, get<HTMLInputElement>('world-seed').value, mode);
      saveLibrary([...readLibrary(), world]);
      navigateWorld(world.id);
    } catch {
      get('world-create-error').textContent = 'Не удалось создать мир. Проверь доступ браузера к хранилищу.';
    }
  });
  get('delete-cancel').addEventListener('click', () => confirmation.close());
  get('delete-confirm').addEventListener('click', () => {
    if (!deleting) return;
    try {
      const remaining = readLibrary().filter(world => world.id !== deleting!.id);
      saveLibrary(remaining);
      worlds = remaining;
      localStorage.removeItem(worldKey(deleting.id));
      error.textContent = '';
    } catch {
      error.textContent = 'Не удалось полностью удалить мир из хранилища.';
    }
    confirmation.close();
    deleting = undefined;
    drawWorlds();
  });
  title.hidden = false;
}

if (selectedWorld()) {
  get('menu').hidden = false;
  void import('./main');
} else {
  setupLibrary();
  void import('./panorama').then(({ startPanorama }) => startPanorama(get('view'))).catch(() => undefined);
}
