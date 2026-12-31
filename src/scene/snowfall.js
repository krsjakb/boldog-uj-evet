import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from 'three';
import { createRandom } from '../lib/random.js';

export function createSnowfall(count) {
  const r = createRandom(3), pos = [], seed = [];
  for (let i = 0; i < count; i++) { pos.push(r.range(-1, 1), r.next(), r.next()); seed.push(r.next(), r.next()); }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('seed', new Float32BufferAttribute(seed, 2));
  const m = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 seed; varying float vA; uniform float uTime,uPx;
      void main(){ float depth=pow(position.z,1.4)*34.; vec3 p; p.z=6.4-depth; float w=5.+depth*.75;
        p.x=position.x*w+sin(uTime*(.3+seed.x*.5)+seed.y*30.)*(.35+seed.x*.4)+mod(uTime*.18,1.)*0.;
        p.y=mod(position.y*18.-uTime*(.42+.5*seed.x),18.)-4.5;
        vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((16.+26.*seed.y*seed.y)/-v.z,1.3,13.)*uPx; vA=(.35+.55*seed.y)*smoothstep(1.4,3.6,-v.z); }`,
    fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(.80,.87,1.,vA*smoothstep(1.,.25,d)); }',
  });
  const points = new Points(g, m); points.frustumCulled = false; points.renderOrder = 8;
  return { points, update(time, px) { m.uniforms.uTime.value = time; m.uniforms.uPx.value = px; } };
}
