// Piezas comunes de las escenas 3D: pistas de cobre, corriente, etiquetas y selección con el puntero
import * as THREE from 'three';
import { tipHide, tipShow } from './tooltip.js';

/* Pista de cobre: un tramo recto por cada par de puntos */
export function cu3(parent, pts, w, y, material) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (l < 0.01) continue;
    const o = new THREE.Mesh(new THREE.BoxGeometry(l + w, 0.012, w), material);
    o.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2);
    o.rotation.y = -Math.atan2(dz, dx);
    parent.add(o);
  }
}

/* Corriente en 3D: esferas que recorren las pistas de cobre, despacio y en el sentido de la corriente.
   Devuelve una función que las coloca para un instante dado; cd(condición) dice si por la pista pasa corriente. */
export function netFlow(scene, nets, y) {
  const COLOR = { a: 0xff9800, h: 0xff5252, s: 0x69d27a, g: 0x42a5f5, r: 0xdfe6ea };
  const materials = {};
  const items = nets.map(n => {
    const pts = n[0], len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = len[len.length - 1], count = Math.max(1, Math.round(L / 1.2));
    const m = materials[n[2]] || (materials[n[2]] = new THREE.MeshStandardMaterial({ color: COLOR[n[2]], emissive: COLOR[n[2]], emissiveIntensity: 0.8 }));
    const balls = [];
    for (let j = 0; j < count; j++) {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), m);
      o.visible = false;
      scene.add(o);
      balls.push(o);
    }
    return { n, pts, len, L, balls };
  });
  return (time, cd) => items.forEach(it => {
    const on = it.L > 0 && !!cd(it.n[5]);
    it.balls.forEach((ball, j) => {
      ball.visible = on;
      if (!on) return;
      const d = (time * 0.45 + j * it.L / it.balls.length) % it.L;
      let i = 1;
      while (i < it.len.length - 1 && it.len[i] < d) i++;
      const a = it.pts[i - 1], b = it.pts[i], f = (d - it.len[i - 1]) / ((it.len[i] - it.len[i - 1]) || 1);
      ball.position.set(a[0] + (b[0] - a[0]) * f, y, a[1] + (b[1] - a[1]) * f);
    });
  });
}

function sprite(canvas, parent, y, w, h) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthTest: false }));
  s.scale.set(w, h, 1);
  s.position.set(0, y, 0);
  parent.add(s);
  return s;
}

function labelCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

/* Número de orden en el recorrido de la corriente */
export function numLabel(n, parent, y) {
  const [c, g] = labelCanvas(64, 64);
  g.fillStyle = '#ffd54f';
  g.beginPath();
  g.arc(32, 32, 30, 0, 7);
  g.fill();
  g.font = 'bold ' + (n > 9 ? 32 : 38) + 'px monospace';
  g.fillStyle = '#111';
  g.textAlign = 'center';
  g.fillText(String(n), 32, n > 9 ? 43 : 45);
  return sprite(c, parent, y, 0.42, 0.42);
}

/* Designador del componente */
export function refLabel(text, parent, y) {
  const [c, g] = labelCanvas(160, 56);
  g.fillStyle = 'rgba(16,24,28,0.82)';
  g.fillRect(0, 0, 160, 56);
  g.font = 'bold 30px monospace';
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.fillText(String(text).slice(0, 8), 80, 39);
  return sprite(c, parent, y, 1, 0.35);
}

/* Rótulo de una zona de la placa */
export function zoneLabel(text, color, x, z, width, scene) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px sans-serif';
  g.fillStyle = color;
  g.textAlign = 'center';
  g.fillText(text, 256, 44);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
  s.scale.set(width, width / 8, 1);
  s.position.set(x, 0.5, z);
  scene.add(s);
}

/* Componente visible bajo el puntero: devuelve su userData, o null */
export function pick(e, el, camera, scene, ray) {
  const r = el.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
  for (const hit of ray.intersectObjects(scene.children, true)) {
    let o = hit.object, visible = true;
    for (let q = o; q; q = q.parent) if (!q.visible) visible = false;
    if (!visible) continue;
    while (o && !(o.userData && o.userData.key)) o = o.parent;
    if (o) return o.userData;
  }
  return null;
}

/* Etiqueta emergente al pasar por encima de un componente */
export function hover(el, camera, scene, ray) {
  el.addEventListener('pointermove', e => {
    if (e.buttons) { tipHide(); return; }
    const u = pick(e, el, camera, scene, ray);
    if (u) {
      tipShow(e, (u.ref ? u.ref + ' · ' : '') + u.name, u.pr || '');
      el.style.cursor = 'pointer';
    } else {
      tipHide();
      el.style.cursor = 'grab';
    }
  });
  el.addEventListener('pointerleave', tipHide);
  el.addEventListener('pointerdown', tipHide);
}
