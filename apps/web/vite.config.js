import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';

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

// Botón de donación voluntaria: la dirección de la página de GitHub Sponsors va en donaciones.json (o en SPONSORS_URL).
// Sin ella, el enlace no sale. Es un enlace normal: el sitio no carga nada de GitHub.
const donations = {
  name: 'donaciones',
  transformIndexHtml: {
    order: 'pre',
    handler: html => {
      const url = process.env.SPONSORS_URL || JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'donaciones.json'), 'utf8')).sponsors;
      if (url && !/^https:\/\/github\.com\/sponsors\/[\w-]+$/.test(url)) throw new Error('donaciones.json: la dirección debe ser https://github.com/sponsors/<usuario>');
      return url ? html.replace('__DONAR__', url) : html.replace(/<a [^>]*data-apoyo[^>]*>[^<]*<\/a>\r?\n/, '');
    },
  },
};

/* Placas de equipos reales de la práctica 18. Las publicadas están en src/placas-reales/<placa>/ y van siempre en el
   sitio. Las que no se publican están en private-boards/<placa>/ (fuera de git, solo en el equipo del autor) y solo
   entran en «npm run dev» y «npm run build:privado» (include); si una carpeta está en los dos sitios, manda la
   publicada. Cada placa trae placa.json (con el texto de su práctica 18 en el campo practice) y grabacion.json. Las da
   el módulo virtual:placas-reales (una lista de documentos), y __PLACAS_REALES__ dice cuántas hay. Sin placas, la
   práctica 18 se queda como está. Con reference, cada placa va sin los campos de su grabacion.json referenciaSin: es
   la placa tal como la grabó la página original, para compararla con sus lecturas de referencia. */
const PUBLISHED = path.join(import.meta.dirname, 'src/placas-reales');
const boardFile = dir => path.join(dir, 'placa.json');
const boardDirs = base => (fs.existsSync(base) ? fs.readdirSync(base).map(d => path.join(base, d)).filter(d => fs.existsSync(boardFile(d))) : []);
function realBoards(include, reference) {
  const published = boardDirs(PUBLISHED);
  const names = new Set(published.map(d => path.basename(d)));
  const boards = [...published, ...(include ? boardDirs(PRIVATE).filter(d => !names.has(path.basename(d))) : [])];
  const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8');
  const ID = 'virtual:placas-reales';
  return {
    name: 'placas-reales',
    config: () => ({ define: { __PLACAS_REALES__: String(boards.length) } }),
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

/* Política de seguridad (CSP) en una etiqueta <meta> de cada página, porque GitHub Pages no deja poner cabeceras. Se
   calcula al construir: lleva el hash de cada script en línea de la página, así que cambiar uno no obliga a tocar
   nada. connect-src añade el origen de la API si el sitio se construye con una (VITE_API_URL). Lo que una <meta> no
   puede llevar (frame-ancestors y las demás cabeceras) está en public/_headers, para los servidores que lo leen. */
export function contentSecurityPolicy(html, apiUrl) {
  const hashes = [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(([, attrs]) => !/\ssrc=/.test(attrs))
    .map(([, , body]) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`);
  const api = /^https?:\/\//.test(apiUrl ?? '') ? ' ' + new URL(apiUrl).origin : '';
  return [
    "default-src 'none'", ['script-src', "'self'", ...new Set(hashes)].join(' '), "style-src 'self'", "style-src-attr 'unsafe-inline'",
    "img-src 'self' data:", "font-src 'self' data:", `connect-src 'self'${api}`, "manifest-src 'self'", "worker-src 'self'",
    "base-uri 'none'", "form-action 'self'", "object-src 'none'",
  ].join('; ');
}
const csp = apiUrl => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: html => html.replace(/(<meta charset="utf-8">\r?\n)/, (m, charset) => charset
      + `<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(html, apiUrl)}">\n`
      + '<meta name="referrer" content="strict-origin-when-cross-origin">\n'),
  },
});

/* Escribe sw.js en el sitio construido: src/lib/sw.js con la lista de sus archivos y su huella como versión, así que
   cualquier cambio publicado instala una versión nueva. Quedan fuera el panel de administración, la configuración del
   alojamiento y las tipografías woff, que solo piden navegadores sin service worker. */
export function writeServiceWorker(dir) {
  const source = fs.readFileSync(path.join(import.meta.dirname, 'src/lib/sw.js'), 'utf8');
  const files = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
    .map(f => path.relative(dir, path.join(f.parentPath, f.name)).replaceAll(path.sep, '/'))
    .filter(f => !/^(admin\/|assets\/admin-|sw\.js$|_headers$|_redirects$)|\.(woff|map)$/.test(f)).sort();
  const hash = createHash('sha256').update(source);
  for (const f of files) hash.update(f + '\0').update(fs.readFileSync(path.join(dir, f)));
  const head = `const VERSION = '${hash.digest('hex').slice(0, 16)}';\nconst FILES = ${JSON.stringify(files)};\n`;
  fs.writeFileSync(path.join(dir, 'sw.js'), head + source);
}
const serviceWorker = () => {
  let outDir, failed;
  return {
    name: 'service-worker',
    apply: (config, { command, mode }) => command === 'build' && mode === 'production',
    configResolved: config => { outDir = path.resolve(config.root, config.build.outDir); },
    buildStart: () => { failed = false; },
    buildEnd: error => { failed = !!error; },
    closeBundle() { if (!failed) writeServiceWorker(outDir); },
  };
};

// «npm run dev» incluye las placas privadas. «npm run build» no, aunque estén en el equipo: dist/ es lo que se publica,
// con las placas reales publicadas (src/placas-reales). «npm run build:privado» incluye también las privadas y deja el sitio en private-boards/sitio, y la versión de referencia (modo
// privado-referencia) en private-boards/sitio-referencia.
export default defineConfig(({ command, mode }) => {
  // La dirección de la API puede venir del entorno o de un .env de apps/web, como la lee el código del sitio
  const apiUrl = process.env.VITE_API_URL ?? loadEnv(mode, import.meta.dirname, 'VITE_').VITE_API_URL;
  return {
    // Rutas relativas: el mismo sitio funciona en la raíz de un dominio y en una subcarpeta, como
    // jotolmor.github.io/curso-electronica-multimedia/ en GitHub Pages
    base: command === 'build' ? './' : '/',
    // La API local («npm run api») en la misma dirección que el sitio, como en producción: la cookie de sesión viaja sola
    server: { proxy: { '/api': 'http://127.0.0.1:' + (process.env.API_PUERTO || 3000) } },
    plugins: [lessons, donations, realBoards(command === 'serve' || mode.startsWith('privado'), mode === 'privado-referencia'), csp(apiUrl), serviceWorker()],
    build: {
      // Una página por idioma y, si el sitio tiene API (VITE_API_URL), el panel de administración (sin
      // enlace desde el curso). Sin API, el panel no sirve de nada y no se publica.
      rollupOptions: {
        input: {
          es: path.join(import.meta.dirname, 'index.html'), en: path.join(import.meta.dirname, 'en/index.html'),
          ...(apiUrl && { admin: path.join(import.meta.dirname, 'admin/index.html') }),
        },
      },
      ...(mode.startsWith('privado') && { outDir: path.join(PRIVATE, mode === 'privado' ? 'sitio' : 'sitio-referencia'), emptyOutDir: true }),
      // three.js ocupa unos 600 KB sin comprimir: es lo esperado, y solo se carga en las lecciones con laboratorio
      chunkSizeWarningLimit: 900,
    },
  };
});
