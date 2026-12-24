// Audio effects applied by the server to a sound of the library: the
// settings, their limits (the same as on the server) and the presets.

export type EffectSettings = {
  // the sound
  speed: number; // 0.85: 85 % of the speed, and lower, like a slowed record
  reverb: number; // 0 to 1: share of the reverb in the mix
  size: number; // length of the reverb, in seconds
  bass: number; // bass boost, in dB
  keepPitch: number; // 1: the speed changes the tempo only, not the pitch
  pitch: number; // semitones up or down, on top of the speed
  tone: number; // 0 to 1: brightness of the reverb, dark at first
  muffle: number; // 0 to 1: as heard from another room, then under water
  rotation: number; // 8D: turns per minute around the head, 0 for none
  // the cut, in seconds of the original
  start: number;
  end: number; // 0: up to the end
  fadeIn: number;
  fadeOut: number;
};

export type EffectSetting = keyof EffectSettings;

export const MAX_EFFECT_DURATION = 20 * 60; // seconds, as on the server

export const EFFECT_LIMITS: Record<
  EffectSetting,
  {min: number; max: number; step: number}
> = {
  speed: {min: 0.5, max: 1.5, step: 0.01},
  reverb: {min: 0, max: 1, step: 0.01},
  size: {min: 1, max: 6, step: 0.1},
  bass: {min: 0, max: 10, step: 0.5},
  keepPitch: {min: 0, max: 1, step: 1},
  pitch: {min: -6, max: 6, step: 0.5},
  tone: {min: 0, max: 1, step: 0.1},
  muffle: {min: 0, max: 1, step: 0.01},
  rotation: {min: 0, max: 30, step: 1},
  start: {min: 0, max: MAX_EFFECT_DURATION, step: 0.1},
  end: {min: 0, max: MAX_EFFECT_DURATION, step: 0.1},
  fadeIn: {min: 0, max: 10, step: 0.5},
  fadeOut: {min: 0, max: 10, step: 0.5},
};

type PresetSettings = Pick<
  EffectSettings,
  'speed' | 'reverb' | 'size' | 'bass'
>;

export type EffectPreset = {
  id: string;
  label: string; // also added to the name of the new file
  settings: PresetSettings;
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

// the advanced settings of the sound, when they change nothing: a preset
// sounds as it always did
const NEUTRAL_SOUND = {keepPitch: 0, pitch: 0, tone: 0, muffle: 0, rotation: 0};
const NO_CUT = {start: 0, end: 0, fadeIn: 0, fadeOut: 0};

const PRESET_SETTINGS = Object.keys(
  EFFECT_PRESETS[0].settings,
) as (keyof PresetSettings)[];
const NEUTRAL_SETTINGS = Object.keys(
  NEUTRAL_SOUND,
) as (keyof typeof NEUTRAL_SOUND)[];
const SETTINGS = Object.keys(EFFECT_LIMITS) as EffectSetting[];

// a preset replaces the sound settings and keeps the cut
export const applyPreset = (
  current: EffectSettings,
  preset: EffectPreset,
): EffectSettings => ({...current, ...NEUTRAL_SOUND, ...preset.settings});

export const DEFAULT_SETTINGS: EffectSettings = {
  ...NEUTRAL_SOUND,
  ...NO_CUT,
  ...EFFECT_PRESETS[0].settings,
};

// value within the limits, on the step of its slider
export const roundSetting = (setting: EffectSetting, value: number) => {
  const {min, max, step} = EFFECT_LIMITS[setting];
  const clamped = Math.min(max, Math.max(min, value));
  return Number((Math.round(clamped / step) * step).toFixed(2));
};

const isSame = (setting: EffectSetting, a: number, b: number) =>
  roundSetting(setting, a) === roundSetting(setting, b);

// the preset these settings are, or null once a slider of the sound was
// moved (the cut does not count)
export const findPreset = (settings: EffectSettings) =>
  EFFECT_PRESETS.find(
    preset =>
      PRESET_SETTINGS.every(setting =>
        isSame(setting, preset.settings[setting], settings[setting]),
      ) &&
      NEUTRAL_SETTINGS.every(setting =>
        isSame(setting, NEUTRAL_SOUND[setting], settings[setting]),
      ),
  ) ?? null;

// true once the start, the end or a fade was set
export const hasCut = (settings: EffectSettings) =>
  settings.start > 0 ||
  settings.end > 0 ||
  settings.fadeIn > 0 ||
  settings.fadeOut > 0;

// what the new file is called after: "slowed + reverb", "speed up"...
export const describeEffect = (settings: EffectSettings) => {
  const preset = findPreset(settings);
  if (preset) {
    return preset.label.toLowerCase();
  }
  const tempo =
    settings.speed < 1 ? 'slowed' : settings.speed > 1 ? 'speed up' : '';
  const parts = [
    tempo,
    settings.reverb > 0 ? 'reverb' : '',
    settings.muffle > 0 ? 'muffled' : '',
    settings.rotation > 0 ? '8D' : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' + ') : 'remix';
};

// the settings as the server reads them: speed=0.85&reverb=0.45&... (the
// advanced ones only when they change something)
export const toQuery = (settings: EffectSettings) =>
  SETTINGS.filter(
    setting =>
      PRESET_SETTINGS.includes(setting as keyof PresetSettings) ||
      !isSame(setting, settings[setting], DEFAULT_SETTINGS[setting]),
  )
    .map(setting => `${setting}=${roundSetting(setting, settings[setting])}`)
    .join('&');

// settings saved with a download (JSON), null if unreadable; the advanced
// ones are missing from the downloads of an older version
export const parseSettings = (text: string | null): EffectSettings | null => {
  try {
    const value = JSON.parse(text ?? '');
    if (
      !PRESET_SETTINGS.every(setting => typeof value?.[setting] === 'number')
    ) {
      return null;
    }
    return Object.fromEntries(
      SETTINGS.map(setting => [
        setting,
        typeof value[setting] === 'number'
          ? value[setting]
          : DEFAULT_SETTINGS[setting],
      ]),
    ) as EffectSettings;
  } catch {
    return null;
  }
};
