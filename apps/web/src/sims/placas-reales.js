// Placas reales de la práctica 18: las de src/placas-reales, las publicadas en la API (GET /catalog y /boards/:slug)
// y, en «npm run dev» y «npm run build:privado», las de private-boards (vite.config.js). Cada una trae su texto de práctica como datos; se
// pinta en lugar del aviso «No hay placas reales…» y se monta su laboratorio. Sin placas, la lección queda igual.
import REAL from 'virtual:placas-reales';
import { createLab } from '@curso/board-engine';
import { api, API } from '../lib/api.js';
import { onRepairOf } from '../lib/attempts.js';
import { lang, t } from '../lib/i18n.js';
import { $ } from '../lib/page.js';
import { practiceOf } from '../lib/practice.js';

async function boards() {
  const list = REAL.map(doc => ({ doc }));
  if (API) {
    let catalog = null;
    try {
      catalog = await api('GET', '/catalog');
    } catch { /* sin API, solo las de esta copia */ }
    for (const { slug, version } of catalog?.placas ?? []) {
      let doc;
      try {
        doc = await api('GET', `/boards/${encodeURIComponent(slug)}`);
      } catch (error) {
        console.error(error);
        continue; // las demás placas se cargan igual
      }
      const i = list.findIndex(b => b.doc.id === doc.id);
      list.splice(i < 0 ? list.length : i, i < 0 ? 0 : 1, { doc, version }); // la de la API manda
    }
  }
  return list;
}

export default async function placasReales() {
  const list = await boards();
  if (!list.length) return null;
  const section = $('modelos');
  section.querySelector('[data-placas]')?.remove(); // si un intento anterior falló a medias
  const box = Object.assign(document.createElement('div'), { className: 'placas' });
  box.dataset.placas = '';
  const taken = new Set();
  const labs = list.flatMap(b => {
    try {
      const { nodes, lab } = practiceOf(b.doc, taken);
      box.append(...nodes);
      return [{ ...b, lab }];
    } catch (error) {
      console.error(error);
      return [];
    }
  });
  // En lugar del aviso «No hay placas reales disponibles en esta copia.», antes del pie de la lección
  const gap = section.querySelector(':scope > p');
  if (gap) gap.replaceWith(box);
  else section.querySelector(':scope > .foot').before(box);
  const ticks = labs.flatMap(({ doc, version, lab }) => {
    try {
      return [createLab(lab, doc, { lang, onRepair: onRepairOf(doc, version) }).tick];
    } catch (error) {
      console.error(error);
      lab.replaceChildren(Object.assign(document.createElement('p'), { className: 'msg ko', textContent: t('No se pudo cargar el motor 3D en este navegador.') }));
      return [];
    }
  });
  const broken = new Set();
  return () => ticks.forEach(tick => {
    try {
      tick();
    } catch (error) {
      if (!broken.has(tick)) console.error(error);
      broken.add(tick);
    }
  });
}
