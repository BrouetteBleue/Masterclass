// What the browser should open for the text typed in its address bar

const SEARCH_ENGINE = 'https://www.google.com/search?q=';

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;
// host.tld, localhost or an IPv4, an optional port, then an optional path
const ADDRESS =
  /^(localhost|(\d{1,3}\.){3}\d{1,3}|([a-z0-9-]+\.)+[a-z]{2,})(:\d+)?([/?#].*)?$/i;

// "youtube.com" -> https://youtube.com, "chat qui danse" -> a Google search,
// "" -> null (nothing to open)
export const toBrowserUrl = (input: string): string | null => {
  const text = input.trim();
  if (!text) {
    return null;
  }
  if (HAS_SCHEME.test(text)) {
    return text;
  }
  if (!/\s/.test(text) && ADDRESS.test(text)) {
    return `https://${text}`;
  }
  return SEARCH_ENGINE + encodeURIComponent(text);
};

// The media a page plays, whatever the parameters the site adds to its address
// (YouTube adds &pp=... once the video plays): two addresses of the same media
// give the same key. Written without URL, whose searchParams React Native
// doesn't always implement.
const ADDRESS_PARTS = /^https?:\/\/([^/?#]+)([^?#]*)(\?[^#]*)?/i;

export const mediaKey = (address: string): string => {
  const parts = address.match(ADDRESS_PARTS);
  if (!parts) {
    return address;
  }
  const host = parts[1]
    .toLowerCase()
    .replace(/:\d+$/, '')
    .replace(/^(www|m|music)\./, '');
  const path = parts[2].replace(/\/+$/, '');
  const query = parts[3] ?? '';

  if (host === 'youtube.com') {
    const id =
      path.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1] ??
      query.match(/[?&]v=([^&]+)/)?.[1];
    if (id) {
      return `youtube:${id}`;
    }
  }
  if (host === 'youtu.be' && path.length > 1) {
    return `youtube:${path.slice(1)}`;
  }
  // SoundCloud, X, TikTok: the media is in the path
  return `${host}${path}`;
};
