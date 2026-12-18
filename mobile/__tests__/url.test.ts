import {toBrowserUrl} from '@/utils/url';

const google = (query: string) =>
  `https://www.google.com/search?q=${encodeURIComponent(query)}`;

test('a full address is opened as it is', () => {
  expect(toBrowserUrl('https://m.youtube.com/watch?v=abc')).toBe(
    'https://m.youtube.com/watch?v=abc',
  );
  expect(toBrowserUrl('http://example.com')).toBe('http://example.com');
});

test('an address without scheme gets https', () => {
  expect(toBrowserUrl('youtube.com')).toBe('https://youtube.com');
  expect(toBrowserUrl('  fr.wikipedia.org/wiki/Paris ')).toBe(
    'https://fr.wikipedia.org/wiki/Paris',
  );
  expect(toBrowserUrl('localhost:3000')).toBe('https://localhost:3000');
  expect(toBrowserUrl('192.168.1.10:8080/status')).toBe(
    'https://192.168.1.10:8080/status',
  );
});

test('anything else is searched on Google', () => {
  expect(toBrowserUrl('chat')).toBe(google('chat'));
  expect(toBrowserUrl('big buck bunny')).toBe(google('big buck bunny'));
  expect(toBrowserUrl('youtube.com musique')).toBe(google('youtube.com musique'));
  expect(toBrowserUrl('3.14')).toBe(google('3.14'));
  expect(toBrowserUrl('c\'est quoi & ça ?')).toBe(google("c'est quoi & ça ?"));
});

test('nothing typed opens nothing', () => {
  expect(toBrowserUrl('')).toBeNull();
  expect(toBrowserUrl('   ')).toBeNull();
});
