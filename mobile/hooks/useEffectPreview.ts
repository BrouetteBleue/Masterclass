// Plays the effect on an excerpt of the file while `isOn`, following the
// sliders live. The reverb comes from the server; a new length is fetched
// once the slider rests. A new cut or new fades give a new excerpt, once the
// handles rest.
import {useEffect, useRef, useState} from 'react';
import {AudioBuffer, AudioContext} from 'react-native-audio-api';
import {EffectSettings} from '@/functions/Effects';
import {
  excerptRange,
  Impulse,
  loadExcerpt,
  loadImpulse,
  PREVIEW_SAMPLE_RATE,
  PreviewGraph,
  startPreview,
  withFades,
} from '@/functions/EffectPreview';

export type PreviewStatus =
  | {state: 'off'}
  | {state: 'loading'}
  | {state: 'playing'}
  | {state: 'error'; message: string};

const IMPULSE_DELAY = 300; // ms after the last move of the length slider
const EXCERPT_DELAY = 400; // ms after the last move of the cut or a fade

type Session = {
  context: AudioContext;
  graph: PreviewGraph | null;
  impulses: Map<number, Promise<Impulse>>; // by length of the reverb
  excerpt: {range: string; buffer: AudioBuffer} | null; // without the fades
  playing: AudioBuffer | null; // with them
  closed: boolean;
};

const getImpulse = (session: Session, size: number) => {
  const known = session.impulses.get(size);
  if (known) {
    return known;
  }
  const impulse = loadImpulse(session.context, size);
  session.impulses.set(size, impulse);
  impulse.catch(() => session.impulses.delete(size)); // try again next time
  return impulse;
};

// the excerpt these settings need, read again only when its range changed
const getExcerpt = async (
  session: Session,
  file: FileType,
  settings: EffectSettings,
) => {
  const range = excerptRange(settings);
  const key = JSON.stringify(range);
  if (session.excerpt?.range !== key) {
    const buffer = await loadExcerpt(session.context, file, range);
    session.excerpt = {range: key, buffer};
  }
  return session.excerpt.buffer;
};

const describe = (error: unknown) =>
  error instanceof Error && error.message.startsWith("L'écoute")
    ? error.message
    : "L'écoute n'a pas pu démarrer. Vérifie que le serveur répond.";

// `duration`: of the whole file, 0 while unknown (for the fade out)
export function useEffectPreview(
  file: FileType,
  settings: EffectSettings,
  isOn: boolean,
  duration: number,
): PreviewStatus {
  const [status, setStatus] = useState<PreviewStatus>({state: 'off'});
  const session = useRef<Session | null>(null);
  const latest = useRef({settings, duration});
  latest.current = {settings, duration};

  // start and stop
  useEffect(() => {
    if (!isOn) {
      setStatus({state: 'off'});
      return;
    }
    const current: Session = {
      context: new AudioContext({sampleRate: PREVIEW_SAMPLE_RATE}),
      graph: null,
      impulses: new Map(),
      excerpt: null,
      playing: null,
      closed: false,
    };
    session.current = current;
    setStatus({state: 'loading'});

    Promise.all([
      getExcerpt(current, file, latest.current.settings),
      getImpulse(current, latest.current.settings.size),
    ])
      .then(([excerpt, impulse]) => {
        if (current.closed) {
          return;
        }
        const now = latest.current;
        current.playing = withFades(
          current.context,
          excerpt,
          now.settings,
          now.duration,
        );
        current.graph = startPreview(
          current.context,
          current.context.destination,
          current.playing,
          impulse,
          now.settings,
        );
        setStatus({state: 'playing'});
      })
      .catch(error => {
        if (!current.closed) {
          console.warn("Erreur pendant l'écoute de l'effet:", error);
          setStatus({state: 'error', message: describe(error)});
        }
      });

    return () => {
      current.closed = true;
      current.graph?.stop();
      current.context.close().catch(() => {});
      session.current = null;
    };
  }, [isOn, file]);

  // the sliders, heard at once
  useEffect(() => {
    session.current?.graph?.update(settings);
  }, [settings]);

  // the length of the reverb: another impulse, once the slider rests
  useEffect(() => {
    const current = session.current;
    if (!current) {
      return;
    }
    const timer = setTimeout(() => {
      getImpulse(current, settings.size)
        .then(impulse => {
          if (
            !current.closed &&
            latest.current.settings.size === settings.size
          ) {
            current.graph?.setImpulse(impulse);
          }
        })
        .catch(error =>
          console.warn('Réverb indisponible pour cette longueur:', error),
        );
    }, IMPULSE_DELAY);
    return () => clearTimeout(timer);
  }, [settings.size]);

  // the cut and the fades: another excerpt, once they rest
  const {start, end, fadeIn, fadeOut} = settings;
  useEffect(() => {
    const current = session.current;
    if (!current?.graph) {
      return;
    }
    const timer = setTimeout(() => {
      const now = latest.current;
      getExcerpt(current, file, now.settings)
        .then(excerpt => {
          const next = withFades(
            current.context,
            excerpt,
            now.settings,
            now.duration,
          );
          // the same sound (no fade, same range): it plays on
          if (!current.closed && next !== current.playing) {
            current.playing = next;
            current.graph?.setExcerpt(next);
          }
        })
        .catch(error => console.warn('Extrait indisponible:', error));
    }, EXCERPT_DELAY);
    return () => clearTimeout(timer);
  }, [file, start, end, fadeIn, fadeOut, duration]);

  return status;
}
