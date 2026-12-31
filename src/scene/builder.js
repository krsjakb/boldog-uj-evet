import { BufferGeometry, Color, Float32BufferAttribute, MeshLambertMaterial, Vector3 } from 'three';

const NO_GLOW = [0, 0, 0];
const asColor = (c) => (Array.isArray(c) ? c : new Color(c).toArray());

// Collects many small shapes into one vertex-coloured mesh. Every vertex can also
// carry a "glow": light it gives off by itself, used for lamplit walls.
export function createBuilder() {
  const position = [], normal = [], color = [], glow = [];
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3(), e = new Vector3();

  function tri(p, q, r, m, cols, glows) {
    a.set(...p).applyMatrix4(m); b.set(...q).applyMatrix4(m); c.set(...r).applyMatrix4(m);
    n.subVectors(b, a).cross(e.subVectors(c, a)).normalize();
    [a, b, c].forEach((v, i) => {
      position.push(v.x, v.y, v.z);
      normal.push(n.x, n.y, n.z);
      color.push(...cols[i]);
      glow.push(...glows[i]);
    });
  }

  // Corners run counter-clockwise from the bottom left, seen from outside.
  function quad(p, q, r, s, m, bottom, { top = bottom, glowBottom = NO_GLOW, glowTop = NO_GLOW } = {}) {
    const lo = asColor(bottom), hi = asColor(top);
    tri(p, q, r, m, [lo, lo, hi], [glowBottom, glowBottom, glowTop]);
    tri(p, r, s, m, [lo, hi, hi], [glowBottom, glowTop, glowTop]);
  }

  function box([x0, y0, z0], [x1, y1, z1], m, col, opts) {
    const roof = opts?.roof ?? col;
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], m, col, opts);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], m, col, opts);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], m, col, opts);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], m, col, opts);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], m, roof);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], m, col);
  }

  function pyramid(half, y0, y1, m, col, topHalf = 0) {
    const lo = [[-half, y0, half], [half, y0, half], [half, y0, -half], [-half, y0, -half]];
    const hi = [[-topHalf, y1, topHalf], [topHalf, y1, topHalf], [topHalf, y1, -topHalf], [-topHalf, y1, -topHalf]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(lo[i], lo[j], hi[j], hi[i], m, col);
    }
  }

  function geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
    g.setAttribute('color', new Float32BufferAttribute(color, 3));
    g.setAttribute('glow', new Float32BufferAttribute(glow, 3));
    return g;
  }

  return { tri: (p, q, r, m, col, g = NO_GLOW) => { const k = asColor(col); tri(p, q, r, m, [k, k, k], [g, g, g]); }, quad, box, pyramid, geometry };
}

export function glowMaterial(uniforms, options = {}) {
  const material = new MeshLambertMaterial({ vertexColors: true, ...options });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = uniforms.uGlow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 glow; varying vec3 vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlow; uniform float uGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * uGlow;');
  };
  return material;
}
