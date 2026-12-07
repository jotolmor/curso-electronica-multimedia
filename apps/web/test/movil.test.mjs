// El sitio construido en móvil y tableta, en vertical y horizontal y con toques: nada se sale de la pantalla, los
// controles se pueden pulsar con el dedo y los laboratorios no impiden desplazar la página. Requiere «npm run build».
// Los gestos se simulan con el protocolo de Chrome; queda probarlo en un móvil real.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch, openCourse, openLesson } from '../../../tools/lib/browser.mjs';

const DIST = path.join(ROOT, 'apps/web/dist');
const VIEWPORTS = {
  'móvil 360x740': { width: 360, height: 740 }, 'móvil 390x844': { width: 390, height: 844 }, 'móvil horizontal': { width: 844, height: 390 },
  'tableta vertical': { width: 768, height: 1024 }, 'tableta horizontal': { width: 1024, height: 768 },
};
const BOARD = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/boards/lineal.json'), 'utf8'));
let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

const open = (viewport, start) => openCourse(
  { newContext: o => browser.newContext({ ...o, hasTouch: true, isMobile: true }) }, DIST, { viewport, start });

// Con isMobile, una página demasiado ancha agranda la ventana: se compara con el ancho pedido
const width = page => page.evaluate(() => Math.max(window.innerWidth, document.documentElement.scrollWidth));

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test(`${name}: nada se sale de la pantalla`, async () => {
    for (const start of ['/', '/en/']) {
      const { page, errors, close } = await open(viewport, start);
      const all = await page.$$eval('section.mod', a => a.map(s => s.id));
      for (const id of start === '/' ? all : ['inicio', 'seguridad', 'sim2d', 'placa3d', 'taller']) {
        await openLesson(page, id);
        assert.equal(await width(page), viewport.width, start + id);
        const small = await page.$$eval(`#${id} button, #${id} select, #${id} input[type=number]`, a => a
          .filter(e => e.offsetParent && e.getBoundingClientRect().height < 40).map(e => e.outerHTML.slice(0, 80)));
        assert.deepEqual(small, [], 'controles pequeños en ' + id);
      }
      assert.deepEqual(errors, []);
      for (const legal of ['aviso-legal', 'privacidad', 'cookies']) {
        await page.goto(`http://curso.test${start}legal/${legal}.html`);
        assert.equal(await width(page), viewport.width, start + legal);
      }
      await close();
    }
  });
}

/* Punto de la pantalla donde cae el punto (x, y) del canvas 2D, con la placa sin ampliar */
async function at(canvas, x, y) {
  await canvas.scrollIntoViewIfNeeded();
  const s = await canvas.evaluate((c, [x, y]) => {
    c.parentElement.scrollLeft = 0;
    const r = c.getBoundingClientRect(), k = r.width / c.width;
    window.scrollBy(0, r.top + y * k - window.innerHeight / 2);
    const q = c.getBoundingClientRect();
    return [q.left + x * k, q.top + y * k];
  }, [x, y]);
  return { x: s[0], y: s[1] };
}

test('el laboratorio se maneja con toques', async () => {
  const { page, errors, close } = await open(VIEWPORTS['móvil 360x740']);
  await openLesson(page, 'placa3d');
  const lab = page.locator('#labLin'), canvas = lab.locator('canvas.lab2d');
  const part = BOARD.parts[1], CW = 876, [W, D] = Array.isArray(BOARD.size) ? BOARD.size : [BOARD.size.w, BOARD.size.d], CH = Math.round(CW * D / W);
  const px = (part.x + W / 2) / W * CW, pz = (part.z + D / 2) / D * CH;
  assert.ok((await canvas.boundingBox()).width >= 640, 'la vista 2D es legible');
  const spot = await at(canvas, px, pz);
  await page.touchscreen.tap(spot.x, spot.y);
  assert.match(await lab.locator('[data-r="in"]').textContent(), new RegExp('^' + part.ref + ' '));
  // Modo diodo en el multímetro dibujado
  const diode = await at(canvas, 282, CH + 96);
  await page.touchscreen.tap(diode.x, diode.y);
  assert.equal(await lab.locator('[data-m="dio"]').getAttribute('class'), 'on');
  await lab.locator('[data-r="x"]').tap();
  assert.match(await lab.locator('[data-r="x"]').textContent(), new RegExp('Volver a montar ' + part.ref));

  const cdp = await page.context().newCDPSession(page);
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  // Gesto de diez pasos; fingers(k) da dónde está cada dedo en el paso k
  const gesture = async fingers => {
    await touch('touchStart', ...fingers(0));
    for (let k = 1; k <= 10; k++) {
      await touch('touchMove', ...fingers(k));
      await page.waitForTimeout(16);
    }
    await touch('touchEnd');
    await page.waitForTimeout(300);
  };
  const swipe = async ({ x, y }, distance) => {
    const before = await page.evaluate(() => window.scrollY);
    await gesture(k => [[x, y + distance * k / 10]]);
    return Math.abs(await page.evaluate(() => window.scrollY) - before);
  };
  assert.ok(await swipe(await at(canvas, px, pz), -150) > 50, 'sin ampliar, arrastrar la placa desplaza la página');
  const middle = await at(canvas, 200, CH / 2);
  await gesture(k => [[middle.x - 20 - 5 * k, middle.y], [middle.x + 20 + 5 * k, middle.y]]);
  assert.equal(await canvas.evaluate(c => c.style.cursor), 'grab', 'dos dedos amplían la placa');
  assert.ok(await swipe(await at(canvas, 200, CH / 2), -100) < 5, 'ampliada, un dedo mueve la placa');
  assert.ok(await swipe(await at(canvas, 200, CH + 60), -150) > 50, 'sobre el multímetro se sigue desplazando la página');
  assert.deepEqual(errors, []);
  await close();
});

test('en horizontal el 3D deja sitio para desplazar la página', async () => {
  const { page, close } = await open(VIEWPORTS['móvil horizontal']);
  await openLesson(page, 'placa3d');
  for (const box of ['#b3d canvas', '#labLin .lab3d canvas']) {
    await page.locator(box).scrollIntoViewIfNeeded();
    await page.waitForFunction(s => document.querySelector(s).style.height, box);
    assert.ok((await page.locator(box).boundingBox()).height <= 390 * 0.7 + 1, box);
  }
  await close();
});
