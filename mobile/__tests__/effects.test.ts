import {
  describeEffect,
  EFFECT_PRESETS,
  findPreset,
  parseSettings,
  roundSetting,
  toQuery,
} from '@/functions/Effects';

const slowed = EFFECT_PRESETS.find(preset => preset.id === 'slowed')!.settings;

describe('effects', () => {
  it('writes the settings as the server reads them', () => {
    expect(toQuery(slowed)).toBe('speed=0.85&reverb=0.45&size=2.8&bass=3');
  });

  it('keeps the settings within their limits and steps', () => {
    expect(roundSetting('speed', 3)).toBe(1.5);
    expect(roundSetting('speed', 0.1)).toBe(0.5);
    expect(roundSetting('size', 2.84)).toBe(2.8);
    expect(roundSetting('bass', 3.3)).toBe(3.5);
  });

  it('recognises a preset, and no longer once a slider moved', () => {
    expect(findPreset(slowed)?.id).toBe('slowed');
    expect(findPreset({...slowed, speed: 0.8})).toBeNull();
  });

  it('names the result after the effect', () => {
    expect(describeEffect(slowed)).toBe('slowed + reverb');
    expect(describeEffect({...slowed, speed: 0.8})).toBe('slowed + reverb');
    expect(describeEffect({...slowed, speed: 1.1, reverb: 0})).toBe('speed up');
    expect(describeEffect({speed: 1, reverb: 0, size: 2, bass: 4})).toBe(
      'remix',
    );
  });

  it('reads saved settings, and nothing else', () => {
    expect(parseSettings(JSON.stringify(slowed))).toEqual(slowed);
    expect(parseSettings('{"speed":1}')).toBeNull();
    expect(parseSettings(null)).toBeNull();
    expect(parseSettings('not json')).toBeNull();
  });
});
