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
