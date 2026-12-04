export const HIDE = 86;
export const ARMOR_START = 87;
export const armorSlots = ['Голова', 'Корпус', 'Ноги', 'Ступни'] as const;

export const armorSets = [
  {
    protection: 5, colors: ['#6c4838', '#ac7453', '#d2a175'],
    names: ['Кожаный шлем', 'Кожаный нагрудник', 'Кожаные поножи', 'Кожаные ботинки'],
  },
  {
    protection: 10, colors: ['#596975', '#9dabb3', '#dae3e5'],
    names: ['Железный шлем', 'Железный нагрудник', 'Железные поножи', 'Железные ботинки'],
  },
  {
    protection: 15, colors: ['#287c83', '#5bc3ba', '#a6f2df'],
    names: ['Алмазный шлем', 'Алмазный нагрудник', 'Алмазные поножи', 'Алмазные ботинки'],
  },
] as const;

export const armorId = (tier: number, slot: number) => ARMOR_START + tier * armorSlots.length + slot;
export function armorPiece(id: number) {
  const offset = id - ARMOR_START;
  const set = armorSets[Math.floor(offset / armorSlots.length)];
  if (set) return { slot: offset % armorSlots.length, protection: set.protection };
}

export function armorProtection(equipped: ReadonlyArray<{ id: number } | null>) {
  return equipped.reduce((total, stack, slot) => {
    const piece = stack && armorPiece(stack.id);
    return total + (piece && piece.slot === slot ? piece.protection : 0);
  }, 0);
}

type Threat = 'guardian' | 'walker' | 'shadow' | 'dragon' | 'fall' | 'lava' | 'void' | 'hunger';
export function remainingHealth(health: number, damage: number, cause: Threat, protection: number) {
  const protectedHit = cause === 'guardian' || cause === 'walker' || cause === 'shadow' || cause === 'dragon';
  const received = damage * (protectedHit ? 1 - protection / 100 : 1);
  return Math.max(0, Math.round((health - received) * 100) / 100);
}
