import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NAME, MAX_NAME, buildLink, cleanName, nameScale, readName, whatsappLink } from '../src/lib/link.js';

test('a link without a name belongs to the default sender', () => {
  assert.equal(readName(''), DEFAULT_NAME);
  assert.equal(readName('?k='), DEFAULT_NAME);
  assert.equal(readName('?k=%20%20'), DEFAULT_NAME);
  assert.equal(readName('?fbclid=abc'), DEFAULT_NAME);
});

test('Hungarian names survive the round trip', () => {
  for (const name of ['Őszi Tündér', 'Csilla', 'Kovács-Szűcs Ágnes', 'Anna & Peti', 'Zsófi 100%']) {
    const url = new URL(buildLink('https://example.test/lap/?k=X&fbclid=1#top', name));
    assert.equal(readName(url.search), name);
    assert.equal(url.hash, '');
    assert.equal(url.searchParams.has('fbclid'), false);
  }
});

test('names are trimmed, single-spaced and stripped of markup and control characters', () => {
  assert.equal(cleanName('  Anna \n\t Mária '), 'Anna Mária');
  assert.equal(cleanName('<img src=x>'), 'img src=x');
  assert.equal(cleanName('A\u0000\u202Eb'), 'Ab');
  assert.equal(cleanName(null), '');
  assert.equal(cleanName(undefined), '');
});

test('long names are cut by whole characters', () => {
  assert.equal([...cleanName('🎆'.repeat(80))].length, MAX_NAME);
});

test('a malformed query falls back instead of throwing', () => {
  assert.doesNotThrow(() => readName('?k=%E0%A4%A'));
});

test('an empty name builds the plain link', () => {
  assert.equal(buildLink('https://example.test/lap/?k=X', '  '), 'https://example.test/lap/');
});

test('the WhatsApp link carries the text and the address', () => {
  const link = new URL(whatsappLink('https://example.test/?k=%C5%90', 'Szia!'));
  assert.equal(link.origin, 'https://wa.me');
  assert.equal(link.searchParams.get('text'), 'Szia!\nhttps://example.test/?k=%C5%90');
});

test('short names keep full size, long ones shrink but stay readable', () => {
  assert.equal(nameScale('Bálint'), 1);
  assert.equal(nameScale('Anna Mária'), 1);
  assert.ok(nameScale('Kovács-Szűcs Maximilián Árpád') < 0.75);
  assert.ok(nameScale('W'.repeat(MAX_NAME)) >= 0.3);
});
