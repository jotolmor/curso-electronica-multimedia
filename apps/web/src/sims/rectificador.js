// Rectificador con condensador de filtro, y sus averías
import { t } from '../lib/i18n.js';
import { $, css, curve, dec, fmt, line, num, on } from '../lib/page.js';

const N = 1500, DT = 0.06 / N; // tres ciclos de 50 Hz
const PEAK = 12 * Math.SQRT2;

/* Tensión después de los diodos. lame: puente con un diodo abierto */
function rectified(v, type) {
  if (type === 'full') return Math.max(Math.abs(v) - 1.4, 0);
  if (type === 'lame') return Math.max(v > 0 ? v - 1.4 : 0, 0);
  return Math.max(v - 0.7, 0);
}

export default () => on(['rfT', 'rfC', 'rfL', 'rfF'], () => {
  const load = num('rfL'), fault = $('rfF').value;
  const type = fault === 'd' && $('rfT').value === 'full' ? 'lame' : $('rfT').value;
  const C = Math.max(0, num('rfC') || 0) * 1e-6 * (fault === 'c' ? 0.03 : 1);
  const input = [], output = [];
  for (let i = 0, last = 0; i <= N; i++) {
    const v = PEAK * Math.sin(2 * Math.PI * 50 * (i * DT)), r = rectified(v, type);
    last = C > 0 ? Math.max(r, last * Math.exp(-DT / (load * C))) : r;
    input.push(v);
    output.push(last);
  }
  const steady = output.slice(500), average = steady.reduce((a, b) => a + b, 0) / steady.length;
  const ripple = Math.max(...steady) - Math.min(...steady);

  const x = $('rfCv').getContext('2d'), W = 640, H = 260, Y = v => H / 2 - v * (H / 2 - 12) / 20;
  x.clearRect(0, 0, W, H);
  x.strokeStyle = css('--line');
  x.lineWidth = 1;
  x.font = '12px monospace';
  x.fillStyle = css('--mute');
  for (const v of [-20, -10, 0, 10, 20]) {
    line(x, 0, Y(v), W, Y(v));
    x.fillText(v + ' V', 4, Y(v) - 3);
  }
  x.strokeStyle = css('--mute');
  curve(x, N, i => [i / N * W, Y(input[i])]);
  x.strokeStyle = css('--accent');
  x.lineWidth = 2.5;
  curve(x, N, i => [i / N * W, Y(output[i])]);
  $('rfOut').innerHTML = `${t('Tensión media')} = <span>${dec(average, 1)} V</span> &nbsp; ${t('Rizado')} = <span>${dec(ripple, 2)} Vpp</span> &nbsp; ${t('Corriente en la carga')} = <span>${fmt(average / load, 'A')}</span>`;
});
