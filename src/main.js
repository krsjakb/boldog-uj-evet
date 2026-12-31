import { nameScale, readName } from './lib/link.js';
import { createAudio } from './lib/audio.js';
import { createScare } from './scare.js';
import { createScene } from './scene/index.js';
import { createShare } from './ui/share.js';

const YEAR = 2027;
const $ = (id) => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const audio = createAudio(), scare = createScare($('veil'), 'img/', { reducedMotion }), share = createShare($('share'));
const spots = { star: $('star'), lantern: $('lantern'), globe: $('globe') };
let phase = 'intro', run = 0, scene;

// A step that belongs to an abandoned run never finishes, so old timers cannot fire late.
const wait = (ms) => { const mine = run; return new Promise((go) => setTimeout(() => mine === run && go(), ms)); };
const show = (id, on = true) => { const el = $(id); el.classList.toggle('on', on); el.inert = !on; };

const visible = () => (document.hidden ? new Promise((go) => document.addEventListener('visibilitychange', go, { once: true })) : Promise.resolve());

function setPhase(name) { phase = name; document.body.dataset.phase = name; }
function touchable(...names) { Object.entries(spots).forEach(([k, el]) => { el.disabled = !names.includes(k); }); }
function hint(text, target) { $('hint').textContent = text || $('hint').textContent; $('hint').dataset.target = target || ''; show('hint', Boolean(text)); show('ring', Boolean(text)); }

function follow() {
  Object.entries(spots).forEach(([k, el]) => {
    if (el.disabled) return;
    const { x, y, r } = scene.locate(k), d = Math.max(56, r * 2);
    el.style.width = el.style.height = `${d}px`; el.style.transform = `translate(${x - d / 2}px, ${y - d / 2}px)`;
    if ($('hint').dataset.target === k) $('ring').style.transform = `translate(${x}px, ${y}px)`;
  });
}

async function countdown() {
  if (phase !== 'intro') return;
  setPhase('countdown'); audio.unlock(); audio.startMusic(); audio.whoosh();
  touchable(); hint(); show('intro', false);
  scene.launchStar(1.9); scene.setStage('countdown');
  await wait(900);
  for (let n = 5; n > 0; n--) {
    const el = $('count'); el.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    audio.tick(); scene.setClock(n - 1);
    await wait(900);
  }
  $('count').textContent = ''; audio.bell(); scene.burstStar(); scene.setShow(1.6);
  await wait(5200);
  scene.setShow(0.5); scene.setStage('globe');
  await wait(1900);
  setPhase('globe'); touchable('globe', 'lantern'); hint('Most érintsd meg a hógömböt', 'globe');
}

// The visitor leans in to read tiny writing, and then…
async function peer() {
  run += 1; setPhase('peer'); audio.unlock(); touchable(); hint(); show('intro', false);
  scene.setStage('peer'); scene.setShow(0); scene.set({ stir: 1, power: 0.45, dim: 0.86 }); audio.ensureMusic(); audio.hushMusic(2.4);
  await wait(1300);
  show('whisper'); const words = `${YEAR}-ben azt kívánom neked, hogy végre mindig`, line = $('tiny');
  for (let i = 1; i <= words.length; i++) { line.textContent = words.slice(0, i); await wait(58); }
  await wait(120);
  surprise();
}

async function snuff() {
  run += 1; setPhase('snuff'); audio.unlock(); touchable(); hint(); show('intro', false);
  scene.setShow(0); audio.puff(); audio.stopMusic(); scene.set({ candle: 0 });
  await wait(420); scene.set({ power: 0, globe: 0, dim: 0.3 });
  await wait(1150);
  surprise();
}

async function surprise() {
  setPhase('scare'); audio.stopMusic(); show('whisper', false); $('tiny').textContent = '';
  await Promise.race([scare.ready.catch(() => {}), wait(2500)]);
  await visible();
  audio.scream(); navigator.vibrate?.([350, 40, 500]);
  scene.setStage('finale', { instant: true }); scene.setClock(0, { instant: true });
  scene.jump({ power: 1, candle: 1, stir: 0.3, dim: 1, globe: 1 });
  await scare.play();
  await wait(520);
  finale();
}

async function finale() {
  setPhase('finale'); scene.burstStar(); audio.bell(); audio.startMusic(); scare.clear();
  scene.spell(String(YEAR), 5.2); scene.setShow(0);
  await wait(2200); scene.setShow(0.6); await wait(1900);
  $('sorry').textContent = `Bocs az ijedtségért! Ez volt ${new Date().getFullYear() < YEAR ? 'az óév utolsó' : 'az új év első'} sikolya.`;
  show('card'); $('wish').focus({ preventScroll: true }); scene.setShow(1.5);
  await wait(2600);
  show('share'); scene.setShow(0.9);
}

function replay() {
  run += 1; show('card', false); show('share', false); share.reset(); audio.stopMusic();
  scene.setShow(0); scene.resetStar(); scene.setClock(5); scene.setStage('intro');
  begin();
}

function begin() {
  setPhase('intro'); show('intro'); touchable('star', 'lantern', 'globe'); hint('Érintsd meg a csillagot', 'star');
}

function init() {
  const name = readName(location.search);
  $('name').textContent = name; $('signature').textContent = name; $('name').style.setProperty('--fit', nameScale(name));
  scene = createScene($('scene'), { reducedMotion });
  scene.onFrame(follow); scene.on('burst', () => audio.boom()); scene.start();
  spots.star.addEventListener('click', countdown); spots.globe.addEventListener('click', peer); spots.lantern.addEventListener('click', snuff);
  $('hint').addEventListener('click', () => spots[$('hint').dataset.target]?.click());
  $('again').addEventListener('click', replay);
  $('sound').addEventListener('click', (e) => { const off = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', off); audio.setMuted(off); });
  document.addEventListener('visibilitychange', () => audio.pause(document.hidden));
  document.body.classList.add('ready'); begin();
}

try { init(); } catch (error) {
  console.error(error);
  $('loading').textContent = 'Ez a böngésző nem tudja megjeleníteni a meglepetést. Nyisd meg a linket Chrome-ban vagy Safariban.';
}
if (new URLSearchParams(location.search).has('debug')) window.card = { get scene() { return scene; }, get phase() { return phase; } };
