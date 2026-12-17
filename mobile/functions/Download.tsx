import * as FileSystem from 'expo-file-system/legacy';
import {API_URL} from '@/utils/config';

const REQUEST_TIMEOUT = 15000;
const POLL_INTERVAL = 2000;

// short request to the server, with errors the user can understand
async function requestJson<T>(path: string, method = 'GET'): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      signal: controller.signal,
    });
  } catch {
    throw new Error('Le serveur ne répond pas.');
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(`Le serveur a répondu ${response.status}.`);
  }
  return response.json();
}

// The server can need several minutes to prepare a long video, so we ask for it,
// wait until it is ready with short requests, and only then download the file
export async function downloadMedia(
  url: string,
  fileUri: string,
): Promise<void> {
  const {id} = await requestJson<{id: string}>(
    `/downloads?url=${encodeURIComponent(url)}`,
    'POST',
  );

  let state: 'pending' | 'ready' | 'error' = 'pending';
  while (state === 'pending') {
    await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
    state = (await requestJson<{status: typeof state}>(`/downloads/${id}`))
      .status;
  }
  if (state === 'error') {
    throw new Error("Le serveur n'a pas réussi à récupérer ce média.");
  }

  const {status} = await FileSystem.downloadAsync(
    `${API_URL}/downloads/${id}/file`,
    fileUri,
  );
  if (status !== 200) {
    throw new Error(`Le serveur a répondu ${status}.`);
  }
}
