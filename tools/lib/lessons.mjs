// Recorre todas las lecciones usando cada control y apunta lo que muestran después: HTML, dibujos y etiquetas.
// Con el reloj a mano, los temporizadores parados y el azar fijo, dos versiones iguales dan el mismo resultado.
// Los laboratorios del motor quedan fuera: los comparan visual.mjs y readings.mjs.
import { TALL, openCourse, openLesson } from './browser.mjs';

function control() {
  const C = (window.__reloj = { t: 1000, raf: [], esperas: [] });
  performance.now = () => C.t;
  window.requestAnimationFrame = fn => C.raf.push(fn);
  C.paso = ms => {
    C.t += ms;
    const q = C.raf;
    C.raf = [];
    q.forEach(fn => fn(C.t));
  };
  window.setTimeout = (fn, ms) => C.esperas.push(ms);
  window.clearTimeout = () => {};
  C.esperas.length = 0;
  C.azar = 7;
  Math.random = () => (C.azar = C.azar * 16807 % 2147483647) / 2147483647;
}

async function tour(id) {
  const C = window.__reloj;
  const s = document.getElementById(id);
  const labs = '#labLin, #labTr, #labCon, #s3d';
  const inLab = el => el.closest('.sim')?.matches(labs) || !!el.closest('.sim')?.querySelector(labs);
  const tip = document.getElementById('tip');
  const digest = text => { // FNV-1a
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return text.length + ':' + (h >>> 0).toString(16);
  };
  const log = [];
  const note = async name => {
    for (let i = 0; i < 2; i++) C.paso(50);
    const copy = s.cloneNode(true);
    copy.querySelectorAll('.sim').forEach(x => { if (x.matches(labs) || x.querySelector(labs)) x.remove(); });
    copy.querySelectorAll('canvas').forEach(c => c.removeAttribute('data-engine'));
    const drawings = [...s.querySelectorAll('canvas')].filter(c => !inLab(c)).map(c => c.toDataURL());
    // De un desplegable cuenta la opción elegida: en algunos el valor es el propio texto, que cambia con el idioma
    const values = [...s.querySelectorAll('input, select')].filter(x => !inLab(x)).map(x => (x.tagName === 'SELECT' ? '#' + x.selectedIndex : x.value)).join('|');
    log.push([name, copy.innerHTML, digest(drawings.join()), values, tip.style.display === 'block' ? tip.innerHTML : '', C.esperas.splice(0).join()]);
    C.azar = 1000 + log.length; // three.js gasta números al crear objetos: cada acción empieza en un punto conocido
  };
  const set = async (x, v) => {
    x.value = v;
    for (const t of ['input', 'change']) x.dispatchEvent(new Event(t, { bubbles: true }));
    await note(`${x.id} = ${v}`);
  };
  C.esperas.length = 0;
  C.azar = 7;
  document.getElementById('tlN')?.closest('.show')?.querySelector('#tlN').click(); // la primera avería del taller es al azar
  await note('inicial');
  for (let round = 0; round < 3; round++) {
    for (const b of [...s.querySelectorAll('button, .tp')]) {
      if (inLab(b) || b.closest('a') || !b.isConnected) continue;
      b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      await note(`${round} pulsar ${b.id || b.textContent}`);
    }
  }
  for (const x of s.querySelectorAll('select')) {
    if (inLab(x)) continue;
    const first = x.value;
    for (const o of [...x.options]) await set(x, o.value);
    if (x.id !== 'tlD') await set(x, first);
    // En el taller, cada montaje y cada diagnóstico
    if (x.id === 'tlS') for (const o of [...x.options]) {
      await set(x, o.value);
      for (const b of [...s.querySelectorAll('.tp, #tlU button')]) b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      await note('medidas');
      for (const d of [...document.getElementById('tlD').options]) {
        await set(document.getElementById('tlD'), d.value);
        document.getElementById('tlC').click();
        await note('diagnóstico ' + d.value);
      }
    }
  }
  for (const x of s.querySelectorAll('input')) {
    if (inLab(x)) continue;
    const first = x.value;
    for (const v of [x.min || '0', x.max || '1000', '3', '0.5', '', '-2', first]) await set(x, v);
  }
  const solid = s.querySelector('#b3d canvas');
  if (solid) {
    const pointer = (type, fx, fy, buttons = 0) => {
      const r = solid.getBoundingClientRect();
      solid.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', buttons, clientX: r.left + r.width * fx, clientY: r.top + r.height * fy }));
    };
    for (const fault of [false, true]) {
      document.getElementById(fault ? 'b3dN' : 'b3dF').click();
      for (let y = 0.2; y < 0.85; y += 0.1) for (let x = 0.1; x < 0.95; x += 0.07) {
        const place = `${fault ? 'avería' : 'libre'} ${x.toFixed(2)},${y.toFixed(2)}`;
        pointer('pointermove', x, y);
        pointer('pointerdown', x, y, 1);
        pointer('pointerup', x, y);
        pointer('pointermove', x, y);
        // La posición de la etiqueta depende del desplazamiento de la página: solo cuenta su texto
        await note(place);
      }
    }
    solid.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    await note('flecha');
  }
  return log;
}

// Devuelve { lección: [[situación, HTML, dibujos, valores, etiqueta, temporizadores]...] }
// target y start como en openCourse (start: la página de un idioma, por ejemplo '/en/')
export async function tourLessons(browser, target, start) {
  const { page, errors, close } = await openCourse(browser, target, { initScript: control, viewport: TALL, start });
  try {
    page.setDefaultTimeout(0);
    // El índice sin el cambio de idioma ni los enlaces legales, que la página original no tiene
    const nav = () => {
      const copy = document.querySelector('nav').cloneNode(true);
      copy.querySelectorAll('a[data-lang], [data-legal], [data-apoyo]').forEach(a => {
        if (a.nextSibling?.nodeType === 3 && !a.nextSibling.textContent.trim()) a.nextSibling.remove();
        a.remove();
      });
      return copy.innerHTML;
    };
    const out = { indice: [['índice', await page.evaluate(nav)]] };
    for (const id of await page.$$eval('section.mod', a => a.map(s => s.id))) {
      await openLesson(page, id);
      out[id] = await page.evaluate(tour, id);
    }
    out.indice.push(['índice al final', await page.evaluate(nav) + await page.evaluate(() => localStorage.getItem('curso-elec'))]);
    if (errors.length) throw new Error('Errores en la página:\n' + errors.join('\n'));
    return out;
  } finally {
    await close();
  }
}
