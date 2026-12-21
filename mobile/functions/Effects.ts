// Audio effects applied by the server to a sound of the library: the
// settings, their limits (the same as on the server) and the presets.

export type EffectSettings = {
  speed: number; // 0.85: 85 % of the speed, and lower, like a slowed record
  reverb: number; // 0 to 1: share of the reverb in the mix
  size: number; // length of the reverb, in seconds
  bass: number; // bass boost, in dB
};

export type EffectSetting = keyof EffectSettings;

export const EFFECT_LIMITS: Record<
  EffectSetting,
  {min: number; max: number; step: number}
> = {
  speed: {min: 0.5, max: 1.5, step: 0.01},
  reverb: {min: 0, max: 1, step: 0.01},
  size: {min: 1, max: 6, step: 0.1},
  bass: {min: 0, max: 10, step: 0.5},
};

export type EffectPreset = {
  id: string;
  label: string; // also added to the name of the new file
  settings: EffectSettings;
};

export const EFFECT_PRESETS: EffectPreset[] = [
  {
    id: 'slowed',
    label: 'Slowed + reverb',
    settings: {speed: 0.85, reverb: 0.45, size: 2.8, bass: 3},
  },
  {
    id: 'superSlowed',
    label: 'Super slowed',
    settings: {speed: 0.75, reverb: 0.6, size: 4.5, bass: 4},
  },
  {
    id: 'speedUp',
    label: 'Speed up',
    settings: {speed: 1.25, reverb: 0, size: 2.8, bass: 0},
  },
];

const SETTINGS: EffectSetting[] = ['speed', 'reverb', 'size', 'bass'];

// value within the limits, on the step of its slider
export const roundSetting = (setting: EffectSetting, value: number) => {
  const {min, max, step} = EFFECT_LIMITS[setting];
  const clamped = Math.min(max, Math.max(min, value));
  return Number((Math.round(clamped / step) * step).toFixed(2));
};

// the preset these settings are, or null once a slider was moved
export const findPreset = (settings: EffectSettings) =>
  EFFECT_PRESETS.find(preset =>
    SETTINGS.every(
      setting =>
        roundSetting(setting, preset.settings[setting]) ===
        roundSetting(setting, settings[setting]),
    ),
  ) ?? null;

// what the new file is called after: "slowed + reverb", "speed up"...
export const describeEffect = (settings: EffectSettings) => {
  const preset = findPreset(settings);
  if (preset) {
    return preset.label.toLowerCase();
  }
  const tempo =
    settings.speed < 1 ? 'slowed' : settings.speed > 1 ? 'speed up' : '';
  const parts = [tempo, settings.reverb > 0 ? 'reverb' : ''].filter(Boolean);
  return parts.length > 0 ? parts.join(' + ') : 'remix';
};

// the settings as the server reads them: speed=0.85&reverb=0.45&...
export const toQuery = (settings: EffectSettings) =>
  SETTINGS.map(
    setting => `${setting}=${roundSetting(setting, settings[setting])}`,
  ).join('&');

// settings saved with a download (JSON), null if unreadable
export const parseSettings = (text: string | null): EffectSettings | null => {
  try {
    const value = JSON.parse(text ?? '');
    return SETTINGS.every(setting => typeof value?.[setting] === 'number')
      ? value
      : null;
  } catch {
    return null;
  }
};
