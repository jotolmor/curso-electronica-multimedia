// Pruebas del comprobador en repositorios temporales, con términos inventados.
// Ejecutar: node --test tools/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SCRIPT = path.join(import.meta.dirname, 'check-private.mjs');
const HOOKS = path.join(import.meta.dirname, 'hooks');
const TERM = 'ZZTEST777';

// Sin las variables GIT_* que hereda un hook, que apuntarían al repositorio real
function cleanEnv(extra = {}) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && k !== 'PRIVATE_TERMS'));
  return { ...env, ...extra };
}

function repo(t, { terms = TERM } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-private-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
  const git = (...args) => {
    const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8', env: cleanEnv() });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  const write = (f, c) => {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), c);
  };
  const commit = (msg = 'cambio') => { git('add', '-A'); git('commit', '-q', '--allow-empty', '-m', msg); };
  const check = (args = [], env = {}) => {
    const r = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: dir, encoding: 'utf8', env: cleanEnv(env) });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Prueba');
  git('config', 'user.email', 'prueba@example.invalid');
  git('config', 'core.autocrlf', 'false');
  git('config', 'commit.gpgsign', 'false');
  write('.gitignore', 'private-boards/\n');
  write('limpio.txt', 'nada que ver\n');
  if (terms !== null) write('private-boards/check-terms.txt', '# comentario\n' + terms + '\n');
  return { dir, git, write, commit, check };
}

function assertLeak(r) {
  assert.equal(r.code, 1, r.out);
  assert.ok(!r.out.toLowerCase().includes(TERM.toLowerCase()), 'la salida no debe escribir el término: ' + r.out);
}

test('repositorio limpio: pasa', t => {
  const r = repo(t); r.commit();
  const c = r.check();
  assert.equal(c.code, 0, c.out);
});

test('repositorio sin commits: revisa lo preparado', t => {
  const r = repo(t);
  r.write('a.txt', 'uno\ndos ' + TERM + '\n'); r.git('add', '-A');
  const c = r.check();
  assertLeak(c);
  assert.match(c.out, /a\.txt:2/);
});

test('término en un archivo versionado, sin distinguir mayúsculas', t => {
  const r = repo(t);
  r.write('a.js', `x={k:'${TERM.toLowerCase()}'}`); r.commit();
  assertLeak(r.check());
});

test('una placa publicada puede llevar los términos; el mismo contenido fuera de su carpeta, no', t => {
  const r = repo(t);
  r.write('apps/web/src/placas-reales/placa/placa.json', `{"id":"${TERM}"}`); r.commit();
  const c = r.check();
  assert.equal(c.code, 0, c.out);
  r.write('otro.json', `{"id":"${TERM}"}`); r.commit();
  assertLeak(r.check());
});

test('el mismo contenido, borrado fuera de la carpeta publicada y vuelto a subir dentro, no se exime', t => {
  const r = repo(t);
  r.write('otro.json', `{"id":"${TERM}"}`); r.commit();
  fs.rmSync(path.join(r.dir, 'otro.json'));
  r.write('apps/web/src/placas-reales/placa/placa.json', `{"id":"${TERM}"}`); r.commit();
  assertLeak(r.check());
});

test('término en un commit antiguo cuyo archivo ya se borró', t => {
  const r = repo(t);
  r.write('a.txt', TERM); r.commit();
  fs.rmSync(path.join(r.dir, 'a.txt')); r.commit();
  const c = r.check();
  assertLeak(c);
  assert.match(c.out, /commit [0-9a-f]{7,}/);
});

test('término en el mensaje de un commit', t => {
  const r = repo(t); r.commit('arreglo de ' + TERM);
  assertLeak(r.check());
});

test('término en otra rama', t => {
  const r = repo(t); r.commit();
  r.git('switch', '-q', '-c', 'otra'); r.write('a.txt', TERM); r.commit(); r.git('switch', '-q', 'main');
  assertLeak(r.check());
});

test('término en el mensaje de una etiqueta, en una ruta y en un nombre de rama', t => {
  const a = repo(t); a.commit(); a.git('tag', '-a', 'v1', '-m', TERM); assertLeak(a.check());
  const b = repo(t); b.write(TERM + '.json', '{}'); b.commit(); assertLeak(b.check());
  const c = repo(t); c.commit(); c.git('branch', 'arreglo-' + TERM); assertLeak(c.check());
});

test('término en un archivo UTF-16, como los que crea PowerShell', t => {
  const r = repo(t);
  r.write('a.txt', Buffer.from('﻿hola ' + TERM, 'utf16le')); r.commit();
  assertLeak(r.check());
});

test('un término dentro de una palabra más larga no cuenta', t => {
  const r = repo(t);
  r.write('a.txt', 'sha512-ab' + TERM + '9cd'); r.commit();
  assert.equal(r.check().code, 0);
});

test('archivo de private-boards forzado en git, aunque después se retire', t => {
  const r = repo(t);
  r.write('private-boards/x.txt', 'x'); r.git('add', '-f', 'private-boards/x.txt');
  assert.equal(r.check().code, 1);
  r.git('commit', '-q', '-m', 'x'); r.git('rm', '-q', '--cached', 'private-boards/x.txt'); r.commit();
  assert.equal(r.check().code, 1);
});

test('carpeta privada sin lista, o con la lista vacía: no da el visto bueno', t => {
  const a = repo(t, { terms: null }); a.write('private-boards/otro.txt', 'x'); a.commit();
  assert.equal(a.check().code, 2);
  const b = repo(t, { terms: '' }); b.commit();
  assert.equal(b.check().code, 2);
});

test('copia pública sin carpeta privada: revisa rutas y avisa; con --exigir-lista falla', t => {
  const r = repo(t, { terms: null }); r.commit();
  const c = r.check();
  assert.equal(c.code, 0, c.out);
  assert.match(c.out, /AVISO/);
  assert.equal(r.check(['--exigir-lista']).code, 2);
});

test('lista desde la variable PRIVATE_TERMS', t => {
  const r = repo(t, { terms: null }); r.write('a.txt', TERM); r.commit();
  assertLeak(r.check([], { PRIVATE_TERMS: 'OTRO999\n' + TERM }));
});

test('clon superficial: no puede revisar el historial y no da el visto bueno', t => {
  const r = repo(t); r.commit(); r.commit();
  const r2 = repo(t);
  r2.git('fetch', '-q', '--depth', '1', 'file://' + r.dir.replace(/\\/g, '/'), 'main');
  assert.equal(r2.check().code, 2);
});

test('el hook pre-commit impide el commit', t => {
  const r = repo(t); r.commit();
  fs.cpSync(HOOKS, path.join(r.dir, 'tools/hooks'), { recursive: true });
  fs.copyFileSync(SCRIPT, path.join(r.dir, 'tools/check-private.mjs'));
  r.git('config', 'core.hooksPath', 'tools/hooks');
  r.commit('con hooks');
  r.write('a.txt', TERM); r.git('add', '-A');
  const c = spawnSync('git', ['commit', '-m', 'fuga'], { cwd: r.dir, encoding: 'utf8', env: cleanEnv() });
  assert.notEqual(c.status, 0);
  assert.equal(r.git('rev-list', '--count', 'HEAD'), '2');
});

test('el hook pre-push impide publicar un mensaje con un término', t => {
  const r = repo(t);
  fs.cpSync(HOOKS, path.join(r.dir, 'tools/hooks'), { recursive: true });
  fs.copyFileSync(SCRIPT, path.join(r.dir, 'tools/check-private.mjs'));
  r.commit('base');
  const remote = repo(t, { terms: null });
  r.git('remote', 'add', 'origin', remote.dir);
  r.git('config', 'core.hooksPath', 'tools/hooks');
  r.git('push', '-q', 'origin', 'main:limpia');
  r.commit('menciona ' + TERM);
  const c = spawnSync('git', ['push', 'origin', 'main:fuga'], { cwd: r.dir, encoding: 'utf8', env: cleanEnv() });
  assert.notEqual(c.status, 0);
  assert.equal(remote.git('branch', '--list', 'fuga'), '');
});
