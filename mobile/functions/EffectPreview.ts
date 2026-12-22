// The effect heard live on the phone, while the sliders move: the same steps
// as the server (speed, bass, reverb with the server's own impulse, volume of
// the original), on an excerpt of the sound.
import * as FileSystem from 'expo-file-system/legacy';
import {
  AudioBuffer,
  AudioDestinationNode,
  AudioParam,
  BaseAudioContext,
} from 'react-native-audio-api';
import {EffectSettings} from '@/functions/Effects';
import BackgroundDownload from '@/modules/background-download';
import {API_URL} from '@/utils/config';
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

// --- the excerpt

// cut by Android without re-encoding, a third into the track where the
// music usually is; else the whole sound, if known to be short enough
export async function loadExcerpt(
  context: BaseAudioContext,
  file: FileType,
): Promise<AudioBuffer> {
  const uri = getFileUri(file);
  const excerpt = await BackgroundDownload?.makeExcerpt(
    uri,
    1 / 3,
    EXCERPT_LENGTH,
  ).catch(() => null);
  if (!excerpt && !(file.duration > 0 && file.duration <= FULL_DECODE_LIMIT)) {
    throw new Error("L'écoute n'est pas possible pour ce fichier.");
  }
  try {
    return await context.decodeAudioData(excerpt ?? uri);
  } finally {
    if (excerpt) {
      FileSystem.deleteAsync(excerpt, {idempotent: true}).catch(() => {});
    }
  }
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
    `${API_URL}/effects/impulse?size=${size}`,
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
  stop: () => void;
};

const glide = (param: AudioParam, value: number, now: number) =>
  param.setTargetAtTime(value, now, SMOOTHING);

// The server brings the result back to the volume of the original: the
// reverb adds about (reverb × wetGain)² to the energy of the sound. (A level
// measured while playing swung by 6 dB on music: this guess is steadier, and
// within 1.5 dB of the server on Fluxxwave.)
export function startPreview(
  context: BaseAudioContext,
  destination: AudioDestinationNode,
  excerpt: AudioBuffer,
  impulse: Impulse,
  settings: EffectSettings,
): PreviewGraph {
  const source = context.createBufferSource();
  source.buffer = excerpt;
  source.loop = true;
  const bass = context.createBiquadFilter();
  bass.type = 'lowshelf';
  bass.frequency.value = BASS_FREQUENCY;
  const dry = context.createGain();
  const convolver = context.createConvolver();
  convolver.normalize = false; // scaled as on the server
  const wet = context.createGain();
  const master = context.createGain();
  const half = context.createGain();
  half.gain.value = 0.5;
  const clip = context.createWaveShaper();
  clip.curve = SOFT_CLIP;

  source.connect(bass);
  bass.connect(dry);
  bass.connect(convolver);
  convolver.connect(wet);
  dry.connect(master);
  wet.connect(master);
  master.connect(half);
  half.connect(clip);
  clip.connect(destination);

  const state = {impulse, settings};
  convolver.buffer = impulse.buffer;

  const level = () => {
    const reverb = state.settings.reverb * state.impulse.wetGain;
    return SERVER_LIMITER / Math.sqrt(1 + reverb * reverb);
  };

  const apply = () => {
    const now = context.currentTime;
    glide(source.playbackRate, state.settings.speed, now);
    glide(bass.gain, state.settings.bass, now);
    glide(wet.gain, state.settings.reverb, now);
    glide(master.gain, level(), now);
  };

  master.gain.value = level();
  source.playbackRate.value = settings.speed;
  bass.gain.value = settings.bass;
  wet.gain.value = settings.reverb;
  source.start();

  return {
    update: next => {
      state.settings = next;
      apply();
    },
    setImpulse: next => {
      state.impulse = next;
      convolver.buffer = next.buffer;
      apply();
    },
    stop: () => {
      source.stop();
      clip.disconnect();
    },
  };
}
