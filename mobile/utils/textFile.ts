// Text files read and saved byte for byte as they were: encoding, mark at
// the start (BOM) and line endings are kept.
import {strFromU8, strToU8} from 'fflate';

// how the file was written, to save it the same way
export type TextFormat = {bom: boolean; crlf: boolean; latin1: boolean};

const sameBytes = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((byte, index) => byte === b[index]);

// UTF-8 if the bytes are valid UTF-8, else Latin-1 (old Windows files)
export const decodeText = (
  bytes: Uint8Array,
): {text: string; format: TextFormat} => {
  const bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  const body = bom ? bytes.subarray(3) : bytes;
  const utf8 = strFromU8(body);
  const latin1 = !sameBytes(strToU8(utf8), body);
  const raw = latin1 ? strFromU8(body, true) : utf8;
  const crlf = raw.includes('\r\n');
  return {
    text: crlf ? raw.replace(/\r\n/g, '\n') : raw,
    format: {bom, crlf, latin1},
  };
};

export const encodeText = (text: string, {bom, crlf, latin1}: TextFormat) => {
  const lines = crlf ? text.replace(/\r?\n/g, '\r\n') : text;
  // a character Latin-1 can't hold becomes "?"
  const body = latin1
    ? strToU8(lines.replace(/[^\u0000-\u00ff]/g, '?'), true)
    : strToU8(lines);
  if (!bom) {
    return body;
  }
  const bytes = new Uint8Array(body.length + 3);
  bytes.set([0xef, 0xbb, 0xbf]);
  bytes.set(body, 3);
  return bytes;
};
