import { buildLink, cleanName, whatsappLink } from '../lib/link.js';

const TEXT = 'Készítettem neked egy kis újévi meglepetést. Hanggal az igazi!';

export function createShare(root) {
  const q = (id) => root.querySelector(id), form = q('form'), input = q('#sender'), done = q('#ready'), note = q('#note');
  const native = q('#send'), whatsapp = q('#whatsapp'), copy = q('#copy');
  let url = '';

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = cleanName(input.value);
    if (!name) { note.textContent = 'Írd be a neved, hogy tudják, kitől kapták.'; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
    input.removeAttribute('aria-invalid'); input.blur();
    url = buildLink(location.href, name);
    q('#ready-title').textContent = `Kész a linked, ${name}!`;
    whatsapp.href = whatsappLink(url, TEXT);
    note.textContent = ''; form.hidden = true; done.hidden = false; native.hidden = !navigator.share;
    (navigator.share ? native : whatsapp).focus({ preventScroll: true });
  });
  input.addEventListener('input', () => { note.textContent = ''; input.removeAttribute('aria-invalid'); });
  native.addEventListener('click', () => navigator.share({ text: TEXT, url }).catch((e) => { if (e.name !== 'AbortError') note.textContent = 'A megosztás nem sikerült. Másold ki a linket.'; }));
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(url); note.textContent = 'Kimásoltam, már csak be kell illesztened.'; }
    catch { note.textContent = url; }
  });
  return { reset() { form.hidden = false; done.hidden = true; note.textContent = ''; } };
}
