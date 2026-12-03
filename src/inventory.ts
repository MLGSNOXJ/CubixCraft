import { itemIcon } from './textures';
import { items, matchRecipe, store, type Slots, type Stack } from './items';

export function drawStack(slot: HTMLElement, stack: Stack | null, label: string) {
  slot.replaceChildren();
  const name = stack ? items[stack.id].name : '';
  slot.dataset.itemName = name;
  slot.setAttribute('aria-label', stack ? `${name} · ${stack.count}` : label);
  if (!stack) return;
  const item = items[stack.id];
  const icon = document.createElement('img');
  icon.src = itemIcon(stack.id);
  icon.alt = '';
  icon.draggable = false;
  const quantity = document.createElement('b');
  if (item.limit > 1) quantity.textContent = String(stack.count);
  slot.append(icon, quantity);
}

type Position = { slots: Slots; index: number };

export class InventoryPanel {
  private root = document.querySelector<HTMLElement>('#inventory-panel')!;
  private craftGrid = document.querySelector<HTMLElement>('#craft-grid')!;
  private inventoryGrid = document.querySelector<HTMLElement>('#storage-grid')!;
  private quickGrid = document.querySelector<HTMLElement>('#quick-grid')!;
  private output = document.querySelector<HTMLButtonElement>('#craft-output')!;
  private feedback = document.querySelector<HTMLElement>('#inventory-feedback')!;
  private title = document.querySelector<HTMLElement>('#inventory-title')!;
  private cursor = document.querySelector<HTMLElement>('#held-stack')!;
  private tooltip = document.querySelector<HTMLElement>('#item-tooltip')!;
  private pointer?: { x: number; y: number };
  private size: 2 | 3 = 2;

  constructor(
    private inventory: Slots,
    private personal: Slots,
    private bench: Slots,
    private hand: Slots,
    private onChange: () => void,
    close: () => void,
    private throwItem: (stack: Stack) => void,
  ) {
    document.querySelector('#inventory-close')!.addEventListener('click', close);
    this.output.addEventListener('click', () => this.craft());
    this.root.addEventListener('contextmenu', event => event.preventDefault());
    this.root.addEventListener('pointermove', event => {
      this.pointer = { x: event.clientX, y: event.clientY };
      this.updatePointer();
    });
    this.root.addEventListener('keydown', event => {
      if (event.code !== 'KeyQ' || event.repeat) return;
      const hovered = this.hoveredSlot();
      const slot = hovered instanceof HTMLElement ? hovered.closest<HTMLElement>('[data-slot]') : null;
      const slots = this.hand[0] ? this.hand : slot?.parentElement === this.craftGrid ? this.grid : this.inventory;
      const index = this.hand[0] ? 0 : Number(slot?.dataset.slot);
      const stack = slots[index];
      if (!stack) return;
      event.preventDefault();
      this.throwItem({ id: stack.id, count: 1 });
      if (--stack.count === 0) slots[index] = null;
      this.onChange();
      this.render();
    });
    this.root.addEventListener('pointerleave', () => {
      this.pointer = undefined;
      this.updatePointer();
    });
  }

  get visible() { return !this.root.hidden; }
  private get grid() { return this.size === 2 ? this.personal : this.bench; }

  open(size: 2 | 3) {
    this.size = size;
    this.title.textContent = size === 2 ? 'Инвентарь' : 'Верстак';
    this.feedback.textContent = '';
    this.root.hidden = false;
    this.render();
    document.querySelector<HTMLButtonElement>('#inventory-close')!.focus();
  }

  close() {
    const held = this.hand[0];
    if (held && store(held, this.inventory)) {
      this.hand[0] = null;
      this.onChange();
    }
    this.pointer = undefined;
    this.root.hidden = true;
  }

  private render() {
    this.craftGrid.style.setProperty('--columns', String(this.size));
    this.renderSlots(this.craftGrid, this.grid, 0, this.grid.length, 'Ячейка крафта');
    this.renderSlots(this.inventoryGrid, this.inventory, 9, 36, 'Ячейка инвентаря');
    this.renderSlots(this.quickGrid, this.inventory, 0, 9, 'Ячейка хотбара');
    const result = matchRecipe(this.grid, this.size)?.result ?? null;
    drawStack(this.output, result, 'Результат крафта');
    this.output.disabled = !result;
    drawStack(this.cursor, this.hand[0], '');
    this.updatePointer();
  }

  private renderSlots(parent: HTMLElement, slots: Slots, start: number, end: number, label: string) {
    const focused = parent.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
    const focusedIndex = focused?.dataset.slot;
    parent.replaceChildren();
    for (let index = start; index < end; index++) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'slot';
      button.dataset.slot = String(index);
      drawStack(button, slots[index], `${label} ${index - start + 1}`);
      button.addEventListener('click', () => this.transfer({ slots, index }, false));
      button.addEventListener('contextmenu', event => {
        event.preventDefault();
        this.transfer({ slots, index }, true);
      });
      parent.append(button);
      if (String(index) === focusedIndex) button.focus();
    }
  }

  private hoveredSlot() {
    return this.pointer && document.elementFromPoint(this.pointer.x, this.pointer.y);
  }

  private updatePointer() {
    this.cursor.hidden = !this.pointer || !this.hand[0];
    const hovered = this.hoveredSlot();
    const name = hovered instanceof Element ? hovered.closest<HTMLElement>('[data-item-name]')?.dataset.itemName : '';
    this.tooltip.hidden = !name;
    if (!this.pointer) return;
    const { x, y } = this.pointer;
    this.cursor.style.transform = `translate(${x + 7}px, ${y + 8}px)`;
    if (name) {
      this.tooltip.textContent = name;
      const left = Math.max(4, Math.min(x + 14, innerWidth - this.tooltip.offsetWidth - 4));
      const top = y > this.tooltip.offsetHeight + 9 ? y - this.tooltip.offsetHeight - 9 : y + 34;
      this.tooltip.style.transform = `translate(${left}px, ${top}px)`;
    }
  }

  private transfer({ slots, index }: Position, one: boolean) {
    this.feedback.textContent = '';
    const held = this.hand[0];
    const slot = slots[index];
    if (!held && slot) {
      const count = one ? Math.ceil(slot.count / 2) : slot.count;
      this.hand[0] = { id: slot.id, count };
      slot.count -= count;
      if (!slot.count) slots[index] = null;
    } else if (held && (!slot || slot.id === held.id)) {
      const count = Math.min(one ? 1 : held.count, items[held.id].limit - (slot?.count ?? 0));
      if (!count) return;
      slots[index] = { id: held.id, count: (slot?.count ?? 0) + count };
      held.count -= count;
      if (!held.count) this.hand[0] = null;
    } else if (!one && held && slot) {
      slots[index] = held;
      this.hand[0] = slot;
    } else return;
    this.onChange();
    this.render();
  }

  private craft() {
    const recipe = matchRecipe(this.grid, this.size);
    if (!recipe) return;
    const held = this.hand[0];
    const { id, count } = recipe.result;
    if (held && (held.id !== id || held.count + count > items[id].limit)) {
      this.feedback.textContent = 'Сначала положи предмет с курсора в ячейку.';
      return;
    }
    this.hand[0] = { id, count: (held?.count ?? 0) + count };
    this.grid.forEach((stack, index) => {
      if (stack && --stack.count === 0) this.grid[index] = null;
    });
    this.feedback.textContent = `Создано: ${items[recipe.result.id].name} × ${recipe.result.count}`;
    this.onChange();
    this.render();
  }
}
