// Osciloscopio
import { t } from '../lib/i18n.js';
import { $, css, curve, fmt, line, num, on, short } from '../lib/page.js';

const WAVES = {
  sin: p => Math.sin(2 * Math.PI * p),
  sq: p => (p < 0.5 ? 1 : -1),
  tri: p => (p < 0.5 ? 4 * p - 1 : 3 - 4 * p),
};

export default () => on(['scW', 'scF', 'scA', 'scV', 'scT'], () => {
  const wave = WAVES[$('scW').value] || WAVES.tri, f = num('scF'), A = num('scA'), voltsDiv = +$('scV').value, timeDiv = +$('scT').value;
  const cv = $('scCv'), x = cv.getContext('2d'), W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  x.strokeStyle = css('--line');
  x.lineWidth = 1;
  for (let i = 0; i <= 10; i++) line(x, W * i / 10, 0, W * i / 10, H);
  for (let j = 0; j <= 8; j++) line(x, 0, H * j / 8, W, H * j / 8);
  x.strokeStyle = css('--mute');
  line(x, 0, H / 2, W, H / 2);
  x.strokeStyle = css('--accent');
  x.lineWidth = 2.5;
  curve(x, W, p => {
    const v = wave(p / W * 10 * timeDiv * f % 1);
    return [p, Math.max(1, Math.min(H - 1, H / 2 - v * A / voltsDiv * (H / 8)))];
  });
  $('scOut').innerHTML = `${t('Periodo')} = <span>${fmt(1 / f, 's')}</span> &nbsp; ${t('Pico a pico')} = <span>${fmt(2 * A, 'V')}</span> &nbsp; ${t('Un ciclo ocupa')} <span>${short(1 / f / timeDiv)} div</span>`;
});
