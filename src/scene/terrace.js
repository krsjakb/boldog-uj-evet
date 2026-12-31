import { CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, createRandom, fbm, smoothstep } from '../lib/random.js';

function woodTextures() {
  const W = 1024, H = 256, r = createRandom(9), make = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
  const color = make(), bump = make(), c = color.getContext('2d'), b = bump.getContext('2d');
  c.fillStyle = '#6b2f22'; c.fillRect(0, 0, W, H);
  b.fillStyle = '#999'; b.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {
    const y = r.next() * H, amp = r.range(1, 7), ph = r.next() * 9, dark = r.next() < 0.62, a = r.range(0.05, 0.3), lw = r.range(0.5, 2.6);
    [[c, dark ? `rgba(38,12,10,${a})` : `rgba(196,108,70,${a * 0.55})`], [b, dark ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.5})`]].forEach(([x, s]) => {
      x.strokeStyle = s; x.lineWidth = lw; x.beginPath();
      for (let u = 0; u <= W; u += 32) x.lineTo(u, y + Math.sin(u * 0.0061 + ph) * amp + Math.sin(u * 0.021 + ph * 2) * amp * 0.25);
      x.stroke();
    });
  }
  for (let i = 0; i < 5; i++) {
    const x = r.next() * W, y = r.next() * H;
    for (let k = 9; k > 0; k--) { c.strokeStyle = `rgba(30,9,8,${0.1 + 0.04 * (9 - k)})`; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y, k * 4.2, k * 1.9, 0, 0, 7); c.stroke(); }
  }
  const wrap = (cv) => { const t = new CanvasTexture(cv); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t; };
  const map = wrap(color); map.colorSpace = SRGBColorSpace;
  return { map, bumpMap: wrap(bump) };
}

function snowMaterial() {
  const material = new MeshStandardMaterial({ color: '#d3defb', roughness: 0.82, envMapIntensity: 0.55 });
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; float sh(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec3 gp = vW*46.; vec3 gi = floor(gp); float gs = sh(gi);
      float tw = pow(max(0., sin(gs*90. + dot(cameraPosition, vec3(3.,5.,4.))*(2.+gs*4.))), 24.);
      float near = smoothstep(16., 4., length(cameraPosition - vW));
      totalEmissiveRadiance += vec3(.75,.85,1.)*step(.987, gs)*tw*near*1.5*smoothstep(.5,.1,length(fract(gp)-.5));`);
  };
  return material;
}

// A plank deck with snow drifted around it; the far edge drops toward the valley.
export function createTerrace() {
  const group = new Group(), r = createRandom(12), wood = woodTextures();
  for (let i = 0; i < 13; i++) {
    const depth = 0.74, z = 8.2 - i * (depth + 0.035);
    const g = new RoundedBoxGeometry(9.4, 0.16, depth, 2, 0.022), uv = g.attributes.uv, off = r.next(), pos = g.attributes.position;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, pos.getX(k) / 5 + off, pos.getZ(k) / 1.5 + off * 3);
    const tone = r.range(0.72, 1.06);
    const plank = new Mesh(g, new MeshStandardMaterial({ ...wood, bumpScale: 1.6, roughness: 0.62, envMapIntensity: 0.55 }));
    plank.material.color.setScalar(tone);
    plank.position.set(r.range(-0.06, 0.06), -0.08 + r.range(-0.006, 0.006), z);
    plank.receiveShadow = true;
    group.add(plank);
  }
  const g = new PlaneGeometry(34, 16, 230, 130).rotateX(-Math.PI / 2).translate(0, 0, 0.2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), n = fbm(x * 0.9 + 4, z * 0.9, 4) - 0.5, soft = fbm(x * 0.28, z * 0.28 + 8, 3) - 0.5;
    const half = 2.35 + (z - 1.2) * 0.42;
    const side = Math.abs(x) - half + n * 1.5, back = 0.75 - z + n * 0.9;
    const out = Math.max(side, back);
    const drift = smoothstep(-0.08, 1.15, out) * 0.46 + smoothstep(0.6, 4.5, out) * 0.5;
    const fall = smoothstep(-1.2, -7.6, z) * 3.6;
    p.setY(i, -0.1 + drift + soft * 0.75 * clamp(out * 0.6) + n * 0.10 * clamp(out * 2) - fall);
  }
  g.computeVertexNormals();
  const snow = new Mesh(g, snowMaterial());
  snow.receiveShadow = true;
  group.add(snow);
  return group;
}
