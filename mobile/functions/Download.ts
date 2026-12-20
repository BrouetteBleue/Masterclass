// Requests to the download server. A media is fetched in three steps: the
// server prepares it (several minutes for a long video), the app asks until
// it is ready, then downloads the file.
import {API_URL} from '@/utils/config';

const REQUEST_TIMEOUT = 15000;
const POLL_INTERVAL = 2000;

// error answered by the server, with its HTTP status
export class ServerError extends Error {
  constructor(readonly status: number) {
    super(`Le serveur a répondu ${status}.`);
  }
}

// short request to the server, with errors the user can understand
async function requestJson<T>(path: string, method = 'GET'): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  const response = await fetch(`${API_URL}${path}`, {
    method,
    signal: controller.signal,
  })
    .catch(() => {
      throw new Error('Le serveur ne répond pas.');
    })
    .finally(() => clearTimeout(timer));

  if (!response.ok) {
    throw new ServerError(response.status);
  }
  return response.json();
}

// ask the server to prepare a media, returns the id it gave to it
export async function requestPreparation(url: string): Promise<string> {
  const {id} = await requestJson<{id: string}>(
    `/downloads?url=${encodeURIComponent(url)}`,
    'POST',
  );
  return id;
}

type PreparationStatus = 'pending' | 'ready' | 'error';

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// ask the server every POLL_INTERVAL until the media is ready; a 404 means
// the server no longer knows this id (restarted, or the file expired)
export async function waitUntilPrepared(
  serverId: string,
  isCanceled: () => boolean,
): Promise<void> {
  const {status} = await requestJson<{status: PreparationStatus}>(
    `/downloads/${serverId}`,
  );
  if (status === 'error') {
    throw new Error("Le serveur n'a pas réussi à récupérer ce média.");
  }
  if (status === 'ready' || isCanceled()) {
    return;
  }
  await wait(POLL_INTERVAL);
  return waitUntilPrepared(serverId, isCanceled);
}

// where the prepared file can be downloaded
export const preparedFileUrl = (serverId: string) =>
  `${API_URL}/downloads/${serverId}/file`;

const TITLE_TIMEOUT = 60000; // the server asks YouTube: often 5 to 15 s

// real title of a media, or null if the server can't tell
export async function fetchMediaTitle(
  url: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TITLE_TIMEOUT);
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort);
  try {
    const response = await fetch(
      `${API_URL}/getMediaInfo?url=${encodeURIComponent(url)}`,
      {signal: controller.signal},
    );
    if (!response.ok) {
      return null;
    }
    const {title} = await response.json();
    return typeof title === 'string' && title.trim() ? title.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

// title of the page, until the real one is known: without the site's name,
// and nothing when it is only the site's name (YouTube Shorts)
export const cleanPageTitle = (title: string) => {
  const cleaned = title.replace(/\s+-\s+YouTube$/, '').trim();
  return cleaned === 'YouTube' ? '' : cleaned;
};
