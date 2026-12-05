import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const LESSONS = path.join(import.meta.dirname, 'src/lessons/es');

// Pone las lecciones en index.html, por el orden de su número. Así la página se lee antes de cargar el JavaScript.
const lessons = {
  name: 'lecciones',
  transformIndexHtml: {
    order: 'pre',
    handler: html => html.replace('<!-- lecciones: src/lessons/es -->', () => fs.readdirSync(LESSONS)
      .filter(f => f.endsWith('.html')).sort()
      .map(f => fs.readFileSync(path.join(LESSONS, f), 'utf8')).join('\n')),
  },
  handleHotUpdate({ file, server }) {
    if (path.dirname(path.resolve(file)) === LESSONS) server.ws.send({ type: 'full-reload' });
  },
};

export default defineConfig({
  plugins: [lessons],
  build: {
    // three.js ocupa unos 600 KB sin comprimir: es lo esperado, y solo se carga en las lecciones con laboratorio
    chunkSizeWarningLimit: 900,
  },
});
