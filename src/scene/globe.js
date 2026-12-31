import {
  AdditiveBlending, BackSide, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, LatheGeometry,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector2, Vector3,
} from 'three';
import { createRandom, noise } from '../lib/random.js';
import { createBuilder, glowMaterial } from './builder.js';
import { createHalo } from './lantern.js';

const R = 0.88, CENTER = 1.2;
const lathe = (pts, seg = 72) => new LatheGeometry(pts.map(([a, b]) => new Vector2(a, b)), seg);

function plateTexture() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 160 }), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, '#f3cf86'); g.addColorStop(0.5, '#c08a3a'); g.addColorStop(1, '#8a5a20');
  x.fillStyle = g; x.fillRect(0, 0, 512, 160);
  x.strokeStyle = '#5d3a12'; x.lineWidth = 5; x.strokeRect(14, 14, 484, 132);
  x.font = 'italic 700 112px "Bodoni Moda", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#ffe9b8'; x.fillText('2027', 256, 88); x.fillStyle = '#4a2a0c'; x.fillText('2027', 256, 85);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function createCottage(uniforms) {
  const b = createBuilder(), g = createBuilder(), m = new Matrix4(), snow = '#e8efff', lit = { glowBottom: [0.5, 0.13, 0.05], glowTop: [0.08, 0.02, 0.01] };
  b.box([-0.25, 0, -0.2], [0.25, 0.27, 0.2], m, '#a5382f', lit);
  b.tri([-0.25, 0.27, 0.2], [0.25, 0.27, 0.2], [0, 0.5, 0.2], m, '#a5382f', [0.06, 0.015, 0.01]);
  b.tri([0.25, 0.27, -0.2], [-0.25, 0.27, -0.2], [0, 0.5, -0.2], m, '#a5382f');
  for (const s of [-1, 1]) {
    const e = [s * 0.33, 0.2], t = [0, 0.505], k = 0.055, F = 0.27;
    const p = (q, z, u) => [q[0], q[1] + u, z];
    b.quad(...(s > 0 ? [p(e, F, k), p(e, -F, k), p(t, -F, k), p(t, F, k)] : [p(e, -F, k), p(e, F, k), p(t, F, k), p(t, -F, k)]), m, '#c9d7fa', { top: snow });
    b.quad(...(s > 0 ? [p(e, F, 0), p(e, F, k), p(t, F, k), p(t, F, 0)].map((v, i, a) => a[[0, 1, 2, 3][i]]) : [p(t, F, 0), p(t, F, k), p(e, F, k), p(e, F, 0)]), m, snow);
    b.quad(...(s > 0 ? [p(e, F, 0), p(e, -F, 0), p(e, -F, k), p(e, F, k)] : [p(e, -F, 0), p(e, F, 0), p(e, F, k), p(e, -F, k)]), m, snow);
  }
  b.box([0.09, 0.36, -0.07], [0.17, 0.6, 0.01], m, '#7c3a33');
  b.box([0.075, 0.6, -0.085], [0.185, 0.635, 0.025], m, snow);
  b.box([-0.055, 0, 0.2], [0.055, 0.17, 0.212], m, '#4a231a');
  const hot = [4.2, 2.2, 0.8], warm = [3.6, 1.5, 0.4];
  const pane = (x, y, w, h) => {
    b.box([x - w - 0.014, y - 0.014, 0.2], [x + w + 0.014, y + h + 0.014, 0.206], m, '#f0dcc0');
    g.quad([x - w, y, 0.208], [x + w, y, 0.208], [x + w, y + h, 0.208], [x - w, y + h, 0.208], m, warm, { top: hot });
    b.box([x - 0.005, y, 0.209], [x + 0.005, y + h, 0.212], m, '#5a2c20');
    b.box([x - w, y + h * 0.5 - 0.005, 0.209], [x + w, y + h * 0.5 + 0.005, 0.212], m, '#5a2c20');
  };
  pane(-0.155, 0.08, 0.045, 0.1); pane(0.155, 0.08, 0.045, 0.1); pane(0, 0.3, 0.035, 0.075);
  const group = new Group(), glass = new Mesh(g.geometry(), new MeshBasicMaterial({ vertexColors: true }));
  group.add(new Mesh(b.geometry(), glowMaterial(uniforms)), glass);
  return { group, glass };
}

function createFlurry() {
  const r = createRandom(8), pos = [], seed = [];
  for (let i = 0; i < 420; i++) {
    const v = new Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1));
    if (v.length() > 1) { i--; continue; }
    pos.push(v.x, v.y, v.z); seed.push(r.next());
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('seed', new Float32BufferAttribute(seed, 1));
  const m = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uStir: { value: 0.25 }, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute float seed; varying float vA; uniform float uTime,uStir,uPx;
      void main(){ vec3 p=position; float a=uTime*(.25+uStir*1.6)*(.6+seed*.8); float c=cos(a),s=sin(a); p.xz=mat2(c,-s,s,c)*p.xz;
        p.y=mod(p.y+1.-uTime*(.07+.08*seed)*(1.-uStir*.6)+sin(uTime*1.7+seed*30.)*.12*uStir,2.)-1.;
        float lim=sqrt(max(0.,1.-p.y*p.y)); float l=length(p.xz); p.xz*=min(1.,lim/max(l,.001)); p*=${(R * 0.9).toFixed(3)};
        vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=(10.+16.*seed)/-v.z*uPx;
        vA=smoothstep(-.42,-.2,p.y)*(.4+.6*seed); }`,
    fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.85,.93,1.)*1.2,vA*smoothstep(1.,.2,d)); }',
  });
  return new Points(g, m);
}

function createGlass() {
  const uniforms = { uA: { value: 1 } }, geo = new SphereGeometry(R, 64, 48);
  const vertexShader = 'varying vec3 vN,vV; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-v.xyz); gl_Position=projectionMatrix*v; }';
  const back = new Mesh(geo, new ShaderMaterial({
    side: BackSide, transparent: true, depthWrite: false, vertexShader,
    fragmentShader: 'varying vec3 vN,vV; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(mix(vec3(.020,.045,.13),vec3(.05,.11,.28),f), .62); }',
  }));
  const front = new Mesh(geo, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader,
    fragmentShader: `varying vec3 vN,vV; uniform float uA;
      float soft(vec2 p, vec2 c, vec2 s, float r){ vec2 q=abs(p-c)-s; return smoothstep(r,-r,length(max(q,0.))+min(max(q.x,q.y),0.)); }
      void main(){ vec3 n=normalize(vN); float nv=clamp(dot(n,normalize(vV)),0.,1.), f=pow(1.-nv,3.2);
        vec3 c=vec3(.30,.52,1.15)*f*1.15;
        c+=vec3(1.5,.55,.16)*pow(1.-nv,2.4)*smoothstep(.1,.95,-n.x)*.75*smoothstep(-.9,.2,-n.y+.4);
        float a=atan(n.y,n.x), r=length(n.xy);
        float arc=smoothstep(.10,.0,abs(r-.80))*smoothstep(.52,.10,abs(a-2.25)); c+=vec3(.85,.95,1.15)*arc*.85;
        c+=vec3(.9,.97,1.1)*soft(mat2(.88,.47,-.47,.88)*n.xy, vec2(.40,.56), vec2(.045,.028), .03)*.9;
        c+=vec3(.5,.7,1.2)*smoothstep(.05,.0,abs(r-.90))*smoothstep(.6,.1,abs(a+.75))*.5;
        gl_FragColor=vec4(c*uA,1.); }`,
  }));
  back.renderOrder = 1; front.renderOrder = 6;
  return { back, front };
}

export function createGlobe() {
  const group = new Group(), uniforms = { uGlow: { value: 1 } };
  const brass = new MeshStandardMaterial({ color: '#d29a45', metalness: 1, roughness: 0.24, envMapIntensity: 1.5 });
  const red = new MeshStandardMaterial({ color: '#8f1218', metalness: 0.25, roughness: 0.28, envMapIntensity: 1.1 });
  const solid = (g, m) => { const o = new Mesh(g, m); o.castShadow = true; group.add(o); return o; };
  solid(lathe([[0, 0], [0.96, 0], [1.0, 0.03], [1.0, 0.09], [0.96, 0.12], [0.9, 0.13]]), brass);
  solid(lathe([[0.91, 0.12], [0.93, 0.18], [0.88, 0.27], [0.8, 0.38], [0.76, 0.43]]), red);
  solid(lathe([[0.77, 0.41], [0.81, 0.44], [0.81, 0.49], [0.77, 0.52], [0.7, 0.53]]), brass);
  const plate = new Mesh(new CylinderGeometry(0.862, 0.955, 0.2, 24, 1, true, -0.34, 0.68), new MeshStandardMaterial({ map: plateTexture(), metalness: 0.55, roughness: 0.35, envMapIntensity: 1.2 }));
  plate.position.y = 0.262; plate.rotation.y = -0.1; group.add(plate);

  const bulbs = new Group();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, b = new Mesh(new SphereGeometry(0.026, 12, 8), new MeshBasicMaterial({ color: '#ffffff' }));
    b.position.set(Math.cos(a) * 0.985, 0.135, Math.sin(a) * 0.985); bulbs.add(b);
  }
  group.add(bulbs);

  const inside = new Group(); inside.position.y = CENTER; group.add(inside);
  const mound = new SphereGeometry(R * 0.965, 48, 24, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38), cap = new CylinderGeometry(0.001, R * 0.895, 0.13, 48, 6);
  const p = cap.attributes.position;
  for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, -0.355 + 0.12 * Math.cos(Math.min(1, d / 0.85) * 1.57) + (noise(p.getX(i) * 6 + 5, p.getZ(i) * 6) - 0.5) * 0.05); }
  cap.computeVertexNormals();
  const snow = new MeshStandardMaterial({ color: '#dfe8ff', roughness: 0.85, emissive: '#22305c', emissiveIntensity: 0.6 });
  inside.add(new Mesh(mound, snow), new Mesh(cap, snow));
  const cottage = createCottage(uniforms); cottage.group.position.set(0.02, -0.27, 0.05); cottage.group.rotation.y = -0.22; cottage.group.scale.setScalar(1.18); inside.add(cottage.group);
  const trees = [[-0.46, 0.05, 0.92], [0.5, -0.02, 1.0], [-0.26, -0.4, 1.12], [0.34, -0.42, 0.95], [-0.62, -0.18, 0.62], [0.42, 0.36, 0.5]];
  const cone = new InstancedMesh(new ConeGeometry(0.15, 0.26, 14), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), trees.length * 6), mx = new Matrix4();
  trees.forEach(([x, z, s], t) => { for (let k = 0; k < 3; k++) for (const top of [0, 1]) {
    const w = (1 - k * 0.24) * s * (top ? 0.86 : 1), i = t * 6 + k * 2 + top;
    mx.makeScale(w, s * (top ? 0.86 : 1), w).setPosition(x, -0.2 + (0.05 + k * 0.155 + top * 0.034) * s, z);
    cone.setMatrixAt(i, mx); cone.setColorAt(i, new Color(top ? '#e6eeff' : '#1c4a45'));
  } });
  inside.add(cone);
  const flurry = createFlurry(); flurry.renderOrder = 5;
  const warm = createHalo('#ff8a35', 1.35, 2); warm.position.set(0.02, -0.12, 0.32); warm.renderOrder = 4;
  const { back, front } = createGlass();
  inside.add(back, flurry, warm, front);
  return {
    group, center: CENTER, radius: R,
    update(time, px, { stir, power }) {
      flurry.material.uniforms.uTime.value = time;
      flurry.material.uniforms.uStir.value = stir;
      flurry.material.uniforms.uPx.value = px;
      uniforms.uGlow.value = power;
      cottage.glass.material.color.setScalar(0.03 + 0.97 * power);
      warm.material.uniforms.uA.value = 0.3 * power;
      bulbs.children.forEach((b, i) => b.material.color.setRGB(4, 1.9, 0.5).multiplyScalar((0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(time * 2.2 + i * 2.1), 2)) * power + 0.03));
    },
  };
}
