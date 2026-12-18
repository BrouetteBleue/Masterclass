// Values shown to the user, in French

const SIZE_UNITS = ['o', 'Ko', 'Mo', 'Go', 'To'];
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

// 12 345 678 -> "11,8 Mo"
export const formatSize = (bytes: number): string => {
  if (!bytes || bytes < 0) {
    return '0 o';
  }
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), SIZE_UNITS.length - 1);
  const value = bytes / Math.pow(1024, i);
  const rounded = i === 0 ? String(Math.round(value)) : value.toFixed(1).replace('.', ',');
  return `${rounded} ${SIZE_UNITS[i]}`;
};

// 3725 -> "1:02:05", 65 -> "1:05"
export const formatDuration = (duration: number): string => {
  const total = Math.round(duration);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${minutes}:${seconds}`;
};

// "2026-12-18" -> "18 déc. 2026"; anything else is returned as it is
export const formatDate = (date: string): string => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) {
    return date;
  }
  const [, year, month, day] = match;
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
};

// Files are saved with "_" in place of spaces ("Mon_clip"): show them with spaces
export const formatName = (name: string): string =>
  name.replace(/_+/g, ' ').trim() || name;
