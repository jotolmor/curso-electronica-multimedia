// Ayudas para los simuladores: elementos de la página y números en el idioma de la página
import { LOCALE } from './i18n.js';

export const $ = id => document.getElementById(id);
export const num = id => parseFloat($(id).value);

/* Ejecuta fn ahora y cada vez que cambia uno de los controles */
export function on(ids, fn) {
  for (const id of ids) {
    $(id).addEventListener('input', fn);
    $(id).addEventListener('change', fn);
  }
  fn();
}

/* Color del tema actual, para dibujar en un canvas */
export const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const PREFIXES = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];

export const short = x => x.toLocaleString(LOCALE, { maximumFractionDigits: 2 });

/* Número con n decimales */
export const dec = (x, n) => x.toLocaleString(LOCALE, { minimumFractionDigits: n, maximumFractionDigits: n });

/* Valor con su unidad y prefijo: fmt(0.0047, 'A') da «4,7 mA» */
export function fmt(x, unit) {
  if (!isFinite(x)) return '—';
  if (x === 0) return '0 ' + unit;
  const p = PREFIXES.find(([size]) => Math.abs(x) >= size);
  return p ? short(x / p[0]) + ' ' + p[1] + unit : x.toExponential(2) + ' ' + unit;
}

/* Línea recta en un canvas */
export function line(x, x0, y0, x1, y1) {
  x.beginPath();
  x.moveTo(x0, y0);
  x.lineTo(x1, y1);
  x.stroke();
}

/* Curva que pasa por los puntos point(0) a point(n) */
export function curve(x, n, point) {
  x.beginPath();
  for (let i = 0; i <= n; i++) x[i ? 'lineTo' : 'moveTo'](...point(i));
  x.stroke();
}
