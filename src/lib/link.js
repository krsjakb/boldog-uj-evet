// The sender's name travels in the link as ?k=Name.
export const DEFAULT_NAME = 'Bálint';
export const MAX_NAME = 32;

export function cleanName(raw) {
  const text = String(raw ?? '')
    .replace(/\s+/g, ' ')
    .replace(/[\p{Cc}\p{Cf}<>]/gu, '')
    .trim();
  return [...text].slice(0, MAX_NAME).join('').trim();
}

export function readName(search) {
  return cleanName(new URLSearchParams(search).get('k')) || DEFAULT_NAME;
}

export function buildLink(href, name) {
  const { origin, pathname } = new URL(href);
  const clean = cleanName(name);
  return origin + pathname + (clean ? `?k=${encodeURIComponent(clean)}` : '');
}

export function whatsappLink(url, text) {
  return `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
}

// Title size for a name: 1 for short ones, smaller for long words or many of them.
export function nameScale(name) {
  const longest = Math.max(1, ...name.split(/[\s-]+/).map((word) => [...word].length));
  return Math.max(0.3, Math.min(1, 9 / longest, Math.sqrt(14 / Math.max(1, [...name].length))));
}
