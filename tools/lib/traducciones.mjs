// Inventario y comprobación de las traducciones al inglés.
// Cada traducción guarda la huella del español del que sale y si está revisada, en i18n/traducciones.json
// (las de las placas privadas, en private-boards/traducciones.json, fuera de git).
// Si el español cambia, la huella deja de coincidir y la traducción queda desactualizada.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '../..');
const PRIVATE = path.join(ROOT, 'private-boards');
export const STATE = { public: 'i18n/traducciones.json', private: 'private-boards/traducciones.json' };

const rel = f => path.relative(ROOT, f).split(path.sep).join('/');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const exists = f => fs.existsSync(path.join(ROOT, f));
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
const list = (dir, re) => (fs.existsSync(path.join(ROOT, dir)) ? fs.readdirSync(path.join(ROOT, dir)).filter(f => re.test(f)).sort() : []);

/* Claves t('…') del código: las llamadas t(), tr(), c.t(), o.t()… con el texto español escrito tal cual */
export function codeKeys(dir) {
  const keys = new Set();
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
    const f = path.join(d, e.name);
    if (e.isDirectory()) return walk(f);
    if (!/\.js$/.test(e.name)) return;
    const src = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of src.matchAll(/(?<![\w$.])(?:[\w$]+\.)?(?:t|tr)\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, "'"));
  });
  walk(path.join(ROOT, dir));
  return keys;
}

/* Textos { es, en } de un documento de placa, en orden */
export function boardTexts(doc) {
  const out = [];
  const walk = o => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    if (typeof o.es === 'string' && Object.keys(o).every(k => k === 'es' || k === 'en')) return out.push(o);
    Object.values(o).forEach(walk);
  };
  walk(doc);
  return out;
}

/* Las traducciones del proyecto: { en, origen, huella del español, problemas, privada } */
export function inventory() {
  const items = [];
  const pair = (es, en, extra = {}) => items.push({
    en, origen: es, huella: hash(read(es)), problemas: exists(en) ? [] : ['falta el archivo'], ...extra,
  });

  // Lecciones y cuestionarios
  for (const f of list('apps/web/src/lessons/es', /\.(html|js)$/)) pair(`apps/web/src/lessons/es/${f}`, `apps/web/src/lessons/en/${f}`);
  for (const f of list('apps/web/src/lessons/en', /\.(html|js)$/)) {
    if (!exists(`apps/web/src/lessons/es/${f}`)) items.push({ en: `apps/web/src/lessons/en/${f}`, origen: '', huella: '', problemas: ['no hay lección española con ese nombre'] });
  }
  // Página e índice
  pair('apps/web/index.html', 'apps/web/en/index.html');
  // Datos de los simuladores: X.en.js sale de X.js
  for (const f of list('apps/web/src/sims', /\.en\.js$/)) pair(`apps/web/src/sims/${f.replace('.en.js', '.js')}`, `apps/web/src/sims/${f}`);

  // Diccionarios de textos del código, con el texto español como clave
  for (const [dir, file] of [['apps/web/src', 'apps/web/src/i18n/en.json'], ['packages/board-engine/src', 'packages/board-engine/src/en.json']]) {
    const keys = codeKeys(dir), dict = exists(file) ? JSON.parse(read(file)) : {};
    const problemas = [];
    const missing = [...keys].filter(k => !(k in dict)), unused = Object.keys(dict).filter(k => !keys.has(k));
    const empty = Object.keys(dict).filter(k => typeof dict[k] !== 'string' || !dict[k]);
    if (missing.length) problemas.push(`sin traducir: ${missing.map(k => `«${k}»`).join(', ')}`);
    if (unused.length) problemas.push(`claves que el código ya no usa: ${unused.map(k => `«${k}»`).join(', ')}`);
    if (empty.length) problemas.push(`traducciones vacías: ${empty.map(k => `«${k}»`).join(', ')}`);
    items.push({ en: file, origen: `textos t() de ${dir}`, huella: hash([...keys].sort().join('\n')), problemas, dict });
  }

  // Placas: el inglés va dentro del propio documento, junto al español
  const board = (file, privada) => {
    const texts = boardTexts(JSON.parse(read(file)));
    const missing = texts.filter(t => !t.en).map(t => `«${t.es}»`);
    items.push({
      en: `${file}#en`, origen: file, huella: hash(texts.map(t => t.es).join('\n')),
      problemas: missing.length ? [`textos sin inglés: ${missing.join(', ')}`] : [], texts, privada,
    });
  };
  for (const f of list('apps/web/src/boards', /\.json$/)) board(`apps/web/src/boards/${f}`, false);
  // Placas reales publicadas, con el texto de su práctica 18 (practice)
  const published = exists('apps/web/src/placas-reales') ? fs.readdirSync(path.join(ROOT, 'apps/web/src/placas-reales')) : [];
  for (const d of published) if (exists(`apps/web/src/placas-reales/${d}/placa.json`)) board(`apps/web/src/placas-reales/${d}/placa.json`, false);

  // Placas privadas, si están en este equipo (las que ya se publican, solo una vez: la publicada)
  if (fs.existsSync(PRIVATE)) {
    for (const d of fs.readdirSync(PRIVATE, { withFileTypes: true })) {
      if (!d.isDirectory() || published.includes(d.name)) continue;
      const dir = rel(path.join(PRIVATE, d.name));
      if (exists(`${dir}/placa.json`)) board(`${dir}/placa.json`, true); // con el texto de su práctica 18 (practice)
    }
  }
  return items;
}

/* Estado guardado: { [en]: { origen, huella, revisada } } */
export function loadState(which) {
  const f = STATE[which];
  return exists(f) ? JSON.parse(read(f)) : {};
}
export function saveState(which, state) {
  const sorted = Object.fromEntries(Object.keys(state).sort().map(k => [k, state[k]]));
  fs.mkdirSync(path.dirname(path.join(ROOT, STATE[which])), { recursive: true });
  fs.writeFileSync(path.join(ROOT, STATE[which]), JSON.stringify(sorted, null, 2) + '\n');
}

/* Glosario: términos que el inglés debe evitar */
export function glossary() {
  const lines = read('i18n/glosario.csv').trim().split('\n').slice(1);
  const rows = lines.map(l => {
    const cells = [];
    l.replace(/("([^"]*)"|[^,]*)(,|$)/g, (m, a, q, sep) => { if (m) cells.push(q ?? a); return ''; });
    return { es: cells[0], en: cells[1], avoid: (cells[2] || '').split(';').map(s => s.trim()).filter(Boolean) };
  });
  return rows;
}

/* Texto visible de un archivo inglés, sin etiquetas, atributos ni código */
function visible(item) {
  if (item.texts) return item.texts.map(t => t.en || '').join('\n');
  if (item.dict) return Object.values(item.dict).join('\n');
  if (!exists(item.en)) return '';
  const src = read(item.en);
  if (/\.js$/.test(item.en)) return [...src.matchAll(/'((?:[^'\\]|\\.)*)'|`([^`]*)`|"((?:[^"\\]|\\.)*)"/g)].map(m => m[1] ?? m[2] ?? m[3]).join('\n');
  // Lo marcado como español (el nombre de una ley, por ejemplo) no cuenta
  return src.replace(/<(\w+)[^>]*\slang="es"[^>]*>[^<]*<\/\1>/g, ' ').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');
}

// Palabras que en un texto inglés delatan español sin traducir
const SPANISH = /(?<![\p{L}\p{N}])(el|los|las|del|que|con|para|una|por|está|están|también|pulsa|tensión|placa|avería|condensador|corriente|lección|sí|según|más|cómo|qué)(?![\p{L}\p{N}])/giu;
// Nombres propios y textos que pueden aparecer tal cual en inglés
const ALLOWED = [/Mundo Técnico/g, /YoReparo/g, /Español/g, /Lección \d+/g, /lang="es"[^>]*>[^<]*/g];

/* Palabras españolas que aparecen en un texto que debería estar en inglés */
export function spanishIn(text) {
  for (const re of ALLOWED) text = text.replace(re, ' ');
  return [...new Set([...text.matchAll(SPANISH)].map(m => m[0].toLowerCase()))];
}

/* Problemas de cada traducción, con el estado guardado. Devuelve [{ en, problemas, desactualizada, revisada }] */
export function check(items = inventory()) {
  const state = { public: loadState('public'), private: loadState('private') };
  const terms = glossary();
  return items.map(item => {
    const problemas = [...item.problemas];
    const saved = state[item.privada ? 'private' : 'public'][item.en];
    if (!saved) problemas.push('sin sellar: falta su huella en ' + STATE[item.privada ? 'private' : 'public']);
    else if (saved.huella !== item.huella) problemas.push('desactualizada: el español ha cambiado desde que se tradujo');
    const text = visible(item), spanish = spanishIn(text);
    if (spanish.length) problemas.push(`parece que queda español: ${spanish.join(', ')}`);
    for (const term of terms) {
      for (const bad of term.avoid) {
        if (new RegExp(`(?<![\\p{L}])${bad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu').test(text)) problemas.push(`glosario: «${bad}» en lugar de «${term.en}» (${term.es})`);
      }
    }
    return { en: item.en, origen: item.origen, huella: item.huella, privada: !!item.privada, problemas, revisada: !!saved?.revisada };
  });
}
