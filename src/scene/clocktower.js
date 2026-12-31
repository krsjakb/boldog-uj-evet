import { BoxGeometry, CanvasTexture, CircleGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, SRGBColorSpace } from 'three';
import { createBuilder, glowMaterial } from './builder.js';

export const TOWER = { x: 3.7, z: -21 };
const STONE = '#c98f62', TRIM = '#efc793', DARK = '#26305a', SNOW = '#dbe6ff';

function faceTexture() {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  x.translate(S / 2, S / 2);
  const g = x.createRadialGradient(0, 0, 20, 0, 0, S / 2);
  g.addColorStop(0, '#fff6d8'); g.addColorStop(0.75, '#ffe0a0'); g.addColorStop(1, '#e9a950');
  x.fillStyle = '#2a1a16'; x.beginPath(); x.arc(0, 0, S * 0.495, 0, 7); x.fill();
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, S * 0.45, 0, 7); x.fill();
  x.strokeStyle = '#4a2c18'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, S * 0.305, 0, 7); x.stroke();
  x.fillStyle = '#2a1712'; x.font = `700 ${S * 0.105}px Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
    x.save(); x.rotate((i * Math.PI) / 6); x.fillText(n, 0, -S * 0.375); x.restore();
  });
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function createClockTower(uniforms, baseY) {
  const b = createBuilder(), glass = createBuilder(), m = new Matrix4(), W = 1.15;
  const lit = { glowBottom: [0.5, 0.2, 0.06], glowTop: [0.13, 0.05, 0.02] };
  b.box([-W, 0, -W], [W, 7.6, W], m, STONE, lit);
  [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => {
    const x = sx * W, z = sz * W;
    b.box([x - 0.16, 0, z - 0.16], [x + 0.16, 7.7, z + 0.16], m, TRIM, lit);
    const p = new Matrix4().makeTranslation(x * 1.03, 8.0, z * 1.03);
    b.box([-0.2, 0, -0.2], [0.2, 0.55, 0.2], p, TRIM);
    b.pyramid(0.26, 0.55, 1.35, p, DARK);
  }));
  [[2.6, 0.16], [4.9, 0.16], [7.6, 0.32]].forEach(([y, o]) => {
    b.box([-W - o, y, -W - o], [W + o, y + 0.2, W + o], m, TRIM, { roof: SNOW, glowBottom: [0.2, 0.08, 0.03], glowTop: [0.12, 0.05, 0.02] });
    b.box([-W - o + 0.02, y + 0.2, -W - o + 0.02], [W + o - 0.02, y + 0.27, W + o - 0.02], m, SNOW);
  });
  // Belfry and spire
  b.pyramid(W + 0.24, 7.87, 9.0, m, DARK, 0.62);
  b.box([-0.58, 9.0, -0.58], [0.58, 9.95, 0.58], m, TRIM);
  b.box([-0.72, 9.95, -0.72], [0.72, 10.07, 0.72], m, SNOW);
  b.pyramid(0.78, 10.07, 12.3, m, DARK);
  b.pyramid(0.5, 10.95, 12.36, m, SNOW);
  b.box([-0.03, 12.2, -0.03], [0.03, 13.1, 0.03], m, TRIM);
  const warm = [2.8, 1.35, 0.4], hot = [3.4, 1.8, 0.6];
  const pane = (x, y, w, h, z) => {
    b.quad([x - w - 0.07, y - 0.07, z + 0.01], [x + w + 0.07, y - 0.07, z + 0.01], [x + w + 0.07, y + h + 0.07, z + 0.01], [x - w - 0.07, y + h + 0.07, z + 0.01], m, '#4a2a22');
    glass.quad([x - w, y, z + 0.02], [x + w, y, z + 0.02], [x + w, y + h, z + 0.02], [x - w, y + h, z + 0.02], m, warm, { top: hot });
    glass.tri([x - w, y + h, z + 0.02], [x + w, y + h, z + 0.02], [x, y + h + w * 1.3, z + 0.02], m, hot);
  };
  [-0.55, 0, 0.55].forEach((x) => { pane(x, 3.3, 0.15, 0.95, W); pane(x, 1.0, 0.15, 0.95, W); });
  [-0.3, 0, 0.3].forEach((x) => pane(x, 9.2, 0.09, 0.5, 0.58));

  const group = new Group(), face = new Mesh(new CircleGeometry(1.0, 48), new MeshBasicMaterial({ map: faceTexture() }));
  face.position.set(0, 6.28, W + 0.06);
  const panes = new Mesh(glass.geometry(), new MeshBasicMaterial({ vertexColors: true }));
  const ink = new MeshBasicMaterial({ color: '#20100c' });
  const hand = (w, l) => {
    const h = new Mesh(new BoxGeometry(w, l, 0.03).translate(0, l * 0.42, 0), ink);
    h.position.set(0, 6.28, W + 0.1);
    return h;
  };
  const hour = hand(0.1, 0.52), minute = hand(0.065, 0.84);
  group.add(new Mesh(b.geometry(), glowMaterial(uniforms)), panes, face, hour, minute);
  group.position.set(TOWER.x, baseY - 1.2, TOWER.z);
  group.rotation.y = -0.12;
  group.scale.setScalar(0.92);
  return {
    group,
    // minutes before midnight
    setClock(left) {
      minute.rotation.z = (left / 60) * Math.PI * 2;
      hour.rotation.z = (left / 720) * Math.PI * 2;
    },
    setPower(p) {
      face.material.color.setScalar(0.06 + 1.25 * p);
      panes.material.color.setScalar(0.04 + 0.96 * p);
    },
  };
}
