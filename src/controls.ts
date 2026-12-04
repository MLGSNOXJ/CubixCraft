const KEY = 'cuberealms-controls-v1';

export const bindings = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD',
  jump: 'Space', descend: 'ShiftLeft', inventory: 'KeyE', drop: 'KeyQ',
  attack: 'Mouse0', use: 'Mouse2',
  slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', slot4: 'Digit4', slot5: 'Digit5',
  slot6: 'Digit6', slot7: 'Digit7', slot8: 'Digit8', slot9: 'Digit9',
};
export type Action = keyof typeof bindings;
export const slotActions = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6', 'slot7', 'slot8', 'slot9'] as const;
export const actionNames: Record<Action, string> = {
  forward: 'Вперёд', back: 'Назад', left: 'Влево', right: 'Вправо',
  jump: 'Прыжок / подъём', descend: 'Спуск в полёте', inventory: 'Инвентарь', drop: 'Выбросить предмет',
  attack: 'Добыть / атаковать', use: 'Поставить / использовать',
  slot1: 'Слот 1', slot2: 'Слот 2', slot3: 'Слот 3', slot4: 'Слот 4', slot5: 'Слот 5',
  slot6: 'Слот 6', slot7: 'Слот 7', slot8: 'Слот 8', slot9: 'Слот 9',
};
const defaults = { ...bindings };
const defaultOptions = { invertY: false, wheel: true };
export const controlOptions = { ...defaultOptions };

export function keyCode(code: string) { return code === 'ShiftRight' ? 'ShiftLeft' : code; }

export function acceptable(action: Action, code: string) {
  if (/^Mouse[0-4]$/.test(code)) return action === 'attack' || action === 'use';
  return /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Arrow(Up|Down|Left|Right)|Space|ShiftLeft|Enter|Backspace|BracketLeft|BracketRight|Minus|Equal|Comma|Period|Slash|Semicolon|Quote|Backslash|Backquote)$/.test(code);
}

export function assignBinding(action: Action, code: string) {
  if (!acceptable(action, code)) return false;
  const occupied = (Object.keys(bindings) as Action[]).find(other => other !== action && bindings[other] === code);
  if (occupied && !acceptable(occupied, bindings[action])) return false;
  if (occupied) bindings[occupied] = bindings[action];
  bindings[action] = code;
  return true;
}

try {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  const staged = { ...defaults };
  for (const action of Object.keys(defaults) as Action[]) {
    const code = saved.bindings?.[action];
    if (typeof code === 'string' && acceptable(action, code)) staged[action] = code;
  }
  if (new Set(Object.values(staged)).size === Object.keys(staged).length) Object.assign(bindings, staged);
  for (const option of Object.keys(defaultOptions) as (keyof typeof defaultOptions)[]) {
    if (typeof saved.options?.[option] === 'boolean') controlOptions[option] = saved.options[option];
  }
} catch {
  // Default controls are usable without browser storage.
}

export function resetControls() {
  Object.assign(bindings, defaults);
  Object.assign(controlOptions, defaultOptions);
}

export function saveControls() {
  localStorage.setItem(KEY, JSON.stringify({ bindings, options: controlOptions }));
}

export function bindingLabel(code: string) {
  const names: Record<string, string> = {
    Mouse0: 'ЛКМ', Mouse1: 'Средняя кнопка', Mouse2: 'ПКМ', Mouse3: 'Мышь 4', Mouse4: 'Мышь 5',
    Space: 'Пробел', ShiftLeft: 'Shift', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    BracketLeft: '[', BracketRight: ']', Minus: '−', Equal: '=', Comma: ',', Period: '.', Slash: '/',
    Semicolon: ';', Quote: "'", Backslash: '\\', Backquote: '`',
  };
  return names[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}

export function updateControlHints() {
  document.querySelectorAll<HTMLElement>('[data-control]').forEach(element => {
    const actions = (element.dataset.control ?? '').split(' ') as Action[];
    element.textContent = actions.map(action => bindingLabel(bindings[action])).join(' / ');
  });
}
