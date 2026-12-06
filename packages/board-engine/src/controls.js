// Desplazamiento de las placas en las cuatro direcciones: flechas del teclado y botones
import * as THREE from 'three';
import { translator } from './i18n.js';

export const DIR = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
  l: [-1, 0], r: [1, 0], u: [0, 1], d: [0, -1],
};

/* Mueve la cámara y su punto de mira en el plano de la placa */
export function pan3(camera, orbit, sx, sy) {
  const d = camera.position.distanceTo(orbit ? orbit.target : new THREE.Vector3()) * 0.12;
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
  right.y = 0;
  right.normalize();
  const forward = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), right);
  const v = right.multiplyScalar(-sx * d).add(forward.multiplyScalar(-sy * d));
  camera.position.add(v);
  if (orbit) orbit.target.add(v);
}

export function keys3(el, camera, orbit, lang = 'es') {
  const t = translator(lang);
  el.tabIndex = 0;
  el.setAttribute('aria-label', t('Placa en 3D. Usa las flechas del teclado para moverla.'));
  el.addEventListener('keydown', e => {
    const q = DIR[e.key];
    if (!q || e.key.length < 2) return;
    e.preventDefault();
    pan3(camera, orbit, q[0], q[1]);
  });
}

export function btns3(buttons, camera, orbit) {
  for (const b of buttons) {
    b.onclick = () => {
      const q = DIR[b.getAttribute('data-p3')];
      pan3(camera, orbit, q[0], q[1]);
    };
  }
}
