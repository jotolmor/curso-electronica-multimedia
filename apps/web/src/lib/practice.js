// Texto de la práctica 18 de una placa real, pintado desde su documento (campo practice: datos, sin HTML). Los
// textos van siempre como texto; los enlaces, solo https. Sin practice, el nombre de la placa y su laboratorio.
import { lang, t } from './i18n.js';

const tx = o => (o ? (lang === 'en' && o.en) || o.es : '');

function el(tag, props = {}, ...children) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children.filter(c => c != null && c !== ''));
  return e;
}

/* Id del elemento donde se monta el laboratorio de la placa */
export const labId = doc => doc.practice?.blocks.find(b => b.kind === 'lab')?.id ?? 'lab-' + doc.id;

function block(b, doc) {
  switch (b.kind) {
    case 'paragraph': return el('p', b.small ? { className: 'small' } : {}, tx(b.text));
    case 'table': return el('div', { className: 'tw' }, el('table', {},
      el('tr', {}, ...b.head.map(h => el('th', {}, tx(h)))),
      ...b.rows.map(r => el('tr', {}, ...r.map(c => el('td', {}, tx(c)))))));
    case 'warning': return el('div', { className: 'warn' }, b.title && el('b', {}, tx(b.title)), b.title && ' ', tx(b.text));
    case 'tip': return el('div', { className: 'tip' }, tx(b.text));
    case 'lab': return el('div', { className: 'sim', id: labId(doc) });
    case 'sources': {
      const links = b.links.filter(l => /^https:\/\//.test(l.url)).map(l => el('a', { href: l.url, rel: 'noopener' }, tx(l.text)));
      const list = links.flatMap((a, i) => (i === 0 ? [a] : [i === links.length - 1 ? t(' y ') : ', ', a]));
      return el('p', { className: 'small' }, t('Fuentes consultadas:'), ' ', ...list, '.', b.note && ' ' + tx(b.note));
    }
    default: return null;
  }
}

/* Los elementos de la práctica de una placa, empezando por su título */
export function practiceOf(doc) {
  const p = doc.practice ?? { title: doc.ficha.name, blocks: [{ kind: 'lab' }] };
  return [el('h3', {}, tx(p.title)), ...p.blocks.map(b => block(b, doc)).filter(Boolean)];
}
