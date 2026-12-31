import {
  ACESFilmicToneMapping, BackSide, Color, DirectionalLight, FogExp2, Group, HalfFloatType, HemisphereLight, Mesh, MeshBasicMaterial, PCFSoftShadowMap,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, SphereGeometry, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createFireworks } from './fireworks.js';
import { createGlobe } from './globe.js';
import { createLantern } from './lantern.js';
import { createSky, HORIZON } from './sky.js';
import { createSnowfall } from './snowfall.js';
import { createTerrace } from './terrace.js';
import { createTown } from './town.js';

const PROPS_Z = 2.6;
const grade = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uDim: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uTime,uDim;
    void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; vec2 q=vUv-.5; c*=1.-dot(q,q)*.72;
      float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*91.,vec2(12.9898,78.233)))*43758.5453)-.5; c+=g*.018;
      gl_FragColor=vec4(c*uDim,1.); }`,
};

// Metal and glass need something to reflect: a cold sky, one soft window, warm lights below.
function createEnvironment(renderer) {
  const s = new Scene(), add = (color, k, w, h, p) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k), side: 2 }));
    m.position.set(...p); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new Mesh(new SphereGeometry(20, 24, 16), new MeshBasicMaterial({ color: '#16204a', side: BackSide })));
  add('#9dbcff', 7, 5, 7, [-9, 8, 6]); add('#6f8cff', 3, 3, 9, [11, 5, -3]); add('#ff9a4a', 5, 9, 1.6, [2, -2.5, 9]);
  add('#ffb866', 4, 14, 1.2, [0, 0.4, -12]); add('#cfdcff', 1.6, 18, 18, [0, -9, 0]);
  const gen = new PMREMGenerator(renderer), map = gen.fromScene(s, 0.02).texture;
  gen.dispose();
  return map;
}

function stages(aspect, gx) {
  const tall = aspect < 0.8, far = aspect < 0.44 ? 14.6 : 13;
  return {
    intro: { pos: [0, 2.95, far], look: [0, 2.42, 0], rate: 1.2 },
    countdown: { pos: [0, 2.8, far + 0.4], look: [0, 3.5, 0], rate: 1.1 },
    globe: { pos: [gx - 0.35, 1.9, PROPS_Z + (tall ? 6.4 : 4.9)], look: [gx - (tall ? 0.05 : 0.35), 1.32, PROPS_Z], rate: 1.25 },
    peer: { pos: [gx - 0.04, 1.3, PROPS_Z + (tall ? 2.75 : 2.05)], look: [gx, 1.17, PROPS_Z], rate: 0.85 },
    finale: { pos: [0, 2.6, far + 0.6], look: [0, 5.7, 0], rate: 1.6 },
  };
}

export function createScene(canvas, { reducedMotion }) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new Scene(), camera = new PerspectiveCamera(44, 1, 0.1, 600);
  scene.fog = new FogExp2(HORIZON.clone().multiplyScalar(0.58), 0.0098);
  scene.environment = createEnvironment(renderer);
  scene.environmentIntensity = 0.36;
  const hemi = new HemisphereLight('#6d8cff', '#4a2320', 0.42);
  const key = new DirectionalLight('#a8c2ff', 1.5); key.position.set(-6, 9, 9);
  const rim = new DirectionalLight('#8fb4ff', 1.35); rim.position.set(-5, 7, -10);
  const boom = new DirectionalLight('#ffffff', 0); boom.position.set(1, 9, -5);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 });
  const sky = createSky(), town = createTown(), lantern = createLantern(), globe = createGlobe(), fireworks = createFireworks();
  const snow = createSnowfall(700), props = new Group();
  props.add(lantern.group, globe.group, lantern.star.group);
  scene.add(sky.group, town.group, createTerrace(), props, snow.points, fireworks.points, hemi, key, rim, boom);

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.5, 0.7, 0.9), finish = new ShaderPass(grade);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(finish);

  let width = 1, height = 1, ratio = 1, quality = 1, stage = 'intro', views = stages(1, 1), running = false, raf = 0, last = 0, time = 0, frames = 0, spent = 0;
  let clock = 5, clockGoal = 5, show = 0, nextRocket = 0, pending = [], star = null, onFrame = () => {};
  const now = { power: 1, candle: 1, stir: 0.25, dim: 1, globe: 1 }, goal = { ...now }, speed = { power: 3, candle: 6, stir: 1.5, dim: 4, globe: 4 };
  const pos = new Vector3(), look = new Vector3(), v = new Vector3(), pointer = new Vector2(), sway = new Vector2(), starHome = new Vector3(), glowInSky = new Color();

  function resize() {
    width = canvas.clientWidth || innerWidth; height = canvas.clientHeight || innerHeight;
    ratio = Math.min(devicePixelRatio || 1, 2) * quality;
    const aspect = width / height, gap = aspect < 0.8 ? 0.9 : 1.2;
    lantern.group.position.set(-gap, 0, PROPS_Z); lantern.group.rotation.y = 0.32;
    globe.group.position.set(gap, 0, PROPS_Z + 0.1);
    starHome.set(-gap, lantern.star.group.position.y, PROPS_Z);
    if (!star) lantern.star.group.position.set(-gap, 2.83, PROPS_Z);
    starHome.y = 2.83;
    views = stages(aspect, gap); sky.frame(aspect);
    camera.aspect = aspect; camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio); renderer.setSize(width, height, false);
    composer.setPixelRatio(ratio); composer.setSize(width, height);
    bloom.setSize(width * ratio * 0.5, height * ratio * 0.5);
    renderer.shadowMap.needsUpdate = true;
  }

  function spreadX() { return Math.min(15, 17 * camera.aspect); }
  function skyShow(dt) {
    if (show && time > nextRocket) {
      const s = spreadX(), x = (Math.random() * 2 - 1) * s, z = -34 - Math.random() * 14, y = (stage === 'finale' ? 9.5 : 10.5) + Math.random() * (stage === 'finale' ? 5 : 7.5);
      pending = [...pending, fireworks.rocket([x * 0.8, -1, z], [x, y, z], 0.85 + Math.random() * 0.35, (p) => { fireworks.burst(p, { power: 0.85 + Math.random() * 0.6 }); listeners.burst?.(); })];
      nextRocket = time + (0.25 + Math.random() * 0.75) / show;
    }
    pending.filter((q) => q.at <= time).forEach((q) => q.run());
    pending = pending.filter((q) => q.at > time);
    if (star) moveStar();
  }
  const listeners = {};

  // The star climbs, hangs over the town through the countdown, then bursts.
  function moveStar() {
    const g = lantern.star.group, t = Math.min(1, (time - star.from) / star.seconds), e = t * t * (3 - 2 * t);
    g.position.set(starHome.x + (star.to[0] - starHome.x) * e, starHome.y + (star.to[1] - starHome.y) * Math.pow(t, 0.8), starHome.z + (star.to[2] - starHome.z) * e);
    g.rotation.y = e * 26; g.scale.setScalar(1 + e * 2.4);
    if (t < 1) fireworks.spark(g.position.toArray(), 0.8 + e * 4);
  }

  function step(dt) {
    time += dt;
    Object.keys(now).forEach((k) => { now[k] += (goal[k] - now[k]) * (1 - Math.exp(-dt * speed[k])); });
    clock += (clockGoal - clock) * (1 - Math.exp(-dt * 6));
    town.setClock(clock);
    skyShow(dt);
    fireworks.update(time, dt, ratio);
    const f = fireworks.flash, lum = Math.min(1.6, Math.max(f.r, f.g, f.b));
    boom.color.copy(f).multiplyScalar(lum > 0.001 ? 1 / Math.max(f.r, f.g, f.b, 0.001) : 0); boom.intensity = lum * 1.7;
    sky.update(time, glowInSky.copy(f).multiplyScalar(0.1), ratio);
    town.update(time, ratio, now.power);
    lantern.update(time, now.candle);
    globe.update(time, ratio, { stir: now.stir, power: now.globe });
    snow.update(time, ratio);
    finish.uniforms.uTime.value = time; finish.uniforms.uDim.value = now.dim;
    const view = views[stage], k = 1 - Math.exp(-dt * view.rate), idle = reducedMotion ? 0 : 1;
    sway.lerp(pointer, 1 - Math.exp(-dt * 2.5));
    pos.lerp(v.set(...view.pos), k); look.lerp(v.set(...view.look), k);
    const near = stage === 'peer' ? 0.12 : stage === 'globe' ? 0.35 : 1;
    camera.position.set(pos.x + (Math.sin(time * 0.23) * 0.16 + sway.x * 0.5) * near * idle, pos.y + (Math.sin(time * 0.31) * 0.06 - sway.y * 0.18) * near * idle, pos.z);
    camera.lookAt(look);
  }

  // Step resolution down on slow phones instead of dropping frames.
  function adapt(ms) {
    frames += 1; if (frames > 30) spent += ms;
    if (frames < 90) return;
    if (spent / 60 > 30 && quality > 0.6) { quality *= 0.8; resize(); }
    frames = 0; spent = 0;
  }

  function frame(t) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const ms = last ? t - last : 16; last = t;
    step(Math.min(0.05, ms / 1000)); composer.render(); onFrame(); adapt(ms);
  }

  function setStage(name, { instant = false } = {}) {
    stage = name;
    if (instant) { pos.set(...views[name].pos); look.set(...views[name].look); }
  }

  resize(); setStage('intro', { instant: true });
  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pointer.set((e.clientX / width) * 2 - 1, (e.clientY / height) * 2 - 1); });
  const start = () => { if (!running) { running = true; last = 0; frames = 0; spent = 0; raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { running = false; cancelAnimationFrame(raf); } else start(); });

  return {
    start, setStage,
    on: (name, fn) => { listeners[name] = fn; },
    onFrame: (fn) => { onFrame = fn; },
    set: (values) => Object.assign(goal, values),
    jump: (values) => { Object.assign(goal, values); Object.assign(now, values); },
    setClock: (minutes, { instant = false } = {}) => { clockGoal = minutes; if (instant) clock = minutes; },
    setShow: (level) => { show = level; nextRocket = time; if (!level) pending = []; },
    launchStar(seconds) { star = { from: time, seconds, to: [0, 14.5, -34] }; },
    burstStar() {
      const p = [0, 14.5, -34];
      star = null; lantern.star.group.visible = false;
      fireworks.burst(p, { power: 1.7, type: 'willow' }); fireworks.burst(p, { power: 1.1, type: 'peony', colors: ['#ffffff', '#ffd27a'] });
    },
    resetStar() { star = null; const g = lantern.star.group; g.visible = true; g.scale.setScalar(1); g.rotation.y = 0; g.position.copy(starHome); },
    spell(text, seconds) { fireworks.spell(text, [0, camera.aspect < 0.8 ? 16.5 : 15.6, -32], Math.min(25, 31 * camera.aspect), seconds); },
    // Screen position and size of the things a visitor can touch
    locate(what) {
      const at = { star: [lantern.star.group.position, 0, 0.62], lantern: [lantern.group.position, 1.0, 0.9], globe: [globe.group.position, 1.1, 1.0] }[what];
      v.copy(at[0]); v.y += at[1];
      const d = v.distanceTo(camera.position); v.project(camera);
      return { x: (v.x * 0.5 + 0.5) * width, y: (0.5 - v.y * 0.5) * height, r: (at[2] / (d * Math.tan((camera.fov * Math.PI) / 360))) * height * 0.5 };
    },
    info: () => ({ quality, ratio, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, gpu: renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? 7937) }),
  };
}
