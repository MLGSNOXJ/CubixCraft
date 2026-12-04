import { armorPiece, armorProtection, armorSlots } from './armor';
import { bindings, keyCode } from './controls';
import { audio } from './audio';
import { acceptsFurnaceItem, furnaceDuration, type Furnace } from './furnace';
import { fillRecipe, ingredientCounts, recipeLayout } from './recipe-book';
import { itemIcon } from './textures';
import { COAL_ORE, DIAMOND_ORE, FINAL_GATE, FINAL_SOCKET, FURNACE, IRON_ORE, LAVA, OBSIDIAN, PORTAL, SEALED_SOCKET, TORCH, WATER, isCrop, isFarmland } from './block-ids';
import {
  ARROW, BOW, BUCKET, DIAMOND_PICKAXE, FIRESTARTER, IRON_PICKAXE, IRON_SWORD, LAVA_BUCKET,
  STONE_HOE, STONE_PICKAXE, STONE_SWORD, WATER_BUCKET, WOODEN_PICKAXE, WORKBENCH,
  axes, shovels, foodPoints, items, matchRecipe, recipes, store, type Slots, type Stack,
} from './items';

const categories = ['Все', 'Блоки', 'Руды', 'Инструменты', 'Броня', 'Оружие', 'Жидкости', 'Еда', 'Материалы'] as const;
type Category = typeof categories[number];

function categoryOf(id: number): Category {
  if (armorPiece(id)) return 'Броня';
  if (foodPoints[id]) return 'Еда';
  if ([WATER, BUCKET, WATER_BUCKET, LAVA_BUCKET].includes(id)) return 'Жидкости';
  if ([COAL_ORE, IRON_ORE, DIAMOND_ORE, OBSIDIAN].includes(id)) return 'Руды';
  if ([ARROW, BOW, STONE_SWORD, IRON_SWORD].includes(id)) return 'Оружие';
  if ([WOODEN_PICKAXE, STONE_PICKAXE, IRON_PICKAXE, DIAMOND_PICKAXE, FIRESTARTER, FURNACE, WORKBENCH, TORCH, STONE_HOE, ...axes, ...shovels].includes(id)) return 'Инструменты';
  return items[id].placeable ? 'Блоки' : 'Материалы';
}

const catalogIds = items.map((_, id) => id).filter(id =>
  id > 0 && !isCrop(id) && !isFarmland(id) && ![LAVA, PORTAL, FINAL_SOCKET, SEALED_SOCKET, FINAL_GATE].includes(id));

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
  private craftStation = document.querySelector<HTMLElement>('#craft-station')!;
  private chestStorage = document.querySelector<HTMLElement>('#chest-storage')!;
  private chestGrid = document.querySelector<HTMLElement>('#chest-grid')!;
  private creativeTabs = document.querySelector<HTMLElement>('#creative-tabs')!;
  private chest?: Slots;
  private equipmentPanel = document.querySelector<HTMLElement>('#equipment-panel')!;
  private equipmentGrid = document.querySelector<HTMLElement>('#equipment-grid')!;
  private equipmentProtection = document.querySelector<HTMLElement>('#equipment-protection')!;
  private recipeBook = document.querySelector<HTMLDetailsElement>('#recipe-book')!;
  private recipeSearch = document.querySelector<HTMLInputElement>('#recipe-search')!;
  private recipeAvailable = document.querySelector<HTMLInputElement>('#recipe-available')!;
  private recipeList = document.querySelector<HTMLElement>('#recipe-list')!;
  private recipeEmpty = document.querySelector<HTMLElement>('#recipe-empty')!;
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
  private furnace?: Furnace;
  private furnaceStatus = document.querySelector<HTMLElement>('#furnace-status')!;
  private furnaceProgress = document.querySelector<HTMLProgressElement>('#furnace-progress')!;
  private furnaceState = document.querySelector<HTMLElement>('#furnace-state')!;
  private stationName = document.querySelector<HTMLElement>('#station-name')!;
  private slotSignature = '';
  private catalog = document.querySelector<HTMLElement>('#creative-catalog')!;
  private bag = document.querySelector<HTMLElement>('#inventory-bag')!;
  private categoryList = document.querySelector<HTMLElement>('#creative-categories')!;
  private catalogItems = document.querySelector<HTMLElement>('#creative-items')!;
  private search = document.querySelector<HTMLInputElement>('#creative-search')!;
  private catalogFeedback = document.querySelector<HTMLElement>('#catalog-feedback')!;
  private catalogButton = document.querySelector<HTMLButtonElement>('#creative-show-catalog')!;
  private bagButton = document.querySelector<HTMLButtonElement>('#creative-show-bag')!;
  private category: Category = 'Все';

  constructor(
    private inventory: Slots,
    private personal: Slots,
    private bench: Slots,
    private hand: Slots,
    private equipment: Slots,
    private onChange: () => void,
    close: () => void,
    private throwItem: (stack: Stack) => void,
    private creative = false,
    private selectedSlot = () => 0,
  ) {
    document.querySelector('#inventory-close')!.addEventListener('click', close);
    this.recipeBook.addEventListener('toggle', () => this.renderRecipes());
    this.recipeSearch.addEventListener('input', () => this.renderRecipes());
    this.recipeAvailable.addEventListener('change', () => this.renderRecipes());
    this.output.addEventListener('click', () => this.craft());
    this.root.addEventListener('contextmenu', event => event.preventDefault());
    this.root.addEventListener('pointermove', event => {
      this.pointer = { x: event.clientX, y: event.clientY };
      this.updatePointer();
    });
    this.creativeTabs.hidden = !creative;
    if (creative) {
      this.catalogButton.addEventListener('click', () => this.showCatalog(true));
      this.bagButton.addEventListener('click', () => this.showCatalog(false));
      this.search.addEventListener('input', () => this.drawCatalog());
      categories.forEach(category => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'secondary';
        button.textContent = category;
        button.addEventListener('click', () => {
          this.category = category;
          this.drawCatalog();
        });
        this.categoryList.append(button);
      });
    }
    this.root.addEventListener('keydown', event => {
      if (event.target === this.search || event.target === this.recipeSearch) return;
      if (keyCode(event.code) !== bindings.drop || event.repeat) return;
      const hovered = this.hoveredSlot();
      const slot = hovered instanceof HTMLElement ? hovered.closest<HTMLElement>('[data-slot]') : null;
      const parent = slot?.parentElement;
      const slots = this.hand[0] ? this.hand : parent === this.craftGrid ? this.grid :
        parent === this.chestGrid ? this.chest! : parent === this.equipmentGrid ? this.equipment : this.inventory;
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
  private get grid() { return this.furnace?.slots ?? (this.size === 2 ? this.personal : this.bench); }

  updateFurnace() {
    if (!this.visible || !this.furnace) return;
    if (JSON.stringify(this.furnace.slots) !== this.slotSignature) this.render();
    this.furnaceProgress.value = this.furnace.progress / furnaceDuration(this.furnace.slots[0]?.id);
    const label = this.furnace.burn > 0 ? 'Печь горит' :
      this.furnace.slots[0] && !this.furnace.slots[1] ? 'Добавь топливо' : 'Печь остыла';
    if (this.furnaceState.textContent !== label) this.furnaceState.textContent = label;
  }

  open(size: 2 | 3, furnace?: Furnace, chest?: Slots) {
    this.chest = chest;
    this.craftStation.hidden = !!chest;
    this.equipmentPanel.hidden = size !== 2 || !!(chest || furnace);
    this.recipeBook.hidden = !!(chest || furnace);
    this.chestStorage.hidden = !chest;
    this.creativeTabs.hidden = !this.creative || !!chest;
    this.furnace = furnace;
    this.size = size;
    this.title.textContent = chest ? 'Сундук' : furnace ? 'Печь' : size === 2 ? 'Инвентарь' : 'Верстак';
    this.stationName.textContent = furnace ? 'Сырьё и топливо' : 'Крафт';
    this.furnaceStatus.hidden = !furnace;
    this.feedback.textContent = '';
    this.root.hidden = false;
    this.showCatalog(this.creative && size === 2 && !furnace && !chest);
    this.render();
    this.updateFurnace();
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
    this.furnace = undefined;
    this.chest = undefined;
    this.chestGrid.replaceChildren();
  }

  private showCatalog(show: boolean) {
    this.catalog.hidden = !show;
    this.bag.hidden = show;
    this.catalogButton.setAttribute('aria-pressed', String(show));
    this.bagButton.setAttribute('aria-pressed', String(!show));
    if (show) this.drawCatalog();
    else this.renderRecipes();
  }

  private drawCatalog() {
    this.catalogItems.replaceChildren();
    this.catalogFeedback.textContent = '';
    for (const button of this.categoryList.children) {
      button.setAttribute('aria-pressed', String(button.textContent === this.category));
    }
    const query = this.search.value.trim().toLocaleLowerCase('ru');
    for (const id of catalogIds) {
      if ((this.category !== 'Все' && categoryOf(id) !== this.category) ||
          !items[id].name.toLocaleLowerCase('ru').includes(query)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'slot';
      drawStack(button, { id, count: items[id].limit }, items[id].name);
      button.addEventListener('click', event => this.takeFromCatalog(id, false, event.shiftKey));
      button.addEventListener('contextmenu', event => {
        event.preventDefault();
        this.takeFromCatalog(id, true, false);
      });
      this.catalogItems.append(button);
    }
    document.querySelector<HTMLElement>('#creative-empty')!.hidden = this.catalogItems.children.length > 0;
  }

  private takeFromCatalog(id: number, single: boolean, toHotbar: boolean) {
    this.catalogFeedback.textContent = '';
    const count = single ? 1 : items[id].limit;
    if (toHotbar) this.inventory[this.selectedSlot()] = { id, count };
    else {
      const current = this.hand[0];
      if (current && current.id !== id && !store(current, this.inventory)) {
        this.catalogFeedback.textContent = 'Сначала положи предмет с курсора в рюкзак или хотбар.';
        return;
      }
      this.hand[0] = { id, count };
    }
    audio.play('equip');
    this.onChange();
    this.render();
  }

  private render() {
    this.craftGrid.style.setProperty('--columns', String(this.size));
    if (this.chest) this.renderSlots(this.chestGrid, this.chest, 0, this.chest.length, 'Ячейка сундука');
    else this.renderSlots(this.craftGrid, this.grid, 0, this.furnace ? 2 : this.grid.length, 'Ячейка крафта');
    if (!this.equipmentPanel.hidden) {
      this.renderSlots(this.equipmentGrid, this.equipment, 0, armorSlots.length, 'Броня');
      this.equipmentProtection.textContent = `Защита от атак · ${armorProtection(this.equipment)}%`;
    }
    this.renderSlots(this.inventoryGrid, this.inventory, 9, 36, 'Ячейка инвентаря');
    this.renderSlots(this.quickGrid, this.inventory, 0, 9, 'Ячейка хотбара');
    const result = this.chest ? null : this.furnace ? this.furnace.slots[2] : matchRecipe(this.grid, this.size)?.result ?? null;
    if (this.furnace) this.slotSignature = JSON.stringify(this.furnace.slots);
    drawStack(this.output, result, 'Результат крафта');
    this.output.disabled = !result;
    drawStack(this.cursor, this.hand[0], '');
    this.updatePointer();
    this.renderRecipes();
  }

  private renderRecipes() {
    if (!this.visible || this.recipeBook.hidden || !this.recipeBook.open || this.bag.hidden) return;
    const counts = new Map<number, number>();
    for (const stack of this.inventory) {
      if (stack) counts.set(stack.id, (counts.get(stack.id) ?? 0) + stack.count);
    }
    const query = this.recipeSearch.value.trim().toLocaleLowerCase('ru');
    const focused = this.recipeList.contains(document.activeElement) ?
      (document.activeElement as HTMLElement).dataset.recipe : undefined;
    this.recipeList.replaceChildren();
    for (const [index, recipe] of recipes.entries()) {
      const layout = recipeLayout(recipe, this.size);
      const { id, count } = recipe.result;
      const name = items[id].name;
      if (!layout || !name.toLocaleLowerCase('ru').includes(query)) continue;
      const ingredients = [...ingredientCounts(layout)];
      const available = ingredients.every(([id, count]) => (counts.get(id) ?? 0) >= count);
      if (this.recipeAvailable.checked && !available) continue;

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary recipe-entry';
      button.dataset.recipe = String(index);
      const icon = document.createElement('img');
      icon.src = itemIcon(id);
      icon.alt = '';
      const label = document.createElement('span');
      const title = document.createElement('strong');
      title.textContent = count > 1 ? `${name} × ${count}` : name;
      const materials = document.createElement('small');
      materials.textContent = ingredients.map(([id, count]) => `${items[id].name} × ${count}`).join(', ');
      label.append(title, materials);
      button.append(icon, label);
      button.classList.toggle('recipe-missing', !available);
      button.addEventListener('click', () => {
        if (this.grid.some(Boolean) || this.hand[0]) {
          this.feedback.textContent = 'Освободи сетку крафта и курсор перед заполнением.';
          return;
        }
        if (!fillRecipe(layout, this.inventory, this.grid)) {
          this.feedback.textContent = 'Для этого рецепта не хватает материалов.';
          return;
        }
        this.feedback.textContent = 'Ингредиенты разложены. Забери предмет из ячейки результата.';
        this.onChange();
        this.render();
        this.output.focus();
      });
      this.recipeList.append(button);
      if (button.dataset.recipe === focused) button.focus({ preventScroll: true });
    }
    this.recipeEmpty.hidden = this.recipeList.childElementCount > 0;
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
      const furnaceSlot = slots === this.furnace?.slots;
      const equipmentSlot = slots === this.equipment;
      const slotLabel = equipmentSlot ? armorSlots[index] : furnaceSlot ? (index === 0 ? 'Сырьё' : 'Топливо') : `${label} ${index - start + 1}`;
      drawStack(button, slots[index], slotLabel);
      if ((furnaceSlot || equipmentSlot) && !slots[index]) {
        const placeholder = document.createElement('span');
        placeholder.className = 'slot-placeholder';
        placeholder.textContent = slotLabel;
        button.append(placeholder);
      }
      button.addEventListener('click', event => {
        if (event.shiftKey && this.chest && !this.hand[0]) this.moveChestStack(slots, index);
        else this.transfer({ slots, index }, false);
      });
      button.addEventListener('contextmenu', event => {
        event.preventDefault();
        this.transfer({ slots, index }, true);
      });
      parent.append(button);
      if (String(index) === focusedIndex) button.focus();
    }
  }

  private moveChestStack(slots: Slots, index: number) {
    const stack = slots[index];
    if (!stack || !this.chest) return;
    const destination = slots === this.chest ? this.inventory : this.chest;
    if (!store(stack, destination)) {
      this.feedback.textContent = 'Для этой стопки не хватает места.';
      return;
    }
    slots[index] = null;
    this.feedback.textContent = '';
    this.onChange();
    this.render();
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
    if (held && slots === this.equipment && armorPiece(held.id)?.slot !== index) {
      this.feedback.textContent = `Этот предмет не подходит в слот «${armorSlots[index]}».`;
      return;
    }
    if (held && slots === this.furnace?.slots && !acceptsFurnaceItem(index, held.id)) {
      this.feedback.textContent = index === 0 ? 'Сюда кладут руду, сырое мясо, песок или булыжник.' : 'Сюда кладут уголь, брёвна, доски или палочки.';
      return;
    }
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
    const result = this.chest ? null : this.furnace ? this.furnace.slots[2] : matchRecipe(this.grid, this.size)?.result;
    if (!result) return;
    const held = this.hand[0];
    const { id } = result;
    const count = this.furnace ? Math.min(result.count, items[id].limit - (held?.count ?? 0)) : result.count;
    if (!count || (held && (held.id !== id || held.count + count > items[id].limit))) {
      this.feedback.textContent = 'Сначала положи предмет с курсора в ячейку.';
      return;
    }
    this.hand[0] = { id, count: (held?.count ?? 0) + count };
    if (this.furnace) {
      result.count -= count;
      if (!result.count) this.furnace.slots[2] = null;
    } else {
      this.grid.forEach((stack, index) => {
        if (stack && --stack.count === 0) this.grid[index] = null;
      });
    }
    audio.play('craft');
    this.feedback.textContent = `${this.furnace ? 'Получено' : 'Создано'}: ${items[id].name} × ${count}`;
    this.onChange();
    this.render();
  }
}
