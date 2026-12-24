import {
  applyPreset,
  DEFAULT_SETTINGS,
  describeEffect,
  EFFECT_PRESETS,
  findPreset,
  hasCut,
  parseSettings,
  roundSetting,
  toQuery,
} from '@/functions/Effects';

const preset = (id: string) => EFFECT_PRESETS.find(item => item.id === id)!;
const slowed = applyPreset(DEFAULT_SETTINGS, preset('slowed'));

describe('effects', () => {
  it('writes the settings as the server reads them', () => {
    expect(toQuery(slowed)).toBe('speed=0.85&reverb=0.45&size=2.8&bass=3');
    expect(toQuery({...slowed, pitch: -1.5, start: 12.34, end: 60})).toBe(
      'speed=0.85&reverb=0.45&size=2.8&bass=3&pitch=-1.5&start=12.3&end=60',
    );
  });

  it('keeps the settings within their limits and steps', () => {
    expect(roundSetting('speed', 3)).toBe(1.5);
    expect(roundSetting('speed', 0.1)).toBe(0.5);
    expect(roundSetting('size', 2.84)).toBe(2.8);
    expect(roundSetting('bass', 3.3)).toBe(3.5);
    expect(roundSetting('pitch', -7)).toBe(-6);
    expect(roundSetting('keepPitch', 0.7)).toBe(1);
  });

  it('recognises a preset, whatever the cut, not once the sound changed', () => {
    expect(findPreset(slowed)?.id).toBe('slowed');
    expect(findPreset({...slowed, start: 10, fadeOut: 3})?.id).toBe('slowed');
    expect(findPreset({...slowed, speed: 0.8})).toBeNull();
    expect(findPreset({...slowed, muffle: 0.2})).toBeNull();
  });

  it('applies a preset to the sound and keeps the cut', () => {
    const tuned = {...slowed, muffle: 0.5, rotation: 10, start: 5, fadeIn: 2};
    const result = applyPreset(tuned, preset('speedUp'));
    expect(findPreset(result)?.id).toBe('speedUp');
    expect(result).toMatchObject({muffle: 0, rotation: 0, start: 5, fadeIn: 2});
    expect(hasCut(result)).toBe(true);
    expect(hasCut(slowed)).toBe(false);
  });

  it('names the result after the effect', () => {
    expect(describeEffect(slowed)).toBe('slowed + reverb');
    expect(describeEffect({...slowed, speed: 0.8})).toBe('slowed + reverb');
    expect(describeEffect({...slowed, speed: 1.1, reverb: 0})).toBe('speed up');
    expect(describeEffect({...slowed, rotation: 12})).toBe(
      'slowed + reverb + 8D',
    );
    expect(describeEffect({...slowed, speed: 1, reverb: 0, bass: 4})).toBe(
      'remix',
    );
  });

  it('reads saved settings, also those of an older version', () => {
    expect(parseSettings(JSON.stringify(slowed))).toEqual(slowed);
    const old = {speed: 0.75, reverb: 0.6, size: 4.5, bass: 4};
    expect(findPreset(parseSettings(JSON.stringify(old))!)?.id).toBe(
      'superSlowed',
    );
    expect(parseSettings('{"speed":1}')).toBeNull();
    expect(parseSettings(null)).toBeNull();
    expect(parseSettings('not json')).toBeNull();
  });
});
