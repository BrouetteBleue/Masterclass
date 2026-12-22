// Plays the effect on an excerpt of the file while `isOn`, following the
// sliders live. The reverb comes from the server; a new length is fetched
// once the slider rests.
import {useEffect, useRef, useState} from 'react';
import {AudioContext} from 'react-native-audio-api';
import {EffectSettings} from '@/functions/Effects';
import {
  Impulse,
  loadExcerpt,
  loadImpulse,
  PREVIEW_SAMPLE_RATE,
  PreviewGraph,
  startPreview,
} from '@/functions/EffectPreview';

export type PreviewStatus =
  | {state: 'off'}
  | {state: 'loading'}
  | {state: 'playing'}
  | {state: 'error'; message: string};

const IMPULSE_DELAY = 300; // ms after the last move of the length slider

type Session = {
  context: AudioContext;
  graph: PreviewGraph | null;
  impulses: Map<number, Promise<Impulse>>; // by length of the reverb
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

const describe = (error: unknown) =>
  error instanceof Error && error.message.startsWith("L'écoute")
    ? error.message
    : "L'écoute n'a pas pu démarrer. Vérifie que le serveur répond.";

export function useEffectPreview(
  file: FileType,
  settings: EffectSettings,
  isOn: boolean,
): PreviewStatus {
  const [status, setStatus] = useState<PreviewStatus>({state: 'off'});
  const session = useRef<Session | null>(null);
  const latest = useRef(settings);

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
      closed: false,
    };
    session.current = current;
    setStatus({state: 'loading'});

    Promise.all([
      loadExcerpt(current.context, file),
      getImpulse(current, latest.current.size),
    ])
      .then(([excerpt, impulse]) => {
        if (current.closed) {
          return;
        }
        current.graph = startPreview(
          current.context,
          current.context.destination,
          excerpt,
          impulse,
          latest.current,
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
    latest.current = settings;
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
          if (!current.closed && latest.current.size === settings.size) {
            current.graph?.setImpulse(impulse);
          }
        })
        .catch(error =>
          console.warn('Réverb indisponible pour cette longueur:', error),
        );
    }, IMPULSE_DELAY);
    return () => clearTimeout(timer);
  }, [settings.size]);

  return status;
}
