import {
  AdditiveBlending, BufferGeometry, Color, ConeGeometry, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, Points, Quaternion, ShaderMaterial, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, createRandom, fbm, smoothstep } from '../lib/random.js';
import { createBuilder, glowMaterial } from './builder.js';
import { createClockTower, TOWER } from './clocktower.js';

const WALLS = ['#8b5a4a', '#a8705a', '#6d5866', '#94705c', '#7a4f52', '#b08564', '#5d5f7c', '#8d6a72', '#a65e4b', '#c09a76'];
const SNOW = '#dbe6ff', SNOW_SHADE = '#a9bbea', TIMBER = '#33232b';
const WARM = [[3.6, 1.35, 0.3], [3.3, 1.5, 0.45], [3.8, 1.05, 0.2], [3.0, 1.55, 0.62]];

export function groundY(x, z) {
  const t = clamp((-z - 9) / 66);
  return -4.9 + 11.5 * Math.pow(t, 1.15) + (fbm(x * 0.12, z * 0.12) - 0.5) * 1.5 * (1 - t * 0.4) + Math.abs(x) * 0.018;
}

function addHouse(walls, glass, lights, r, x, z, near) {
  const w = r.range(1.7, 2.7), d = r.range(1.9, 2.8), h = r.range(1.3, near ? 2.1 : 2.6), peak = r.range(1.1, 1.9);
  const yaw = r.pick([0, 0, Math.PI / 2, 0.35, -0.4, 0.8]) + r.range(-0.15, 0.15);
  const m = new Matrix4().compose(new Vector3(x, groundY(x, z) - 0.25, z), new Quaternion().setFromEuler(new Euler(0, yaw, 0)), new Vector3(1, 1, 1));
  const col = new Color(r.pick(WALLS)).multiplyScalar(r.range(0.75, 1.1));
  const wall = col.toArray(), glowBottom = [wall[0] * 0.95, wall[1] * 0.5, wall[2] * 0.2];
  const X = w / 2, Z = d / 2;
  walls.box([-X, 0, -Z], [X, h, Z], m, wall, { glowBottom });
  walls.tri([-X, h, Z], [X, h, Z], [0, h + peak, Z], m, wall);
  walls.tri([X, h, -Z], [-X, h, -Z], [0, h + peak, -Z], m, wall);
  // Two roof slabs under a thick layer of snow
  const o = 0.24, k = 0.17, drop = (peak / X) * o;
  for (const s of [-1, 1]) {
    const eave = [s * (X + o), h - drop], ridge = [0, h + peak];
    const front = Z + o, back = -Z - o;
    const p = (q, zz, up) => [q[0], q[1] + up, zz];
    const face = s > 0
      ? [p(eave, front, k), p(eave, back, k), p(ridge, back, k), p(ridge, front, k)]
      : [p(eave, back, k), p(eave, front, k), p(ridge, front, k), p(ridge, back, k)];
    walls.quad(...face, m, SNOW_SHADE, { top: SNOW });
    const edge = s > 0
      ? [p(eave, front, -0.05), p(eave, front, k), p(ridge, front, k), p(ridge, front, -0.05)]
      : [p(ridge, front, -0.05), p(ridge, front, k), p(eave, front, k), p(eave, front, -0.05)];
    walls.quad(edge[0], edge[1], edge[2], edge[3], m, SNOW);
    walls.quad(...(s > 0 ? [p(eave, front, -0.06), p(eave, back, -0.06), p(eave, back, k), p(eave, front, k)]
      : [p(eave, back, -0.06), p(eave, front, -0.06), p(eave, front, k), p(eave, back, k)]), m, SNOW);
    if (near && r.next() < 0.7) {
      for (let i = 0; i <= 9; i++) {
        const t = i / 9, sag = Math.sin(t * Math.PI * 3) * 0.04;
        lights.push(new Vector3(eave[0] * (1 - t), eave[1] + (ridge[1] - eave[1]) * t - 0.1 + sag, front + 0.05).applyMatrix4(m));
      }
    }
  }
  const cx = X * r.pick([-0.45, 0.45]), cy = h + peak * 0.45, cz = r.range(-0.5, 0.4) * Z;
  walls.box([cx - 0.17, cy, cz - 0.17], [cx + 0.17, h + peak + 0.35, cz + 0.17], m, '#6a3f3d');
  walls.box([cx - 0.21, h + peak + 0.35, cz - 0.21], [cx + 0.21, h + peak + 0.47, cz + 0.21], m, SNOW);

  const pane = (px, py, face) => {
    if (r.next() < 0.12) return;
    const c = r.pick(WARM).map((v) => v * r.range(0.55, 1.25)), a = 0.17, b = 0.24, g = 0.02;
    const at = (u, v, out) => (face === 'z' ? [px + u, py + v, Z + out] : face === 'x' ? [X + out, py + v, px - u] : [-X - out, py + v, px + u]);
    const q = (u0, v0, u1, v1, out) => [at(u0, v0, out), at(u1, v0, out), at(u1, v1, out), at(u0, v1, out)];
    walls.quad(...q(-a - 0.05, -b - 0.05, a + 0.05, b + 0.05, g), m, TIMBER);
    glass.quad(...q(-a, -b, a, b, g * 2), m, c.map((v) => v * 0.75), { top: c });
    if (near) {
      walls.quad(...q(-0.018, -b, 0.018, b, g * 3), m, TIMBER);
      walls.quad(...q(-a, 0.03, a, 0.066, g * 3), m, TIMBER);
      walls.quad(...q(-a - 0.09, -b - 0.12, a + 0.09, -b - 0.05, g * 4), m, SNOW);
    }
  };
  const cols = w > 2.2 ? [-0.31, 0, 0.31] : [-0.25, 0.25], rows = h > 1.8 ? [0.62, 1.42] : [0.72];
  rows.forEach((py) => {
    cols.forEach((u) => pane(u * w, py, 'z'));
    [-0.26, 0.26].forEach((u) => { pane(u * d, py, 'x'); pane(u * d, py, '-x'); });
  });
  pane(0, h + peak * 0.34, 'z');
}

function pineGeometry() {
  const layers = [], dark = new Color('#16323c'), snow = new Color('#d9e6ff'), c = new Color();
  for (let i = 0; i < 6; i++) {
    const t = i / 5, radius = 1.05 * (1 - t * 0.78), height = 1.25 - t * 0.42;
    const cone = new ConeGeometry(radius, height, 18, 3, true).toNonIndexed();
    const p = cone.attributes.position, colors = [];
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v), y = p.getY(v), z = p.getZ(v), a = Math.atan2(z, x);
      const low = 0.5 - y / height, wave = Math.cos(a * 9 + i * 1.7);
      const s = 1 + low * 0.16 * wave;
      p.setXYZ(v, x * s, y - low * low * 0.16 * (1 + wave), z * s);
      c.copy(snow).lerp(dark, smoothstep(0.66, 0.98, low + wave * 0.12));
      colors.push(c.r, c.g, c.b);
    }
    cone.setAttribute('color', new Float32BufferAttribute(colors, 3));
    cone.translate(0, 0.75 + i * 0.52, 0);
    cone.computeVertexNormals();
    layers.push(cone);
  }
  return mergeGeometries(layers);
}

function createTrees(r) {
  const spots = [];
  const add = (x, z, s) => spots.push([x, z, s]);
  [[-7.2, -5.5, 1.3], [-9.6, -7, 1.65], [-5.3, -8, 1.05], [-12.4, -6, 1.5], [6.9, -6, 1.2], [8.9, -7.5, 1.7], [11.4, -6.5, 1.35], [5.2, -9, 1.0], [14.2, -8, 1.8], [-15.5, -8, 1.8], [-3.6, -9.6, 0.85]].forEach((t) => add(...t));
  for (let i = 0; i < 70; i++) { const z = r.range(-60, -13); add(r.range(-1, 1) * (12 - z * 0.75), z, r.range(0.7, 1.15)); }
  for (let i = 0; i < 260; i++) { const z = r.range(-84, -68); add(r.range(-85, 85), z, r.range(1.1, 2.3)); }
  const mesh = new InstancedMesh(pineGeometry(), new MeshLambertMaterial({ vertexColors: true }), spots.length), o = new Object3D();
  spots.forEach(([x, z, s], i) => {
    o.position.set(x, groundY(x, z) - 0.3, z);
    o.rotation.y = r.next() * 6;
    o.scale.set(s, s * r.range(0.95, 1.2), s);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  mesh.frustumCulled = false;
  return mesh;
}

// One pine wears a spiral of fairy lights.
function treeLights(lights, x, z, s) {
  for (let i = 0; i < 120; i++) {
    const t = i / 120, a = t * Math.PI * 2 * 8, rad = 1.0 * (1 - t) * s + 0.05;
    lights.push(new Vector3(x + Math.cos(a) * rad, groundY(x, z) + (0.55 + t * 3.35) * s, z + Math.sin(a) * rad));
  }
}

function createLights(list) {
  const r = createRandom(31), g = new BufferGeometry(), seed = [];
  g.setAttribute('position', new Float32BufferAttribute(list.flatMap((v) => [v.x, v.y, v.z]), 3));
  list.forEach(() => seed.push(r.next()));
  g.setAttribute('seed', new Float32BufferAttribute(seed, 1));
  const material = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uGlow: { value: 1 } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute float seed; varying float vA; uniform float uTime,uPx;
      void main(){ vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(64./-v.z,1.6,7.)*uPx; vA=.55+.45*sin(uTime*(1.+seed*2.)+seed*50.); }`,
    fragmentShader: `varying float vA; uniform float uGlow; void main(){ float d=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(vec3(3.2,1.7,.55)*uGlow, vA*pow(max(0.,1.-d),1.6)); }`,
  });
  const p = new Points(g, material);
  p.frustumCulled = false;
  return p;
}

function createGround() {
  const g = new PlaneGeometry(190, 92, 120, 70).rotateX(-Math.PI / 2).translate(0, 0, -50);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  return new Mesh(g, new MeshLambertMaterial({ color: '#8fa3d8', emissive: '#7a3412', emissiveIntensity: 0.75 }));
}

function createMountains() {
  const g = new PlaneGeometry(420, 110, 150, 40).rotateX(-Math.PI / 2).translate(0, 0, -138).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), n = 1 - Math.abs(fbm(x * 0.021 + 3, z * 0.028, 5) * 2 - 1);
    p.setY(i, 1 + Math.pow(n, 2.6) * 25 * smoothstep(-84, -125, z) + 4 + Math.abs(x) * 0.035);
  }
  g.computeVertexNormals();
  const q = g.attributes.normal, colors = [], rock = new Color('#1d2750'), snow = new Color('#c5d3fa'), c = new Color();
  for (let i = 0; i < p.count; i += 3) {
    c.copy(rock).lerp(snow, smoothstep(0.42, 0.78, q.getY(i)) * smoothstep(2, 9, p.getY(i)));
    for (let k = 0; k < 3; k++) colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return new Mesh(g, new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
}

export function createTown() {
  const r = createRandom(2027), group = new Group(), uniforms = { uGlow: { value: 1 } };
  const walls = createBuilder(), glass = createBuilder(), lights = [];
  for (let z = -11.5; z > -66; z -= 2.6 + -z * 0.018) {
    const half = 11 - z * 0.82;
    for (let x = -half + r.next() * 2; x < half; x += r.range(2.7, 3.9)) {
      const px = x + r.range(-0.4, 0.4), pz = z + r.range(-0.9, 0.9);
      if (Math.hypot(px - TOWER.x, pz - TOWER.z) < 3.1) continue;
      addHouse(walls, glass, lights, r, px, pz, z > -26);
    }
  }
  treeLights(lights, -5.3, -8, 1.05);
  const windows = new Mesh(glass.geometry(), new MeshBasicMaterial({ vertexColors: true }));
  const sparkle = createLights(lights), tower = createClockTower(uniforms, groundY(TOWER.x, TOWER.z));
  group.add(createGround(), createMountains(), new Mesh(walls.geometry(), glowMaterial(uniforms)), windows, createTrees(r), sparkle, tower.group);
  return {
    group,
    setClock: tower.setClock,
    // power: 1 = lit town, 0 = every window dark
    update(time, px, power) {
      uniforms.uGlow.value = power;
      windows.material.color.setScalar(0.04 + 0.96 * power);
      sparkle.material.uniforms.uTime.value = time;
      sparkle.material.uniforms.uPx.value = px;
      sparkle.material.uniforms.uGlow.value = power;
      tower.setPower(power);
    },
  };
}
