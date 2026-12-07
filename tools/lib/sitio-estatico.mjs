// Sirve un sitio construido como Cloudflare Pages, con las cabeceras de su archivo _headers. Lo usan
// tools/servidor-local.mjs y apps/web/test/cabeceras.test.mjs.
import fs from 'node:fs';
import path from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

/* _headers: una línea sin sangrar es una ruta (con * al final, un prefijo); las sangradas, sus cabeceras */
export function readHeaders(file) {
  const rules = [];
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) rules.push({ pattern: line.trim(), headers: {} });
    else {
      const i = line.indexOf(':');
      rules.at(-1).headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return rules;
}

export const headersFor = (rules, url) => Object.assign({}, ...rules
  .filter(r => (r.pattern.endsWith('*') ? url.startsWith(r.pattern.slice(0, -1)) : url === r.pattern))
  .map(r => r.headers));

/* Manejador de peticiones de node:http para la carpeta */
export function staticSite(dir) {
  const rules = readHeaders(path.join(dir, '_headers'));
  return (req, res) => {
    let url;
    try {
      url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    } catch {
      return void res.writeHead(400).end();
    }
    const file = path.join(dir, url.endsWith('/') ? url + 'index.html' : url);
    const stat = file.startsWith(dir + path.sep) && url !== '/_headers' ? fs.statSync(file, { throwIfNoEntry: false }) : undefined;
    if (stat?.isDirectory() && !url.startsWith('//')) return void res.writeHead(308, { location: encodeURI(url) + '/' }).end();
    const status = stat?.isFile() ? 200 : url === '/favicon.ico' ? 204 : 404;
    res.writeHead(status, { ...headersFor(rules, url), ...(status === 200 && { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }) });
    res.end(status === 200 ? fs.readFileSync(file) : undefined);
  };
}
