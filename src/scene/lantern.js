import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, LatheGeometry,
  Mesh, MeshStandardMaterial, PlaneGeometry, PointLight, ShaderMaterial, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { noise } from '../lib/random.js';

// Glow that always faces the camera.
export function createHalo(color, size, power = 2.2) {
  const m = new ShaderMaterial({
    uniforms: { uColor: { value: new Color(color) }, uA: { value: 1 }, uS: { value: size }, uP: { value: power } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec2 vU; uniform float uS; void main(){ vU=uv*2.-1.; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*uS; gl_Position=projectionMatrix*c; }',
    fragmentShader: 'varying vec2 vU; uniform vec3 uColor; uniform float uA,uP; void main(){ float d=max(0.,1.-length(vU)); gl_FragColor=vec4(uColor*uA*pow(d,uP),1.); }',
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), m);
  mesh.frustumCulled = false;
  return mesh;
}

function squareRoof(profile, seg, edgeWave = 0) {
  const pos = [], idx = [];
  profile.forEach(([r, y], j) => {
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const k = 1 / Math.pow(Math.pow(Math.abs(c), 14) + Math.pow(Math.abs(s), 14), 1 / 14);
      const w = j === 0 ? edgeWave * (noise(c * 4 + 9, s * 4 + 9) - 0.4) : 0;
      pos.push(c * k * (r + w), y - w * 0.8, s * k * (r + w));
    }
  });
  for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + seg + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function candleTexture() {
  const c = Object.assign(document.createElement('canvas'), { width: 4, height: 128 }), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#ffd27a'); g.addColorStop(0.3, '#e58a35'); g.addColorStop(1, '#4a1c0c');
  x.fillStyle = g; x.fillRect(0, 0, 4, 128);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

function createFlame() {
  const m = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLife: { value: 1 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*vec2(.34,.62); gl_Position=projectionMatrix*c; }',
    fragmentShader: `varying vec2 vU; uniform float uTime,uLife;
      void main(){ float y=vU.y/max(.05,uLife), x=(vU.x-.5)*2.;
        x+=(sin(uTime*7.+y*5.)*.10+sin(uTime*12.7+y*9.)*.05)*y*y;
        float w=.62*sqrt(max(0.,sin(3.14159*pow(clamp(y,0.,1.),.62))))*(1.-y*.55);
        float d=1.-abs(x)/max(w,.001), a=smoothstep(0.,.55,d)*step(y,1.)*smoothstep(0.,.08,y);
        vec3 c=mix(vec3(2.2,.62,.08),vec3(3.4,2.3,.85),smoothstep(.2,.9,d)); c=mix(vec3(.25,.45,1.6),c,smoothstep(.05,.24,y));
        gl_FragColor=vec4(c*a*uLife,1.); }`,
  });
  return new Mesh(new PlaneGeometry(1, 1).translate(0, 0.5, 0), m);
}

function createStar() {
  const pts = [], idx = [], R = 0.52, q = 0.23, T = 0.17;
  pts.push(0, 0, T, 0, 0, -T);
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? q : R; pts.push(Math.cos(a) * r, Math.sin(a) * r, 0); }
  for (let i = 0; i < 10; i++) { const a = 2 + i, b = 2 + ((i + 1) % 10); idx.push(0, a, b, 1, b, a); }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pts, 3)); g.setIndex(idx);
  const flat = g.toNonIndexed(); flat.computeVertexNormals();
  const mesh = new Mesh(flat, new MeshStandardMaterial({ color: '#ffbe3d', metalness: 0.9, roughness: 0.2, emissive: '#ff8a10', emissiveIntensity: 0.5, envMapIntensity: 5.2 }));
  const group = new Group(), halo = createHalo('#ff9d33', 3.1, 2.6);
  halo.material.uniforms.uA.value = 0.85;
  group.add(halo, mesh);
  return { group, mesh, halo };
}

export function createLantern() {
  const group = new Group();
  const red = new MeshStandardMaterial({ color: '#b3161b', roughness: 0.32, metalness: 0.35, envMapIntensity: 1.1 });
  const brass = new MeshStandardMaterial({ color: '#d9a14a', roughness: 0.26, metalness: 1, envMapIntensity: 1.4 });
  const snow = new MeshStandardMaterial({ color: '#e4ecff', roughness: 0.85, envMapIntensity: 0.6 });
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; group.add(m); return m; };
  add(new RoundedBoxGeometry(1.24, 0.13, 1.24, 3, 0.035), red, 0, 0.065);
  add(new RoundedBoxGeometry(1.1, 0.05, 1.1, 2, 0.02), brass, 0, 0.15);
  add(new RoundedBoxGeometry(1.02, 0.13, 1.02, 3, 0.03), red, 0, 0.23);
  const P = 0.43;
  for (const x of [-P, P]) for (const z of [-P, P]) {
    add(new RoundedBoxGeometry(0.095, 1.16, 0.095, 2, 0.02), red, x, 0.86, z);
    add(new SphereGeometry(0.052, 16, 12), brass, x * 1.31, 0.17, z * 1.31);
  }
  for (const s of [-1, 1]) for (const y of [0.36, 1.36]) {
    add(new RoundedBoxGeometry(0.86, 0.035, 0.03, 1, 0.01), brass, 0, y, s * P);
    add(new RoundedBoxGeometry(0.03, 0.035, 0.86, 1, 0.01), brass, s * P, y, 0);
  }
  add(new RoundedBoxGeometry(1.06, 0.1, 1.06, 2, 0.025), red, 0, 1.46);
  add(new RoundedBoxGeometry(1.2, 0.045, 1.2, 2, 0.02), brass, 0, 1.525);
  const profile = [[0.68, 1.54], [0.62, 1.62], [0.47, 1.74], [0.32, 1.88], [0.21, 2.02], [0.14, 2.14], [0.1, 2.2]];
  add(squareRoof(profile, 72), red);
  add(squareRoof([[0.53, 1.735], [0.46, 1.79], [0.32, 1.925], [0.2, 2.065], [0.12, 2.19], [0.0, 2.24]], 96, 0.13), snow);
  add(new CylinderGeometry(0.045, 0.085, 0.13, 20), brass, 0, 2.27);
  add(new TorusGeometry(0.075, 0.02, 10, 28), brass, 0, 2.34).rotation.y = 0.5;
  const pane = new MeshStandardMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.07, roughness: 0.05, metalness: 0.2, envMapIntensity: 3, side: DoubleSide, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const g = new Mesh(new PlaneGeometry(0.78, 1.0), pane), a = (i * Math.PI) / 2;
    g.position.set(Math.sin(a) * 0.425, 0.86, Math.cos(a) * 0.425); g.rotation.y = a; group.add(g);
  }
  const wax = new MeshStandardMaterial({ color: '#c9a06a', roughness: 0.6, emissive: '#ffffff', emissiveMap: candleTexture(), emissiveIntensity: 0.85 });
  const candle = new LatheGeometry([[0, 0], [0.225, 0], [0.225, 0.52], [0.215, 0.565], [0.185, 0.575], [0.15, 0.535], [0, 0.52]].map(([a, b]) => new Vector2(a, b)), 40);
  add(candle, wax, 0, 0.3);
  add(new CylinderGeometry(0.009, 0.011, 0.09, 6), new MeshStandardMaterial({ color: '#1a1010' }), 0, 0.86);
  const flame = createFlame(); flame.position.y = 0.86; flame.renderOrder = 3; group.add(flame);
  const halo = createHalo('#ff7a22', 3.0, 2.4); halo.position.y = 1.02; halo.renderOrder = 4; group.add(halo);
  const light = new PointLight('#ff9648', 9, 12, 1.9); light.position.y = 1.12; group.add(light);

  const star = createStar();
  star.group.position.y = 2.36 + 0.47;
  return {
    group, star,
    // life: 1 = burning, 0 = blown out
    update(time, life) {
      const f = 0.9 + 0.1 * Math.sin(time * 9.1) * Math.sin(time * 5.3) + 0.05 * Math.sin(time * 23);
      flame.material.uniforms.uTime.value = time;
      flame.material.uniforms.uLife.value = life;
      flame.visible = life > 0.02;
      halo.material.uniforms.uA.value = 0.27 * f * life;
      light.intensity = 9 * f * life;
      wax.emissiveIntensity = 0.02 + 0.95 * f * life;
      star.mesh.rotation.y = Math.sin(time * 0.9) * 0.5;
      star.halo.material.uniforms.uA.value = 0.62 + 0.18 * Math.sin(time * 2.1);
    },
  };
}
