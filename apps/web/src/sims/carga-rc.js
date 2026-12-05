// Carga de un condensador a través de una resistencia
import { $, css, curve, fmt, line, num, on } from '../lib/page.js';

export default () => on(['rcR', 'rcC'], () => {
  const tau = num('rcR') * (num('rcC') * 1e-6);
  $('rcOut').innerHTML = `τ = <span>${fmt(tau, 's')}</span> &nbsp; fc = <span>${fmt(1 / (2 * Math.PI * tau), 'Hz')}</span>`;
  const cv = $('rcCv'), x = cv.getContext('2d'), W = cv.width, H = cv.height;
  const left = 40, right = W - 12, top = 14, bottom = H - 28;
  x.clearRect(0, 0, W, H);
  x.font = '12px monospace';
  x.fillStyle = css('--mute');
  x.strokeStyle = css('--line');
  x.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const px = left + (right - left) * i / 5;
    line(x, px, top, px, bottom);
    x.fillText(i + 'τ', px - 8, H - 8);
  }
  for (const p of [0, 63, 100]) {
    const py = bottom - (bottom - top) * p / 100;
    line(x, left, py, right, py);
    x.fillText(p + '%', 4, py + 4);
  }
  x.strokeStyle = css('--accent');
  x.lineWidth = 2.5;
  curve(x, 200, k => [left + (right - left) * k / 200, bottom - (bottom - top) * (1 - Math.exp(-5 * k / 200))]);
});
