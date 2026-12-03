import { items, matchRecipe, store, type Slots, type Stack } from './items';

export function drawStack(slot: HTMLElement, stack: Stack | null, label: string) {
  slot.replaceChildren();
  slot.title = stack ? `${items[stack.id].name} · ${stack.count}` : label;
  slot.setAttribute('aria-label', slot.title);
  if (!stack) return;
  const item = items[stack.id];
  const icon = document.createElement('i');
  icon.style.setProperty('--item-color', item.color);
  if ('symbol' in item) {
    icon.className = 'tool';
    icon.textContent = item.symbol;
  }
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
  private selection?: Position;
  private size: 2 | 3 = 2;

  constructor(
    private inventory: Slots,
    private personal: Slots,
    private bench: Slots,
    private onChange: () => void,
    close: () => void,
  ) {
    document.querySelector('#inventory-close')!.addEventListener('click', close);
    this.output.addEventListener('click', () => this.craft());
    this.root.addEventListener('contextmenu', event => event.preventDefault());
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
    this.selection = undefined;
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
      const selected = this.selection?.slots === slots && this.selection.index === index;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('active', selected);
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

  private transfer(destination: Position, one: boolean) {
    const { slots, index } = destination;
    const source = this.selection;
    this.feedback.textContent = '';
    if (!source) {
      if (slots[index]) this.selection = destination;
    } else if (source.slots === slots && source.index === index) {
      this.selection = undefined;
    } else {
      const from = source.slots[source.index]!;
      const to = slots[index];
      if (!one && to && to.id !== from.id) {
        source.slots[source.index] = to;
        slots[index] = from;
        this.selection = undefined;
      } else if (!to || to.id === from.id) {
        const moved = Math.min(one ? 1 : from.count, items[from.id].limit - (to?.count ?? 0));
        if (moved) {
          slots[index] = { id: from.id, count: (to?.count ?? 0) + moved };
          from.count -= moved;
          if (!from.count) source.slots[source.index] = null;
        }
        if (!one || !from.count) this.selection = undefined;
      }
      this.onChange();
    }
    this.render();
  }

  private craft() {
    const recipe = matchRecipe(this.grid, this.size);
    if (!recipe) return;
    if (!store(recipe.result, this.inventory)) {
      this.feedback.textContent = 'В инвентаре нет места.';
      return;
    }
    this.grid.forEach((stack, index) => {
      if (stack && --stack.count === 0) this.grid[index] = null;
    });
    this.selection = undefined;
    this.feedback.textContent = `Создано: ${items[recipe.result.id].name} × ${recipe.result.count}`;
    this.onChange();
    this.render();
  }
}
