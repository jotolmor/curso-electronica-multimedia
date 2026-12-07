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
  section.querySelector(':scope > [data-error]')?.remove();
  section.setAttribute('aria-busy', 'true');
  try {
    const tick = await (await load()).default();
    if (tick) ticks.push(tick);
  } catch (error) {
    console.error(error);
    started.delete(id); // se vuelve a intentar la próxima vez que se abra la lección
    const failed = () => {
      const p = document.createElement('p');
      p.className = 'msg ko';
      p.dataset.error = '';
      p.textContent = t('No se pudo cargar el motor 3D en este navegador.');
      return p;
    };
    for (const box of boxes) if (!$(box).childElementCount) $(box).append(failed());
    if (LABS[id].dynamic) section.append(failed()); // sus elementos los crea el módulo, que no llegó a cargarse
  }
  section.removeAttribute('aria-busy');
}

export function showSimulators(id) {
  visible = id;
  if (started.has(id)) return;
  const ticks = (SIMS[id] || []).map(start => start()).filter(Boolean);
  started.set(id, ticks);
  if (LABS[id]?.boxes.length || LABS[id]?.dynamic) startLabs(id, ticks);
}

const broken = new WeakSet(); // fotogramas que ya han fallado: el error se registra una sola vez

export function animate() {
  requestAnimationFrame(animate);
  started.get(visible)?.forEach(tick => {
    try {
      tick();
    } catch (error) {
      if (!broken.has(tick)) console.error(error);
      broken.add(tick);
    }
  });
}
