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

/* Ajusta el 3D al ancho w. Con el dedo la vista no pasa del 70 % del alto de la pantalla, porque arrastrar sobre ella
   gira la placa y no desplaza la página; y en un móvil es más alta, abriendo la cámara para no recortar la placa. */
export function size3(renderer, camera, w) {
  let h = Math.round(w * 0.6);
  if (window.matchMedia('(pointer: coarse)').matches) {
    h = Math.min(Math.round(w * (w < 500 ? 0.9 : 0.6)), Math.round(window.innerHeight * 0.7));
    camera.aspect = w / h;
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(22.5)) * Math.max(1, 5 / 3 / camera.aspect)));
    camera.updateProjectionMatrix();
  }
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = w + 'px';
  renderer.domElement.style.height = h + 'px';
}

export function btns3(buttons, camera, orbit) {
  for (const b of buttons) {
    b.onclick = () => {
      const q = DIR[b.getAttribute('data-p3')];
      pan3(camera, orbit, q[0], q[1]);
    };
  }
}
