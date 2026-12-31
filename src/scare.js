const FRAMES = 5, LENGTH = 1500;

const load = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error(`Nem tölthető be: ${src}`));
  img.src = src;
});

function tinted(img, color) {
  const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }), x = c.getContext('2d');
  x.drawImage(img, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}

// Full-screen flash of the face. One cut to black, one appearance: no strobing.
export function createScare(canvas, base, { reducedMotion }) {
  let frames = null;
  const ready = Promise.all(Array.from({ length: FRAMES }, (_, i) => load(`${base}n${i}.webp`)))
    .then((list) => { frames = list.map((img) => ({ img, red: tinted(img, '#ff2a18'), cyan: tinted(img, '#00d5e7') })); });
  ready.catch((e) => console.error(e));

  function draw(x, W, H, t) {
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    const lunge = Math.min(1, t / 0.15), hit = 1 - Math.pow(1 - lunge, 3), i = lunge < 0.35 ? 0 : lunge < 0.65 ? 1 : lunge < 1 ? 2 : 3 + (Math.floor((t - 0.15) * 6) % 2);
    const { img, red, cyan } = frames[reducedMotion ? 3 : i];
    const fit = Math.max((H * 1.1) / img.height, Math.min((W * 1.25) / img.width, (H * 1.18) / img.height)), zoom = reducedMotion ? 1 : 0.3 + 0.75 * hit + Math.max(0, t - 0.15) * 0.2;
    const shake = reducedMotion ? 0 : W * 0.022 * (lunge < 1 ? 0.3 : 1) + 4, dx = (Math.random() - 0.5) * 2 * shake, dy = (Math.random() - 0.5) * 2 * shake;
    const w = img.width * fit * zoom, h = img.height * fit * zoom, split = reducedMotion ? 0 : W * 0.007 * (0.4 + Math.random());
    x.save(); x.translate(W / 2 + dx, H * 0.5 + dy); x.rotate(reducedMotion ? 0 : (Math.random() - 0.5) * 0.07);
    x.globalCompositeOperation = 'lighter';
    x.drawImage(red, -w / 2 - split, -h * 0.48, w, h); x.drawImage(cyan, -w / 2 + split, -h * 0.48, w, h);
    x.restore();
    if (!reducedMotion) for (let k = 0; k < 7; k++) { x.fillStyle = `rgba(200,220,255,${Math.random() * 0.06})`; x.fillRect(0, Math.random() * H, W, 1 + Math.random() * H * 0.012); }
  }

  return {
    ready,
    play() {
      if (!frames) return Promise.resolve();
      const r = Math.min(devicePixelRatio || 1, 1.5), W = (canvas.width = Math.round(innerWidth * r)), H = (canvas.height = Math.round(innerHeight * r));
      const x = canvas.getContext('2d'); canvas.hidden = false;
      return new Promise((resolve) => {
        let ms = 0, last = performance.now();
        const tick = (now) => {
          ms += Math.min(250, Math.max(0, now - last)); last = now;
          if (ms >= LENGTH) { x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); resolve(); return; }
          draw(x, W, H, ms / 1000); requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    },
    async clear() {
      if (canvas.hidden) return;
      await canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' }).finished.catch(() => {});
      canvas.hidden = true;
    },
  };
}
