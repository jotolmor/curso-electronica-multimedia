import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const LESSONS = path.join(import.meta.dirname, 'src/lessons');
const PRIVATE = path.resolve(import.meta.dirname, '../../private-boards');

// Pone las lecciones de cada idioma en su página (index.html y en/index.html), por el orden de su número. Así la página
// se lee antes de cargar el JavaScript. El comentario inicial de una lección traducida (su huella) no se publica.
const lessons = {
  name: 'lecciones',
  transformIndexHtml: {
    order: 'pre',
    handler: html => html.replace(/<!-- lecciones: src\/lessons\/(\w+) -->/, (m, lang) => fs.readdirSync(path.join(LESSONS, lang))
      .filter(f => f.endsWith('.html')).sort()
      .map(f => fs.readFileSync(path.join(LESSONS, lang, f), 'utf8').replace(/^<!--[\s\S]*?-->\n/, '')).join('\n')),
  },
  handleHotUpdate({ file, server }) {
    if (path.dirname(path.dirname(path.resolve(file))) === LESSONS) server.ws.send({ type: 'full-reload' });
  },
};

/* Placas de equipos reales, que no están en git: private-boards/<placa>/placa.json (con el texto de su práctica 18 en
   el campo practice) y grabacion.json. Las da el módulo virtual:placas-privadas (una lista de documentos), y
   __PLACAS_PRIVADAS__ dice cuántas hay. Sin placas, la práctica 18 se queda como está. Con reference, cada placa va sin
   los campos de su grabacion.json referenciaSin: es la placa tal como la grabó la página original, para compararla
   con sus lecturas de referencia. */
const boardFile = dir => path.join(dir, 'placa.json');
function privateBoards(include, reference) {
  const boards = !include || !fs.existsSync(PRIVATE) ? [] : fs.readdirSync(PRIVATE)
    .map(d => path.join(PRIVATE, d)).filter(d => fs.existsSync(boardFile(d)));
  const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8');
  const ID = 'virtual:placas-privadas';
  return {
    name: 'placas-privadas',
    config: () => ({ define: { __PLACAS_PRIVADAS__: String(boards.length) } }),
    resolveId: id => (id === ID ? '\0' + ID : undefined),
    load(id) {
      if (id !== '\0' + ID) return;
      const imports = boards.map((d, i) => {
        if (!reference) return `import placa${i} from ${JSON.stringify(boardFile(d).replaceAll('\\', '/'))};\n`;
        const doc = JSON.parse(read(d, 'placa.json'));
        for (const k of JSON.parse(read(d, 'grabacion.json')).referenciaSin ?? []) delete doc[k];
        return `const placa${i} = ${JSON.stringify(doc)};\n`;
      });
      return imports.join('') + `export default [${boards.map((d, i) => 'placa' + i).join(', ')}];`;
    },
  };
}

// «npm run dev» incluye las placas privadas. «npm run build» no, aunque estén en el equipo: dist/ es lo que se publica.
// «npm run build:privado» las incluye y deja el sitio en private-boards/sitio, y la versión de referencia (modo
// privado-referencia) en private-boards/sitio-referencia.
export default defineConfig(({ command, mode }) => ({
  // La API local («npm run api») en la misma dirección que el sitio, como en producción: la cookie de sesión viaja sola
  server: { proxy: { '/api': 'http://127.0.0.1:' + (process.env.API_PUERTO || 3000) } },
  plugins: [lessons, privateBoards(command === 'serve' || mode.startsWith('privado'), mode === 'privado-referencia')],
  build: {
    // Una página por idioma y el panel de administración (sin enlace desde el curso)
    rollupOptions: { input: { es: path.join(import.meta.dirname, 'index.html'), en: path.join(import.meta.dirname, 'en/index.html'), admin: path.join(import.meta.dirname, 'admin/index.html') } },
    ...(mode.startsWith('privado') && { outDir: path.join(PRIVATE, mode === 'privado' ? 'sitio' : 'sitio-referencia'), emptyOutDir: true }),
    // three.js ocupa unos 600 KB sin comprimir: es lo esperado, y solo se carga en las lecciones con laboratorio
    chunkSizeWarningLimit: 900,
  },
}));
