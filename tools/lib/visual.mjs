// Fotografía un laboratorio en una serie de situaciones: lo que dibujan la vista 3D y la 2D, y el HTML que las rodea.
// Con el reloj parado a mano, dos versiones iguales del motor dan exactamente las mismas imágenes.
import { createHash } from 'node:crypto';
import { TALL, openCourse, openLesson } from './browser.mjs';

function control() {
  const C = (window.__reloj = { t: 1000, raf: [] });
  performance.now = () => C.t;
  window.requestAnimationFrame = fn => C.raf.push(fn);
  C.paso = ms => {
    C.t += ms;
    const q = C.raf;
    C.raf = [];
    q.forEach(fn => fn(C.t));
  };
}

function shoot(raiz) {
  const C = window.__reloj;
  const root = document.querySelector(raiz);
  const all = q => [...root.querySelectorAll(q)];
  const button = re => all('button').find(b => re.test(b.textContent));
  const canvases = all('canvas');
  const flat = canvases.find(c => c.width === 876);
  const solid = canvases.find(c => c !== flat);
  // La rueda y el clic (MouseEvent) llevan coordenadas enteras: sin esto, el punto exacto dependería de la parte
  // decimal de la posición del laboratorio en la página, es decir, de lo que haya encima. Se mueve el laboratorio (sin
  // cambiar la maqueta) hasta que la vista 2D empiece en un píxel entero; el desplazamiento de la página es entero.
  const at = flat.getBoundingClientRect();
  root.style.transform = `translate(${Math.ceil(at.left) - at.left}px, ${Math.ceil(at.top) - at.top}px)`;
  const steps = all('li[data-s]');
  const select = all('select')[0];
  const frames = n => { for (let i = 0; i < n; i++) C.paso(100); };
  const pointer = (el, type, fx, fy, extra = {}) => {
    const r = el.getBoundingClientRect();
    const E = type === 'wheel' ? WheelEvent : type === 'click' ? MouseEvent : PointerEvent;
    el.dispatchEvent(new E(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', clientX: r.left + r.width * fx, clientY: r.top + r.height * fy, ...extra }));
  };
  const key = (el, k) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const setFault = v => { select.value = v; select.dispatchEvent(new Event('change', { bubbles: true })); };
  const faults = [...select.options].map(o => o.value).filter(Boolean);
  const power = all('[data-b], #sP')[0];
  const tip = document.getElementById('tip');

  // Posición respecto al laboratorio: el navegador desplaza la página al ancla en un momento variable
  const label = () => (tip.style.display !== 'block' ? ''
    : `${tip.style.left} ${(parseFloat(tip.style.top) - root.getBoundingClientRect().top).toFixed(1)} ${tip.innerHTML}`);

  const shots = {};
  const shot = name => {
    frames(3);
    const html = root.cloneNode(true);
    html.querySelectorAll('canvas').forEach(c => c.removeAttribute('data-engine'));
    shots[name] = { '3D': solid.toDataURL(), '2D': flat.toDataURL(), HTML: html.innerHTML, etiqueta: label() };
  };

  shot('inicial');
  steps[1].click(); shot('componente elegido');
  button(/^Negra$/).click(); steps[2].click(); shot('dos puntas');
  button(/^Roja$/).click(); button(/^Negra a masa/).click();
  power.click(); frames(40); shot('alimentada');
  button(/^V alterna/).click(); steps[0].click(); shot('alterna');
  faults.forEach((f, i) => { setFault(f); frames(5 + i); shot('avería ' + f); });
  button(/^Cara de cobre/).click(); shot('cara de cobre');
  pointer(flat, 'wheel', 0.3, 0.3, { deltaY: -100 }); button(/^Acercar/).click(); all('button[data-z="r"]')[0].click(); shot('2D ampliada');
  key(flat, 'ArrowDown'); key(flat, '-'); shot('2D con el teclado');
  pointer(flat, 'pointerdown', 0.5, 0.3, { buttons: 1 }); pointer(flat, 'pointermove', 0.6, 0.4, { buttons: 1 }); pointer(flat, 'pointerup', 0.6, 0.4); pointer(flat, 'click', 0.6, 0.4); shot('2D arrastrada');
  button(/^Ver entera/).click(); button(/^Cara de componentes/).click();
  for (let y = 0.05; y < 0.75; y += 0.07) for (let x = 0.03; x < 1; x += 0.07) { pointer(flat, 'pointermove', x, y); }
  pointer(flat, 'pointermove', 0.5, 0.2); shot('etiqueta en 2D');
  pointer(flat, 'pointerleave', 0, 0);
  power.click();
  const discharge = button(/^Descargar/);
  if (discharge) { discharge.click(); frames(50); }
  button(/^Extraer/).click(); shot('componente extraído');
  button(/^Continuidad/).click(); shot('extraído en continuidad');
  button(/^Volver a montar/).click();
  button(/^Reparar/).click(); shot('reparada');
  button(/^Ocultar etiquetas/).click(); shot('sin etiquetas');
  button(/^Mostrar etiquetas/).click();
  all('button[data-p3="l"]')[0].click(); key(solid, 'ArrowUp'); shot('3D movida');
  for (let y = 0.1; y < 0.95; y += 0.08) for (let x = 0.05; x < 1; x += 0.08) {
    pointer(solid, 'pointermove', x, y);
    shots[`señalar ${x.toFixed(2)},${y.toFixed(2)}`] = { etiqueta: label() };
  }
  for (const [x, y] of [[0.3, 0.45], [0.45, 0.5], [0.5, 0.35], [0.6, 0.5], [0.7, 0.45]]) {
    pointer(solid, 'pointerdown', x, y, { buttons: 1 }); pointer(solid, 'pointerup', x, y); shot(`pulsar en 3D ${x},${y}`);
  }
  // El motor termina de usar el multímetro dibujado en la vista 2D
  for (const [x, y] of [[270, 70], [270, 48], [60, 97], [160, 97]]) {
    pointer(flat, 'click', x / 876, (flat.height - 130 + y) / flat.height); shot(`multímetro 2D ${x},${y}`);
  }
  return shots;
}

export async function shootLab(browser, target, { seccion, raiz, api }) {
  const { page, errors, close } = await openCourse(browser, target, { initScript: control, viewport: TALL, api });
  try {
    page.setDefaultTimeout(0);
    await openLesson(page, seccion);
    const shots = await page.evaluate(shoot, raiz);
    if (errors.length) throw new Error('Errores en la página:\n' + errors.join('\n'));
    return shots;
  } finally {
    await close();
  }
}

// Lista de situaciones en las que algo cambia. Las imágenes se comparan píxel a píxel.
export function compareShots(a, b) {
  const diffs = [];
  for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
    for (const part of new Set([...Object.keys(a[name] ?? {}), ...Object.keys(b[name] ?? {})])) {
      const x = a[name]?.[part], y = b[name]?.[part];
      if (x === y) continue;
      const isImage = part === '3D' || part === '2D';
      const i = isImage ? 0 : [...(x ?? '')].findIndex((c, n) => c !== y?.[n]);
      const show = s => (s === undefined ? '(falta)' : isImage ? createHash('sha1').update(s).digest('hex').slice(0, 8) : s.slice(Math.max(0, i - 60), i + 100));
      diffs.push({ name, part, antes: x, ahora: y, texto: `${name} > ${part}\n    antes: ${show(x)}\n    ahora: ${show(y)}` });
    }
  }
  return diffs;
}

// Porcentaje de píxeles que cambian a la vista entre dos imágenes (data URL)
export async function changedPixels(page, a, b) {
  return page.evaluate(async sources => {
    const [A, B] = await Promise.all(sources.map(async src => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const c = document.createElement('canvas');
      c.width = image.width;
      c.height = image.height;
      const x = c.getContext('2d');
      x.drawImage(image, 0, 0);
      return x.getImageData(0, 0, c.width, c.height);
    }));
    if (A.width !== B.width || A.height !== B.height) return 100;
    let n = 0;
    for (let i = 0; i < A.data.length; i += 4) if ([0, 1, 2, 3].some(j => Math.abs(A.data[i + j] - B.data[i + j]) > 8)) n++;
    return 100 * n / (A.width * A.height);
  }, [a, b]);
}

export const visibleText = html => html.replace(/<[^>]+>/g, '').replace(/\s+/g, '');
