import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Points, ShaderMaterial } from 'three';

const MAX = 20000, TRAIL = 5;
const PALETTE = [['#ffcf6b', '#ff8a2a'], ['#ff5a6e', '#ffd0a0'], ['#6fd6ff', '#e8f6ff'], ['#7dffb0', '#fff3b0'], ['#c79bff', '#ffd6f4'], ['#ffffff', '#ffc861']];
const pick = (l) => l[Math.floor(Math.random() * l.length)];

// All particles live in one ring buffer; the GPU moves them, the CPU only writes new bursts.
export function createFireworks() {
  const g = new BufferGeometry(), dyn = (n) => new BufferAttribute(new Float32Array(MAX * n), n).setUsage(DynamicDrawUsage);
  const a = { position: dyn(3), velocity: dyn(3), tint: dyn(3), life: dyn(4), kind: dyn(2) };
  a.life.array.fill(-99);
  Object.entries(a).forEach(([k, v]) => g.setAttribute(k, v));
  const m = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec3 velocity,tint; attribute vec4 life; attribute vec2 kind; varying vec3 vC; varying float vA; uniform float uTime,uPx;
      // life = start, duration, size, trail step; kind.x: 0 burst, 1 shape, 2 rocket; kind.y: gravity
      void main(){ float t=uTime-life.x-life.w; float k=clamp(t/life.y,0.,1.); vec3 p=position;
        if(kind.x<.5){ float d=1.55; p+=velocity*(1.-exp(-d*t))/d; p.y-=kind.y*t*t*.5/(1.+t*.4); }
        else if(kind.x<1.5){ float e=1.-pow(1.-clamp(t/.95,0.,1.),4.); p+=velocity*e; float f=max(0.,t-life.y*.62); p.y-=f*f*kind.y; p.x+=sin(t*3.+position.x+velocity.x*4.)*.03; }
        else { p+=velocity*(k*(2.-k)); }
        vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v;
        float alive=step(0.,t)*step(t,life.y), fade=pow(1.-k,1.35);
        if(kind.x>.5&&kind.x<1.5) fade=smoothstep(1.,.68,k)*(.72+.28*sin(uTime*11.+velocity.x*31.+velocity.y*17.));
        if(kind.x>1.5) fade=1.-k*.55;
        float tail=1.-life.w*${(1 / 0.42).toFixed(3)};
        vA=alive*fade*tail*tail; vC=mix(vec3(1.7,1.55,1.25),tint,smoothstep(0.,.16,k)); if(kind.x<.5) vA*=1.-.55*smoothstep(.45,.9,k)*step(.5,fract(uTime*9.+velocity.x*7.));
        gl_PointSize=vA<.003?0.:clamp(life.z*(38./-v.z)*(1.-k*.35)*(.45+.55*tail),1.,30.)*uPx; if(alive<.5) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; float s=pow(max(0.,1.-d),1.7); gl_FragColor=vec4(vC*(1.15+1.7*pow(max(0.,1.-d*1.6),2.)), vA*s); }',
  });
  const points = new Points(g, m); points.frustumCulled = false; points.renderOrder = -5;
  let head = 0, time = 0;
  const flash = new Color(0, 0, 0), tmp = new Color();

  // Uploads only the slice that changed; whole-buffer uploads stutter on phones.
  function write(list) {
    const from = head, count = Math.min(list.length, MAX);
    for (const q of list) {
      const i = head; head = (head + 1) % MAX;
      a.position.setXYZ(i, ...q.p); a.velocity.setXYZ(i, ...q.v); a.tint.setXYZ(i, q.c.r * 2.9, q.c.g * 2.9, q.c.b * 2.9);
      a.life.setXYZW(i, q.t, q.d, q.s, q.lag ?? 0); a.kind.setXY(i, q.k ?? 0, q.g ?? 0.9);
    }
    const first = Math.min(count, MAX - from);
    Object.values(a).forEach((v) => {
      v.addUpdateRange(from * v.itemSize, first * v.itemSize);
      if (count > first) v.addUpdateRange(0, (count - first) * v.itemSize);
      v.needsUpdate = true;
    });
  }

  function burst(p, { colors = pick(PALETTE), power = 1, type = pick(['peony', 'peony', 'willow', 'ring', 'double']) } = {}) {
    const [c1, c2] = colors.map((c) => new Color(c)), out = [], n = type === 'ring' ? 90 : 170, tilt = Math.random() * 1.2 - 0.6;
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, th = Math.random() * 6.283, q = Math.sqrt(1 - u * u);
      let v = [q * Math.cos(th), u, q * Math.sin(th)], sp = 8.6 * power * (0.86 + Math.random() * 0.18), c = c1;
      if (type === 'ring') { const w = (i / n) * 6.283; v = [Math.cos(w), Math.sin(w) * Math.sin(tilt), Math.sin(w) * Math.cos(tilt) + Math.sin(w) * 0.4]; c = i % 2 ? c1 : c2; }
      if (type === 'double' && i % 3 === 0) { sp *= 0.5; c = c2; }
      if (type === 'willow') { c = i % 4 ? new Color('#ffb648') : new Color('#ffe2a0'); sp *= 0.92; }
      const d = (type === 'willow' ? 3.3 : 2.0) * (0.8 + Math.random() * 0.4);
      for (let k = 0; k < TRAIL; k++) out.push({ p, v: v.map((x) => x * sp), c, t: time, d, s: type === 'willow' ? 6.2 : 7.6, lag: k * (type === 'willow' ? 0.075 : 0.042), g: type === 'willow' ? 2.3 : 1.5 });
    }
    write(out);
    flash.add(tmp.set(colors[0]).multiplyScalar(0.55 * power));
  }

  // A pinch of sparks shed by the climbing star
  function spark(p, spread) {
    const r = () => (Math.random() - 0.5) * spread;
    write(Array.from({ length: 7 }, (_, i) => ({ p, v: [r(), r(), r()], c: new Color(i % 2 ? '#ffb648' : '#fff0c8'), t: time, d: 0.7 + Math.random() * 0.9, s: 2 + Math.random() * 2.4, g: 1.6 })));
  }

  function rocket(from, to, seconds, onBurst) {
    const out = [], c = new Color('#ffbf66'), v = to.map((x, i) => x - from[i]);
    for (let k = 0; k < 26; k++) out.push({ p: from, v, c, t: time, d: seconds, s: 3.6 - k * 0.1, lag: k * 0.016, k: 2 });
    write(out);
    return { at: time + seconds, run: () => onBurst(to) };
  }

  // Spells text with sparks: they fly out from the middle, hang, then rain down.
  function spell(text, center, width, seconds) {
    const W = 420, H = 150, cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = cv.getContext('2d', { willReadFrequently: true });
    x.font = 'italic 800 142px "Bodoni Moda", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
    x.fillText(text, W / 2, H / 2 + 8, W - 10);
    const data = x.getImageData(0, 0, W, H).data, spots = [];
    for (let py = 0; py < H; py += 3) for (let px = 0; px < W; px += 3) if (data[(py * W + px) * 4 + 3] > 120) spots.push([px + Math.random() * 2.4, py + Math.random() * 2.4]);
    const s = width / W, gold = new Color('#ffb437'), pale = new Color('#ffe7a8');
    write(spots.flatMap(([px, py]) => [0, 1].map((k) => ({
      p: center, v: [(px - W / 2) * s, (H / 2 - py) * s, (Math.random() - 0.5) * 0.4], c: Math.random() < 0.3 ? pale : gold,
      t: time + Math.random() * 0.12, d: seconds * (0.9 + Math.random() * 0.2), s: 5, lag: k * 0.03, k: 1, g: 1.6,
    }))));
    flash.add(tmp.set('#ffc060').multiplyScalar(0.9));
  }

  return {
    points, flash, burst, spark, rocket, spell,
    update(t, dt, px) {
      time = t; m.uniforms.uTime.value = t; m.uniforms.uPx.value = px;
      flash.multiplyScalar(Math.exp(-dt * 2.6));
    },
  };
}
