const CATALOG = 'cuberealms-world-list-v1';
const LEGACY = 'cuberealms-world-v1';

export type GameMode = 'survival' | 'creative';
export type WorldEntry = { id: string; name: string; seedLabel: string; seed: number; played: number; mode: GameMode };

export function worldKey(id: string) {
  return id === 'legacy' ? LEGACY : `cuberealms-save:${id}`;
}

export function hashSeed(value: string) {
  let hash = 2166136261;
  for (const symbol of value) hash = Math.imul(hash ^ symbol.codePointAt(0)!, 16777619);
  return (hash >>> 0) || 1;
}

export function readLibrary(): WorldEntry[] {
  try {
    const raw = localStorage.getItem(CATALOG);
    const entries = raw ? JSON.parse(raw) : [];
    const worlds: WorldEntry[] = Array.isArray(entries) ? entries.filter(entry => entry &&
      typeof entry.id === 'string' && typeof entry.name === 'string' && typeof entry.seedLabel === 'string' &&
      Number.isSafeInteger(entry.seed) && Number.isFinite(entry.played)).map(entry => ({
        ...entry, mode: entry.mode === 'creative' ? 'creative' : 'survival',
      })) : [];
    if (!raw && localStorage.getItem(LEGACY)) {
      worlds.push({ id: 'legacy', name: 'Исходный мир', seedLabel: 'Исходный', seed: 0, played: Date.now(), mode: 'survival' });
      saveLibrary(worlds);
    }
    return worlds;
  } catch {
    return [];
  }
}

export function saveLibrary(worlds: WorldEntry[]) {
  localStorage.setItem(CATALOG, JSON.stringify(worlds));
}

export function newWorld(name: string, input: string, mode: GameMode): WorldEntry {
  const seedLabel = input.trim() || String(crypto.getRandomValues(new Uint32Array(1))[0]);
  return {
    id: crypto.randomUUID(), name: name.trim() || 'Новый мир',
    seedLabel, seed: hashSeed(seedLabel), played: Date.now(), mode,
  };
}

export function selectedWorld() {
  const id = new URL(location.href).searchParams.get('world');
  return id ? readLibrary().find(world => world.id === id) : undefined;
}

export function navigateWorld(id?: string) {
  const url = new URL(location.href);
  if (id) url.searchParams.set('world', id);
  else url.searchParams.delete('world');
  location.assign(url);
}
