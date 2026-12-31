import {
  AdditiveBlending, BackSide, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group,
  Mesh, PlaneGeometry, MeshBasicMaterial, Points, ShaderMaterial, SphereGeometry, SRGBColorSpace,
} from 'three';
import { createRandom } from '../lib/random.js';

export const HORIZON = new Color('#33407c');

const skyFragment = /* glsl */ `
  varying vec3 vDir; uniform float uTime; uniform vec3 uFlash; uniform vec3 uHorizon;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){
    vec3 d = normalize(vDir); float y = max(d.y, 0.);
    vec3 zenith = vec3(.0022,.0040,.0135), mid = vec3(.0065,.0165,.066);
    vec3 c = mix(uHorizon, mid, smoothstep(0., .26, y));
    c = mix(c, zenith, smoothstep(.16, .62, y));
    float town = exp(-pow(d.x*1.5, 2.)) * exp(-y*13.);
    c += vec3(.46,.185,.095) * town * .8;
    // Northern light: two slow curtains, brightest along their lower edge.
    float a = atan(d.x, -d.z);
    for (int i=0;i<2;i++){
      float k=float(i);
      float w = n(vec2(a*2.2+k*7., uTime*.03+k*3.))*.16 + n(vec2(a*6.+k*2., uTime*.05))*.04;
      float e = y - (.17 + k*.075 + w);
      float curtain = smoothstep(-.012,.02,e)*exp(-e*(9.-k*2.));
      float rays = .45+.55*n(vec2(a*34.+k*11.+w*20., uTime*.12+y*1.5));
      float span = smoothstep(.15,.6,n(vec2(a*1.6+k*5.+3., uTime*.02+k)));
      c += mix(vec3(.012,.16,.12), vec3(.09,.035,.17), clamp(e*4.5,0.,1.))*curtain*rays*span*.62;
    }
    c += uFlash * (.10 + .25*exp(-y*4.));
    gl_FragColor = vec4(c + (h(gl_FragCoord.xy)-.5)*.0016, 1.);
  }`;

function createStars() {
  const r = createRandom(77);
  const position = [], seed = [];
  for (let i = 0; i < 900; i++) {
    const a = r.range(-1.9, 1.9), y = Math.pow(r.next(), 0.8) * 0.95 + 0.05, R = 300;
    const q = Math.sqrt(1 - Math.min(0.98, y * y));
    position.push(Math.sin(a) * q * R, y * R, -Math.cos(a) * q * R);
    seed.push(r.next(), Math.pow(r.next(), 7));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('seed', new Float32BufferAttribute(seed, 2));
  const material = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec2 seed; varying float vA; uniform float uTime, uPx;
      void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize = (1.5 + 3.8*seed.y)*uPx;
        vA = (.28+.9*seed.y)*(.72+.28*sin(uTime*(.7+seed.x*2.4)+seed.x*40.)); }`,
    fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.;
      gl_FragColor = vec4(vec3(.82,.90,1.)*1.3, vA*smoothstep(1.,.1,d)); }`,
  });
  const points = new Points(g, material);
  points.frustumCulled = false;
  return points;
}

function createMoon() {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d'), r = createRandom(5);
  const halo = x.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S * 0.5);
  halo.addColorStop(0, 'rgba(190,212,255,.42)'); halo.addColorStop(0.35, 'rgba(130,160,235,.13)'); halo.addColorStop(1, 'rgba(90,120,210,0)');
  x.fillStyle = halo; x.fillRect(0, 0, S, S);
  x.save(); x.beginPath(); x.arc(S / 2, S / 2, S * 0.13, 0, 7); x.clip();
  const disc = x.createRadialGradient(S * 0.46, S * 0.45, 0, S / 2, S / 2, S * 0.14);
  disc.addColorStop(0, '#fffdf2'); disc.addColorStop(0.75, '#e6ebf6'); disc.addColorStop(1, '#a9b8da');
  x.fillStyle = disc; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) {
    x.fillStyle = `rgba(120,135,175,${r.range(0.05, 0.17)})`;
    x.beginPath(); x.ellipse(r.range(0.38, 0.62) * S, r.range(0.38, 0.62) * S, r.range(3, 20), r.range(3, 14), r.next() * 3, 0, 7); x.fill();
  }
  x.restore();
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace;
  const moon = new Mesh(new PlaneGeometry(19, 19), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }));
  moon.material.color.setScalar(1.5);
  moon.position.set(-24, 46, -150);
  return moon;
}

export function createSky() {
  const uniforms = { uTime: { value: 0 }, uFlash: { value: new Color(0, 0, 0) }, uHorizon: { value: HORIZON } };
  const dome = new Mesh(new SphereGeometry(380, 40, 24), new ShaderMaterial({
    uniforms, side: BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: skyFragment,
  }));
  dome.renderOrder = -10;
  const stars = createStars(), moon = createMoon(), group = new Group();
  stars.renderOrder = -9; moon.renderOrder = -8;
  group.add(dome, stars, moon);
  return {
    group,
    // Keep the moon beside the title, never behind it.
    frame(aspect) { moon.position.x = -Math.min(24 + Math.max(0, aspect - 0.6) * 46, 86); moon.position.y = aspect < 0.8 ? 51 : 46; },
    update(time, flash, px) {
      uniforms.uTime.value = time;
      uniforms.uFlash.value.copy(flash);
      stars.material.uniforms.uTime.value = time;
      stars.material.uniforms.uPx.value = px;
    },
  };
}
