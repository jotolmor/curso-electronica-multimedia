// Zonas de trabajo de un transistor
import { t } from '../lib/i18n.js';
import { $, css, dec, fmt, num, on } from '../lib/page.js';

const GAIN = 100;

export default () => on(['trV', 'trB', 'trC'], () => {
  const v = num('trV'), ib = Math.max(0, (v - 0.7) / num('trB')), saturation = (5 - 0.2) / num('trC'), ic = Math.min(ib * GAIN, saturation);
  const state = ib === 0 ? 'Corte' : ib * GAIN >= saturation ? 'Saturación' : 'Zona activa';
  $('trVt').textContent = dec(v, 1) + ' V';
  const x = $('trCv').getContext('2d');
  x.clearRect(0, 0, 640, 90);
  x.fillStyle = css('--line');
  x.fillRect(10, 30, 620, 30);
  x.fillStyle = css(state === 'Zona activa' ? '--copper' : '--accent');
  x.fillRect(10, 30, 620 * ic / saturation, 30);
  x.fillStyle = css('--mute');
  x.font = '12px monospace';
  x.fillText('0', 10, 22);
  x.fillText(t('Ic de saturación:') + ' ' + fmt(saturation, 'A'), 440, 22);
  x.fillText(t('Corriente de colector'), 10, 80);
  $('trOut').innerHTML = `Ib = <span>${fmt(ib, 'A')}</span> &nbsp; Ic = <span>${fmt(ic, 'A')}</span> &nbsp; Vce = <span>${dec(5 - ic * num('trC'), 2)} V</span> &nbsp; ${t('Estado:')} <span>${{ Corte: t('Corte'), Saturación: t('Saturación'), 'Zona activa': t('Zona activa') }[state]}</span>`;
});
