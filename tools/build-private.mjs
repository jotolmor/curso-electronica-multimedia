// Construye el sitio con las placas privadas en private-boards/sitio. Si no hay placas en esta copia, no hace nada.
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ROOT } from './lib/browser.mjs';
import { privateBoards } from './lib/readings.mjs';

if (!privateBoards().length) console.log('Sin placas privadas en esta copia.');
else {
  const web = path.join(ROOT, 'apps/web');
  const { build } = await import(pathToFileURL(createRequire(path.join(web, 'package.json')).resolve('vite')));
  await build({ root: web, mode: 'privado', logLevel: 'warn' });
}
