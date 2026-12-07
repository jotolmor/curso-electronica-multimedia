// Texto de la práctica 18 de una placa real, pintado desde su documento (campo practice: datos, sin HTML). Los
// textos van siempre como texto; los enlaces, solo https. Sin practice, el nombre de la placa y su laboratorio.
import { lang, t } from './i18n.js';

const tx = o => (o ? (lang === 'en' && o.en) || o.es : '');

function el(tag, props = {}, ...children) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children.filter(c => c != null && c !== ''));
  return e;
}

/* Id del elemento donde se monta el laboratorio de la placa: el del documento si empieza por «lab» y está libre; si
   no, uno propio. taken: los ya dados a otras placas que todavía no están en la página. */
function labId(doc, taken) {
  const wanted = doc.practice?.blocks.find(b => b.kind === 'lab')?.id;
  const free = id => !taken.has(id) && !document.getElementById(id);
  let id = wanted?.startsWith('lab') && free(wanted) ? wanted : 'lab-' + doc.id;
  for (let n = 2; !free(id); n++) id = `lab-${doc.id}-${n}`;
  taken.add(id);
  return id;
}

function block(b, lab) {
  switch (b.kind) {
    case 'paragraph': return el('p', b.small ? { className: 'small' } : {}, tx(b.text));
    case 'table': return el('div', { className: 'tw' }, el('table', {},
      el('tr', {}, ...b.head.map(h => el('th', {}, tx(h)))),
      ...b.rows.map(r => el('tr', {}, ...r.map(c => el('td', {}, tx(c)))))));
    case 'warning': return el('div', { className: 'warn' }, b.title && el('b', {}, tx(b.title)), b.title && ' ', tx(b.text));
    case 'tip': return el('div', { className: 'tip' }, tx(b.text));
    case 'lab': return lab;
    case 'sources': {
      const links = b.links.filter(l => /^https:\/\//.test(l.url)).map(l => el('a', { href: l.url, rel: 'noopener' }, tx(l.text)));
      const list = links.flatMap((a, i) => (i === 0 ? [a] : [i === links.length - 1 ? t(' y ') : ', ', a]));
      return el('p', { className: 'small' }, t('Fuentes consultadas:'), ' ', ...list, '.', b.note && ' ' + tx(b.note));
    }
    default: return null;
  }
}

/* La práctica de una placa: { nodes, empezando por su título; lab, el elemento donde montar el laboratorio } */
export function practiceOf(doc, taken) {
  const p = doc.practice ?? { title: doc.ficha.name, blocks: [{ kind: 'lab' }] };
  const lab = el('div', { className: 'sim', id: labId(doc, taken) });
  return { nodes: [el('h3', {}, tx(p.title)), ...p.blocks.map(b => block(b, lab)).filter(Boolean)], lab };
}
