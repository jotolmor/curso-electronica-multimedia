// Comprueba que ninguna placa privada ha entrado en git: ni en lo preparado para commit, ni en el historial
// de cualquier rama o etiqueta, ni en mensajes, rutas o nombres de rama.
//
// Uso: node tools/check-private.mjs [--exigir-lista]
// Términos: variable PRIVATE_TERMS o private-boards/check-terms.txt (uno por línea). La salida nunca los escribe.
// Códigos de salida: 0 correcto, 1 hay contenido privado, 2 no se ha podido comprobar.
// Límite: no lee texto dentro de imágenes ni de archivos comprimidos.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const PRIVATE_DIR = 'private-boards';
// Placas reales que el autor ha decidido publicar (la Samsung, el 2026-12-08): su contenido puede llevar los
// términos. Sus rutas y los mensajes de commit se siguen comprobando.
const PUBLISHED_DIR = 'apps/web/src/placas-reales/';
const isPublished = p => p.startsWith(PUBLISHED_DIR);
const problems = new Set();

function git(args, input) {
  const r = spawnSync('git', args, { input, maxBuffer: 2 ** 30 });
  if (r.error || r.status !== 0) cannot('git ' + args[0] + ' ha fallado: ' + (r.error?.message ?? r.stderr.toString().trim()));
  return r.stdout;
}

function cannot(msg) {
  console.error('check-private: NO SE HA PODIDO COMPROBAR. ' + msg);
  process.exit(2);
}

process.chdir(git(['rev-parse', '--show-toplevel']).toString().trim());

function loadTerms() {
  const file = path.join(PRIVATE_DIR, 'check-terms.txt');
  let raw = null;
  if (process.env.PRIVATE_TERMS?.trim()) raw = process.env.PRIVATE_TERMS;
  else if (fs.existsSync(file)) raw = fs.readFileSync(file, 'utf8');
  else if (fs.existsSync(PRIVATE_DIR)) cannot('Existe ' + PRIVATE_DIR + '/ pero falta check-terms.txt.');
  else if (process.argv.includes('--exigir-lista')) cannot('Falta la lista de términos (' + file + ' o PRIVATE_TERMS).');
  if (raw === null) return null;
  const terms = raw.replace(/^﻿/, '').split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'));
  if (!terms.length) cannot('La lista de términos está vacía.');
  return terms;
}

const terms = loadTerms();
// Un término solo cuenta si no forma parte de una palabra más larga (evita falsos avisos en hashes)
const re = terms && new RegExp('(?<![a-z0-9])(?:' + terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![a-z0-9])', 'i');

if (git(['rev-parse', '--is-shallow-repository']).toString().trim() === 'true') {
  cannot('El clon es superficial y falta historial (en GitHub Actions, usa fetch-depth: 0).');
}

const isPrivatePath = p => p.toLowerCase().split('/').includes(PRIVATE_DIR);
const safe = p => (re && re.test(p) ? '(ruta oculta: contiene un término)' : p);

function checkPath(p, where) {
  if (isPrivatePath(p)) problems.add(`${where}: hay un archivo de ${PRIVATE_DIR}/`);
  else if (re && re.test(p)) problems.add(`${where}: una ruta contiene un término privado`);
}

// Línea del primer término, o 0 si no hay ninguno
function findLine(buf) {
  const texts = [buf.toString('utf8')];
  if (buf.includes(0)) texts.push(buf.toString('latin1').replaceAll('\0', '')); // UTF-16
  for (const t of texts) {
    const m = re.exec(t);
    if (m) return t.slice(0, m.index).split('\n').length;
  }
  return 0;
}

// 1. Archivos preparados y versionados (índice)
const objects = new Map(); // sha -> dónde está
for (const e of git(['ls-files', '-s', '-z']).toString().split('\0').filter(Boolean)) {
  const [meta, file] = e.split('\t');
  const [mode, sha] = meta.split(' ');
  checkPath(file, 'archivo preparado');
  if (mode !== '160000') objects.set(sha, { file, paths: new Set([file]) });
}

// 2. Todo el historial: archivos, mensajes de commit y etiquetas
const hasHead = spawnSync('git', ['rev-parse', '-q', '--verify', 'HEAD']).status === 0;
const revs = hasHead ? ['--all', 'HEAD'] : ['--all'];
for (const line of git(['rev-list', '--objects', ...revs]).toString().split('\n').filter(Boolean)) {
  const i = line.indexOf(' ');
  const sha = i < 0 ? line : line.slice(0, i);
  if (!objects.has(sha)) objects.set(sha, { paths: new Set() });
  if (i >= 0) objects.get(sha).paths.add(line.slice(i + 1));
}
// rev-list da una sola ruta por objeto; un mismo contenido puede haber estado en
// varias rutas a lo largo del historial. Solo se exime si todas son publicadas.
{
  const toks = git(['log', ...revs, '-m', '--root', '--no-renames', '--raw', '--no-abbrev', '--format=', '-z']).toString().split('\0');
  for (let k = 0; k < toks.length - 1; k++) {
    const meta = toks[k].trim();
    if (!meta.startsWith(':')) continue;
    const path = toks[++k];
    for (const sha of meta.split(' ').slice(2, 4)) {
      if (/^0+$/.test(sha)) continue;
      if (!objects.has(sha)) objects.set(sha, { paths: new Set() });
      objects.get(sha).paths.add(path);
    }
  }
}
let commit = '';
for (const tok of git(['log', ...revs, '-m', '--root', '--no-renames', '--name-only', '--format=%x01%h', '-z']).toString().split(/[\0\n]/)) {
  if (tok.startsWith('\x01')) commit = tok.slice(1);
  else if (tok) checkPath(tok, 'commit ' + commit);
}

// 3. Nombres de ramas y etiquetas
for (const ref of git(['for-each-ref', '--format=%(refname)']).toString().split('\n').filter(Boolean)) {
  if (re && re.test(ref)) problems.add('el nombre de una rama o etiqueta contiene un término privado');
}

// 4. Contenido de todos los objetos
if (re && objects.size) {
  const out = git(['cat-file', '--batch'], [...objects.keys()].join('\n') + '\n');
  let pos = 0;
  while (pos < out.length) {
    const nl = out.indexOf(10, pos);
    const [sha, type, size] = out.toString('utf8', pos, nl).split(' ');
    if (type === 'missing') cannot('Falta el objeto ' + sha + '.');
    const body = out.subarray(nl + 1, nl + 1 + Number(size));
    pos = nl + 2 + Number(size);
    if (type === 'tree') continue; // las rutas ya están comprobadas
    const { file, paths } = objects.get(sha);
    if (type === 'blob' && paths.size && [...paths].every(isPublished)) continue;
    const line = findLine(body);
    if (!line) continue;
    if (file) problems.add(`${safe(file)}:${line}: contiene un término privado`);
    else if (type === 'commit') problems.add(`commit ${sha.slice(0, 10)}: el mensaje contiene un término privado`);
    else if (type === 'tag') problems.add(`etiqueta ${sha.slice(0, 10)}: el mensaje contiene un término privado`);
    else {
      const c = git(['log', ...revs, '-m', '--root', '--format=%h', '--find-object=' + sha]).toString().trim().split('\n').pop();
      problems.add(`commit ${c || 'desconocido'}, línea ${line} de un archivo del historial: contiene un término privado`);
    }
  }
}

if (problems.size) {
  console.error('check-private: HAY CONTENIDO PRIVADO. No hagas commit ni push.');
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}
if (terms) console.log(`check-private: correcto (${objects.size} objetos, ${terms.length} términos).`);
else console.log('check-private: AVISO, sin lista de términos. Solo se han comprobado las rutas.');
