// The effect heard live on the phone, while the sliders move: the same steps
// as the server (cut and fades, speed and pitch, bass, reverb with the
// server's own impulse, volume of the original, muffle, 8D), on an excerpt
// of the sound.
import * as FileSystem from 'expo-file-system/legacy';
import {
  AudioBuffer,
  AudioBufferSourceNode,
  AudioDestinationNode,
  AudioParam,
  BaseAudioContext,
} from 'react-native-audio-api';
import {EffectSettings, hasCut} from '@/functions/Effects';
import BackgroundDownload from '@/modules/background-download';
import {getApiUrl} from '@/utils/config';
import {getFileUri} from '@/utils/utils';

export const PREVIEW_SAMPLE_RATE = 44100; // the rate of the server's impulses
const EXCERPT_LENGTH = 30; // seconds
const FULL_DECODE_LIMIT = 5 * 60; // without an excerpt, the whole sound is decoded
const BASS_FREQUENCY = 100; // as ffmpeg's bass filter
const SERVER_REVERB_GAIN = 100; // afir dry=10 × wet=10 on the server
const SMOOTHING = 0.03; // seconds for a slider move to be heard
// The reverb weighs much more on music than on a flat noise: music has most
// of its energy in the lows, where the room lasts longest. Measured with
// ffmpeg on two songs and both lengths: +15.3 to +17.3 dB.
const MUSIC_REVERB_CORRECTION = 10 ** (16 / 20);
// the server's limiter keeps the peaks under -1 dB: the sound ends up about
// 1 dB under the original
const SERVER_LIMITER = 10 ** (-1 / 20);
// as on the server (effects.js)
const TONE_FREQUENCY = 1000; // Hz
const TONE_GAIN = 12; // dB
const MUFFLE_LOWEST = 300; // Hz
const LOWPASS_Q = -3.01; // dB: q = 0.707, as ffmpeg's lowpass
const ROTATION_DEPTH = 0.8;
const ROTATION_GAIN = 10 ** (-3 / 20);

// --- the excerpt

export type ExcerptRange = {start: number; length: number}; // seconds

// once there is a cut, from its start (its fades are heard); else a third
// into the track, where the music usually is (start -1)
export const excerptRange = (settings: EffectSettings): ExcerptRange =>
  hasCut(settings)
    ? {
        start: settings.start,
        length:
          settings.end > settings.start
            ? Math.min(EXCERPT_LENGTH, settings.end - settings.start)
            : EXCERPT_LENGTH,
      }
    : {start: -1, length: EXCERPT_LENGTH};

const slice = (
  context: BaseAudioContext,
  whole: AudioBuffer,
  {start, length}: ExcerptRange,
) => {
  const from =
    start >= 0
      ? start
      : Math.max(0, Math.min(whole.duration / 3, whole.duration - length));
  const first = Math.min(whole.length, Math.round(from * whole.sampleRate));
  const frames = Math.max(
    1,
    Math.min(whole.length - first, Math.round(length * whole.sampleRate)),
  );
  const buffer = context.createBuffer(
    whole.numberOfChannels,
    frames,
    whole.sampleRate,
  );
  Array.from({length: whole.numberOfChannels}, (_, channel) =>
    buffer.copyToChannel(
      whole.getChannelData(channel).subarray(first, first + frames),
      channel,
    ),
  );
  return buffer;
};

// cut by Android without re-encoding; else the whole sound, if known to be
// short enough, cut here
export async function loadExcerpt(
  context: BaseAudioContext,
  file: FileType,
  range: ExcerptRange,
): Promise<AudioBuffer> {
  const uri = getFileUri(file);
  const excerpt = await BackgroundDownload?.makeExcerpt(
    uri,
    range.start,
    range.length,
  ).catch(() => null);
  if (excerpt) {
    try {
      return await context.decodeAudioData(excerpt);
    } finally {
      FileSystem.deleteAsync(excerpt, {idempotent: true}).catch(() => {});
    }
  }
  if (!(file.duration > 0 && file.duration <= FULL_DECODE_LIMIT)) {
    throw new Error("L'écoute n'est pas possible pour ce fichier.");
  }
  return slice(context, await context.decodeAudioData(uri), range);
}

// The fades of the cut, written into the excerpt (linear, as ffmpeg's
// afade): the fade in at its start, the fade out at its end when the excerpt
// goes to the end of the cut. `duration`: of the whole file, 0 if unknown.
export function withFades(
  context: BaseAudioContext,
  excerpt: AudioBuffer,
  settings: EffectSettings,
  duration: number,
): AudioBuffer {
  if (!hasCut(settings) || (settings.fadeIn === 0 && settings.fadeOut === 0)) {
    return excerpt;
  }
  const end = settings.end > settings.start ? settings.end : duration;
  const cutLength = end > settings.start ? end - settings.start : Infinity;
  const half = cutLength / 2;
  const fadeIn = Math.min(settings.fadeIn, half);
  const lastSecond = Math.min(cutLength, excerpt.duration);
  const fadeOut =
    cutLength <= excerpt.duration + 0.1 ? Math.min(settings.fadeOut, half) : 0;
  const rate = excerpt.sampleRate;
  const gainAt = (frame: number) => {
    const time = frame / rate;
    const rising = fadeIn > 0 ? Math.min(1, time / fadeIn) : 1;
    const falling =
      fadeOut > 0 ? Math.max(0, Math.min(1, (lastSecond - time) / fadeOut)) : 1;
    return rising * falling;
  };
  const buffer = context.createBuffer(
    excerpt.numberOfChannels,
    excerpt.length,
    rate,
  );
  Array.from({length: excerpt.numberOfChannels}, (_, channel) =>
    buffer.copyToChannel(
      excerpt
        .getChannelData(channel)
        .map((value, frame) => value * gainAt(frame)),
      channel,
    ),
  );
  return buffer;
}

// --- the reverb

export type Impulse = {
  buffer: AudioBuffer;
  wetGain: number; // how much louder the reverb is than music, about
};

const sum = (values: Float32Array, of: (value: number) => number) =>
  values.reduce((total, value) => total + of(value), 0);

// the impulse of the server, scaled as ffmpeg's afir scales it (gtype=peak:
// channels / Σ|h|, at most 1; then dry × wet)
export async function loadImpulse(
  context: BaseAudioContext,
  size: number,
): Promise<Impulse> {
  const decoded = await context.decodeAudioData(
    `${getApiUrl()}/effects/impulse?size=${size}`,
  );
  const channels = Array.from(
    {length: decoded.numberOfChannels},
    (_, channel) => decoded.getChannelData(channel),
  );
  const l1 = channels.reduce((total, data) => total + sum(data, Math.abs), 0);
  const scale = Math.min(channels.length / l1, 1) * SERVER_REVERB_GAIN;
  const buffer = context.createBuffer(
    channels.length,
    decoded.length,
    decoded.sampleRate,
  );
  channels.forEach((data, channel) =>
    buffer.copyToChannel(
      data.map(value => value * scale),
      channel,
    ),
  );
  const energy =
    channels.reduce(
      (total, data) => total + sum(data, value => value * value),
      0,
    ) / channels.length;
  return {
    buffer,
    wetGain: Math.sqrt(energy) * scale * MUSIC_REVERB_CORRECTION,
  };
}

// --- the graph

// gentle above 0.8, never above 1: the reverb adds peaks the server limits
const SOFT_CLIP = (() => {
  const points = 2049;
  return Float32Array.from({length: points}, (_, index) => {
    const input = ((index / (points - 1)) * 2 - 1) * 2; // the curve gets half the signal
    const size = Math.abs(input);
    const output =
      size < 0.8 ? size : 0.8 + 0.2 * Math.tanh((size - 0.8) / 0.2);
    return Math.sign(input) * output;
  });
})();

export type PreviewGraph = {
  update: (settings: EffectSettings) => void;
  setImpulse: (impulse: Impulse) => void;
  setExcerpt: (excerpt: AudioBuffer) => void; // played from its start
  stop: () => void;
};

const glide = (param: AudioParam, value: number, now: number) =>
  param.setTargetAtTime(value, now, SMOOTHING);

// The pitch, as on the server. By default like a slowed record: the speed
// moves the pitch too, and the excerpt is just played faster or slower.
// Otherwise the library stretches the time (pitch correction) and the pitch
// is set apart, in cents.
const isStretched = (settings: EffectSettings) =>
  settings.keepPitch === 1 || settings.pitch !== 0;
const detuneOf = (settings: EffectSettings) =>
  isStretched(settings)
    ? 1200 * Math.log2(settings.keepPitch === 1 ? 1 : settings.speed) +
      100 * settings.pitch
    : 0;

const muffleFrequency = (context: BaseAudioContext, muffle: number) =>
  muffle > 0
    ? 20000 * (MUFFLE_LOWEST / 20000) ** muffle
    : context.sampleRate / 2;

// The server brings the result back to the volume of the original: the
// reverb adds about (reverb × wetGain)² to the energy of the sound. (A level
// measured while playing swung by 6 dB on music: this guess is steadier, and
// within 1.5 dB of the server on Fluxxwave.) The muffle and the 8D come after
// that, as on the server.
export function startPreview(
  context: BaseAudioContext,
  destination: AudioDestinationNode,
  excerpt: AudioBuffer,
  impulse: Impulse,
  settings: EffectSettings,
): PreviewGraph {
  const bass = context.createBiquadFilter();
  bass.type = 'lowshelf';
  bass.frequency.value = BASS_FREQUENCY;
  const convolver = context.createConvolver();
  convolver.normalize = false; // scaled as on the server
  const tone = context.createBiquadFilter();
  tone.type = 'highshelf';
  tone.frequency.value = TONE_FREQUENCY;
  const wet = context.createGain();
  const mix = context.createGain();
  const muffle = context.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.Q.value = LOWPASS_Q;
  const panner = context.createStereoPanner();
  const rotation = context.createOscillator();
  rotation.type = 'sine';
  const depth = context.createGain();
  const master = context.createGain();
  const half = context.createGain();
  half.gain.value = 0.5;
  const clip = context.createWaveShaper();
  clip.curve = SOFT_CLIP;

  bass.connect(mix);
  bass.connect(convolver);
  convolver.connect(tone);
  tone.connect(wet);
  wet.connect(mix);
  mix.connect(muffle);
  muffle.connect(panner);
  panner.connect(master);
  rotation.connect(depth);
  depth.connect(panner.pan);
  master.connect(half);
  half.connect(clip);
  clip.connect(destination);

  const state = {
    impulse,
    settings,
    excerpt,
    source: null as AudioBufferSourceNode | null,
    // where the excerpt was at a time of the context, in its own seconds
    position: 0,
    positionTime: context.currentTime,
  };
  convolver.buffer = impulse.buffer;

  const positionNow = () => {
    const elapsed = context.currentTime - state.positionTime;
    return (
      (state.position + elapsed * state.settings.speed) % state.excerpt.duration
    );
  };

  // a new source, for another excerpt or when the pitch correction starts or
  // stops (it is chosen when a source is made)
  const play = (offset: number) => {
    state.source?.stop();
    state.source?.disconnect();
    const source = context.createBufferSource({
      pitchCorrection: isStretched(state.settings),
    });
    source.buffer = state.excerpt;
    source.loop = true;
    source.playbackRate.value = state.settings.speed;
    source.detune.value = detuneOf(state.settings);
    source.connect(bass);
    source.start(context.currentTime, offset);
    state.source = source;
    state.position = offset;
    state.positionTime = context.currentTime;
  };

  const level = () => {
    const reverb = state.settings.reverb * state.impulse.wetGain;
    const rotated = state.settings.rotation > 0 ? ROTATION_GAIN : 1;
    return (SERVER_LIMITER * rotated) / Math.sqrt(1 + reverb * reverb);
  };

  const set = (param: AudioParam, value: number, now: number | null) =>
    now === null ? (param.value = value) : glide(param, value, now);

  // `now`: null to set at once, else glided from that time
  const apply = (now: number | null) => {
    const next = state.settings;
    if (state.source) {
      set(state.source.playbackRate, next.speed, now);
      set(state.source.detune, detuneOf(next), now);
    }
    set(bass.gain, next.bass, now);
    set(tone.gain, next.tone * TONE_GAIN, now);
    set(wet.gain, next.reverb, now);
    set(muffle.frequency, muffleFrequency(context, next.muffle), now);
    set(rotation.frequency, next.rotation / 60, now);
    set(depth.gain, next.rotation > 0 ? ROTATION_DEPTH : 0, now);
    set(master.gain, level(), now);
  };

  apply(null);
  rotation.start();
  play(0);

  return {
    update: next => {
      const position = positionNow();
      const restart = isStretched(next) !== isStretched(state.settings);
      state.position = position;
      state.positionTime = context.currentTime;
      state.settings = next;
      if (restart) {
        play(position);
      }
      apply(context.currentTime);
    },
    setImpulse: next => {
      state.impulse = next;
      convolver.buffer = next.buffer;
      apply(context.currentTime);
    },
    setExcerpt: next => {
      state.excerpt = next;
      play(0);
    },
    stop: () => {
      state.source?.stop();
      rotation.stop();
      clip.disconnect();
    },
  };
}
