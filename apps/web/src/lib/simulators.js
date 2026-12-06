// Pone en marcha los simuladores de una lección la primera vez que se muestra y anima solo los de la lección visible.
// Al salir de la lección se conservan como estaban.
import { t } from './i18n.js';
import { $ } from './page.js';
import { LABS, SIMS } from '../sims/index.js';

const started = new Map(); // lección → funciones que dibujan un fotograma
let visible;

/* Mientras se descargan los laboratorios, la lección lleva aria-busy */
async function startLabs(id, ticks) {
  const { boxes, load } = LABS[id], section = $(id);
  boxes.forEach(box => $(box).querySelector('[data-error]')?.remove());
  section.setAttribute('aria-busy', 'true');
  try {
    const tick = (await load()).default();
    if (tick) ticks.push(tick);
  } catch (error) {
    console.error(error);
    started.delete(id); // se vuelve a intentar la próxima vez que se abra la lección
    for (const box of boxes) {
      if ($(box).childElementCount) continue;
      const p = document.createElement('p');
      p.className = 'msg ko';
      p.dataset.error = '';
      p.textContent = t('No se pudo cargar el motor 3D en este navegador.');
      $(box).append(p);
    }
  }
  section.removeAttribute('aria-busy');
}

export function showSimulators(id) {
  visible = id;
  if (started.has(id)) return;
  const ticks = (SIMS[id] || []).map(start => start()).filter(Boolean);
  started.set(id, ticks);
  if (LABS[id]?.boxes.length) startLabs(id, ticks);
}

export function animate() {
  started.get(visible)?.forEach(tick => tick());
  requestAnimationFrame(animate);
}
