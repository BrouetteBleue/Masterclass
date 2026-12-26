// Address of the download server. The build gives the default (see
// .env.example); the settings can replace it, e.g. with the IP of the PC on a
// real phone, and the choice is kept in a small file.
import {File, Paths} from 'expo-file-system';

export const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000';

const savedFile = () => new File(Paths.document, 'server.json');

const readSaved = (): string | null => {
  try {
    const file = savedFile();
    return file.exists ? (JSON.parse(file.textSync()).url ?? null) : null;
  } catch {
    return null; // unreadable: the default
  }
};

const server = {url: readSaved() ?? DEFAULT_API_URL};

export const getApiUrl = () => server.url;

// "192.168.1.34:3000" → "http://192.168.1.34:3000"; null if not an address
export function normalizeApiUrl(input: string): string | null {
  const trimmed = input.trim().replace(/\/+$/, '');
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `http://${trimmed}`;
  return /^https?:\/\/[a-z0-9.\-[\]]+(:\d{1,5})?$/i.test(withScheme)
    ? withScheme
    : null;
}

// saves the address (the default when url is null)
export async function setApiUrl(url: string | null): Promise<void> {
  server.url = url ?? DEFAULT_API_URL;
  const file = savedFile();
  if (url === null) {
    if (file.exists) {
      file.delete();
    }
    return;
  }
  await file.write(JSON.stringify({url}));
}
