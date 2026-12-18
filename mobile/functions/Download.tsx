import * as FileSystem from 'expo-file-system/legacy';
import {API_URL} from '@/utils/config';

const REQUEST_TIMEOUT = 15000;
const POLL_INTERVAL = 2000;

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
    throw new Error(`Le serveur a répondu ${response.status}.`);
  }
  return response.json();
}

type DownloadStatus = 'pending' | 'ready' | 'error';

// ask the server every POLL_INTERVAL until the download is prepared or failed
async function waitUntilPrepared(id: string): Promise<'ready' | 'error'> {
  await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
  const {status} = await requestJson<{status: DownloadStatus}>(
    `/downloads/${id}`,
  );
  return status === 'pending' ? waitUntilPrepared(id) : status;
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

  const state = await waitUntilPrepared(id);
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
