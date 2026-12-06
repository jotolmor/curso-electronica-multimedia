import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const LESSONS = path.join(import.meta.dirname, 'src/lessons/es');
const PRIVATE = path.resolve(import.meta.dirname, '../../private-boards');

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

/* Placas de equipos reales, que no están en git: private-boards/<placa>/ con placa.json (o placa.js mientras dura la
   migración), practica.html (texto de la práctica 18) y grabacion.json (raiz: el elemento donde se monta). Sin placas,
   la práctica 18 se queda como está. */
const boardFile = dir => ['placa.json', 'placa.js'].map(f => path.join(dir, f)).find(f => fs.existsSync(f));
function privateBoards(include) {
  const boards = !include || !fs.existsSync(PRIVATE) ? [] : fs.readdirSync(PRIVATE)
    .map(d => path.join(PRIVATE, d)).filter(d => boardFile(d));
  const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8');
  const ID = 'virtual:placas-privadas';
  return {
    name: 'placas-privadas',
    resolveId: id => (id === ID ? '\0' + ID : undefined),
    load(id) {
      if (id !== '\0' + ID) return;
      const imports = boards.map((d, i) => `import placa${i} from ${JSON.stringify(boardFile(d).replaceAll('\\', '/'))};\n`);
      const list = boards.map((d, i) => `[${JSON.stringify(JSON.parse(read(d, 'grabacion.json')).raiz.slice(1))}, placa${i}]`);
      return imports.join('') + `export default [${list.join(', ')}];`;
    },
    transformIndexHtml(html) {
      if (!boards.length) return html;
      const gap = '<p>No hay placas reales disponibles en esta copia.</p>\n';
      if (!html.includes(gap)) throw new Error('La práctica 18 no tiene el hueco de las placas privadas');
      return html.replace(gap, () => boards.map(d => read(d, 'practica.html')).join(''));
    },
  };
}

// «npm run dev» incluye las placas privadas. «npm run build» no, aunque estén en el equipo: dist/ es lo que se publica.
// «npm run build:privado» las incluye y deja el sitio en private-boards/sitio.
export default defineConfig(({ command, mode }) => ({
  plugins: [lessons, privateBoards(command === 'serve' || mode === 'privado')],
  build: {
    ...(mode === 'privado' && { outDir: path.join(PRIVATE, 'sitio'), emptyOutDir: true }),
    // three.js ocupa unos 600 KB sin comprimir: es lo esperado, y solo se carga en las lecciones con laboratorio
    chunkSizeWarningLimit: 900,
  },
}));
