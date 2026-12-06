// createLab fuera del sitio: montar, pausar cuando no está a la vista, destruir y volver a montar.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build } from 'vite';
import { ROOT, launch, openCourse } from '../../../tools/lib/browser.mjs';

let browser, dir;

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'curso-lab-'));
  await build({
    root: path.join(ROOT, 'apps/web'), configFile: false, logLevel: 'error', publicDir: false,
    build: { outDir: dir, emptyOutDir: false, minify: false, lib: { entry: path.join(import.meta.dirname, 'lab-entry.js'), formats: ['es'], fileName: () => 'lab.js' } },
  });
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><meta charset="utf-8"><div id="lab" style="width:700px"></div><script type="module" src="/lab.js"></script>');
  browser = await launch();
});
after(async () => {
  await browser?.close();
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
});

test('el laboratorio solo se dibuja cuando está a la vista', async () => {
  const { page, errors, close } = await openCourse(browser, dir);
  const [visible, below, hidden, back] = await page.evaluate(() => {
    const root = document.getElementById('lab');
    const lab = window.createLab(root, window.lineal);
    const status = root.querySelector('[data-r="st"]');
    const drawn = () => { status.textContent = ''; lab.tick(); return status.textContent !== ''; };
    const r = [drawn()];
    root.style.marginTop = '5000px'; r.push(drawn());
    root.style.marginTop = ''; root.style.display = 'none'; r.push(drawn());
    root.style.display = ''; r.push(drawn());
    return r;
  });
  assert.deepEqual({ visible, below, hidden, back }, { visible: true, below: false, hidden: false, back: true });
  assert.deepEqual(errors, []);
  await close();
});

test('destroy libera el laboratorio y se puede volver a montar', async () => {
  const { page, errors, close } = await openCourse(browser, dir);
  const r = await page.evaluate(() => {
    const root = document.getElementById('lab');
    // Más veces que los 16 contextos WebGL que admite el navegador
    for (let i = 0; i < 20; i++) {
      const lab = window.createLab(root, window.lineal);
      lab.tick();
      lab.destroy();
      lab.destroy();
      lab.tick();
      if (root.childNodes.length) return 'quedan restos en la página';
    }
    const lab = window.createLab(root, window.lineal, { state: { on: true, sel: 'cap' } });
    lab.tick();
    return root.querySelector('[data-r="rd"]').textContent;
  });
  assert.equal(r, 'C1 Condensador de filtro: 15,6 V con 0,4 Vpp de rizado.');
  assert.deepEqual(errors.filter(e => !/Context Lost/.test(e)), []);
  await close();
});

test('condensador principal: carga, avisos, bloqueo y descarga', async () => {
  const { page, errors, close } = await openCourse(browser, dir, {
    initScript: () => { window.__t = 1000; performance.now = () => window.__t; },
  });
  const r = await page.evaluate(() => {
    const root = document.getElementById('lab');
    const lab = window.createLab(root, window.conmutada);
    const $ = n => root.querySelector(`[data-r="${n}"]`);
    const wait = s => { for (let i = 0; i < s * 10; i++) { window.__t += 100; lab.tick(); } };
    const volts = () => parseInt($('st').textContent.split(': ')[1], 10);
    const plug = root.querySelector('[data-b]');
    const out = {};
    root.querySelector('[data-s="cap"]').click();
    plug.click(); wait(5); out.charged = volts();
    $('dis').click(); wait(1); out.plugged = [volts(), $('rd').textContent];
    plug.click(); wait(5); out.unplugged = volts();
    $('x').click(); out.extract = $('rd').textContent; wait(4);
    root.querySelector('[data-m="ohm"]').click(); wait(1); out.ohm = $('rd').textContent;
    $('dis').click(); wait(3); out.discharged = [volts(), $('rd').textContent];
    return out;
  });
  assert.equal(r.charged, 322);
  assert.deepEqual(r.plugged, [322, 'Desenchufa primero: no se descarga un condensador con la red conectada.']);
  assert.ok(r.unplugged > 250 && r.unplugged < 300, 'pierde la carga poco a poco: ' + r.unplugged);
  assert.match(r.extract, /^Nunca desueldes con tensión/);
  assert.match(r.ohm, /sigue cargado a \d+ V\. Descárgalo/);
  assert.equal(r.discharged[0], 0);
  assert.match(r.discharged[1], /^C1 Condensador principal: La lectura sube/);
  assert.deepEqual(errors, []);
  await close();
});

test('sin WebGL avisa y no falla', async () => {
  const { page, close } = await openCourse(browser, dir, {
    initScript: () => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/.test(type) ? null : get.call(this, type, ...a); };
    },
  });
  const text = await page.evaluate(() => {
    const root = document.getElementById('lab');
    const lab = window.createLab(root, window.lineal);
    lab.tick();
    const t = root.querySelector('[data-r="rd"]').textContent;
    lab.destroy();
    return t + root.childNodes.length;
  });
  assert.equal(text, 'Este navegador no admite gráficos 3D (WebGL).0');
  await close();
});

test('placa en JSON: lecturas, estado, averías, idioma y textos escapados', async () => {
  const { page, errors, close } = await openCourse(browser, dir);
  const r = await page.evaluate(() => {
    const root = document.getElementById('lab');
    const $ = n => root.querySelector(`[data-r="${n}"]`);
    const out = {};
    const doc = structuredClone(window.minima);
    doc.parts[0].name.es = '<img src=x onerror="window.hacked=1">Entrada';
    let lab = window.createLab(root, doc, { state: { on: true, sel: 'led' } });
    lab.tick();
    out.reading = $('rd').textContent;
    out.status = $('st').textContent;
    out.faults = [...$('f').options].map(o => o.textContent);
    $('f').value = 'm1';
    $('f').dispatchEvent(new Event('change'));
    lab.tick();
    out.fault = [$('rd').textContent, $('st').textContent, $('fx').textContent.slice(0, 40)];
    root.querySelector('[data-m="ac"]').click();
    lab.tick();
    out.ac = $('rd').textContent;
    root.querySelector('[data-s="pwr"]').click();
    out.info = $('in').textContent;
    out.steps = root.querySelector('[data-s="pwr"]').textContent;
    lab.destroy();
    lab = window.createLab(root, window.minima, { lang: 'en', state: { on: true, sel: 'led' } });
    lab.tick();
    out.en = [$('rd').textContent, $('st').textContent, root.querySelector('[data-b]').textContent];
    lab.destroy();
    out.hacked = window.hacked ?? 0;
    // Solo documentos: una placa en JavaScript, sin «schema», ya no se acepta
    try { window.createLab(root, { W: 10, D: 10, parts: [] }); out.legacy = 'aceptada'; } catch (e) { out.legacy = e.message; }
    return out;
  });
  assert.equal(r.reading, 'LED1 LED: 1,90 V en el ánodo.');
  assert.equal(r.status, 'LED: encendido');
  assert.deepEqual(r.faults, ['Funciona correctamente', 'LED1 · LED abierto']);
  assert.deepEqual(r.fault, ['LED1 LED: 0,00 V en el ánodo.', 'LED: apagado', 'Avería activa: LED1 · LED abiertoQué ocu']);
  assert.equal(r.ac, 'LED1 LED: 0 V en alterna.');
  assert.match(r.info, /^CN1 · <img src=x onerror="window.hacked=1">Entrada\. Recibe 5 V\./);
  assert.match(r.steps, /<img src=x/);
  assert.deepEqual(r.en, ['LED1 LED: 1.90 V at the anode.', 'LED: on', 'Desconectar 5 V'], 'sin inglés, el texto en español');
  assert.equal(r.hacked, 0);
  assert.match(r.legacy, /espera un documento JSON/);
  assert.deepEqual(errors, []);
  await close();
});
