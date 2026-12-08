// Todas las placas del curso en JSON pasan el validador: las públicas, las reales publicadas y, si existen en este
// equipo, las privadas
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { validate } from '../src/index.js';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const PUBLIC = path.join(ROOT, 'apps/web/src/boards');
const REAL = path.join(ROOT, 'apps/web/src/placas-reales');
const PRIVATE = path.join(ROOT, 'private-boards');
const inDirs = base => (fs.existsSync(base) ? fs.readdirSync(base).map(d => path.join(base, d, 'placa.json')).filter(f => fs.existsSync(f)) : []);

const files = [
  ...fs.readdirSync(PUBLIC).filter(f => f.endsWith('.json')).map(f => path.join(PUBLIC, f)),
  ...inDirs(REAL),
  ...inDirs(PRIVATE),
];

test('hay placas públicas en JSON', () => assert.ok(files.some(f => f.startsWith(PUBLIC))));

for (const file of files) {
  // El nombre de la prueba no dice qué placa privada es: los registros de GitHub Actions son públicos
  const name = file.startsWith(PUBLIC) ? path.basename(file) : file.startsWith(REAL) ? path.basename(path.dirname(file)) : 'placa privada';
  test(`${name} pasa el validador`, () => {
    const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
    const { errors } = validate(doc);
    assert.deepEqual(errors, []);
    assert.equal(doc.id, path.basename(file.startsWith(PUBLIC) ? file : path.dirname(file), '.json'), 'el id coincide con el nombre del archivo o la carpeta');
  });
}
