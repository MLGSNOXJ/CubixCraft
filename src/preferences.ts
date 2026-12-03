const KEY = 'cuberealms-settings-v1';

export const defaults = {
  chunks: 2,
  resolution: 100,
  fov: 71,
  sensitivity: 100,
  volume: 65,
  music: 42,
  effects: 100,
  interfaceVolume: 55,
};

export type Preference = keyof typeof defaults;
export const ranges: Record<Preference, [number, number, number]> = {
  chunks: [1, 4, 1], resolution: [50, 100, 10], fov: [55, 100, 1], sensitivity: [25, 200, 5],
  volume: [0, 100, 1], music: [0, 100, 1], effects: [0, 100, 1], interfaceVolume: [0, 100, 1],
};

export const preferences = { ...defaults };
try {
  const values = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  for (const key of Object.keys(defaults) as Preference[]) {
    const [min, max, step] = ranges[key];
    if (Number.isFinite(values[key])) {
      preferences[key] = Math.min(max, Math.max(min, min + Math.round((values[key] - min) / step) * step));
    }
  }
} catch {
  // Browser defaults also work when storage is disabled.
}

export function savePreferences() {
  localStorage.setItem(KEY, JSON.stringify(preferences));
}
