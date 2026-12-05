// Todas las placas del curso en JSON pasan el validador: las públicas y, si existen en este equipo, las privadas
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { validate } from '../src/index.js';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const PUBLIC = path.join(ROOT, 'apps/web/src/boards');
const PRIVATE = path.join(ROOT, 'private-boards');

const files = [
  ...fs.readdirSync(PUBLIC).filter(f => f.endsWith('.json')).map(f => path.join(PUBLIC, f)),
  ...(fs.existsSync(PRIVATE) ? fs.readdirSync(PRIVATE).map(d => path.join(PRIVATE, d, 'placa.json')).filter(f => fs.existsSync(f)) : []),
];

test('hay placas públicas en JSON', () => assert.ok(files.some(f => f.startsWith(PUBLIC))));

for (const file of files) {
  // El nombre de la prueba no dice qué placa privada es: los registros de GitHub Actions son públicos
  const name = file.startsWith(PUBLIC) ? path.basename(file) : 'placa privada';
  test(`${name} pasa el validador`, () => {
    const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
    const { errors } = validate(doc);
    assert.deepEqual(errors, []);
    assert.equal(doc.id, path.basename(file.startsWith(PUBLIC) ? file : path.dirname(file), '.json'), 'el id coincide con el nombre del archivo o la carpeta');
  });
}
