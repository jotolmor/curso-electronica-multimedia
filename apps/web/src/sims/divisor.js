// Divisor de tensión
import { t } from '../lib/i18n.js';
import { $, fmt, num, on } from '../lib/page.js';

export default () => on(['dV', 'dR1', 'dR2'], () => {
  const v = num('dV'), a = num('dR1'), b = num('dR2');
  $('dOut').innerHTML = `Vout = <span>${fmt(v * b / (a + b), 'V')}</span> &nbsp; ${t('Corriente del divisor')} = <span>${fmt(v / (a + b), 'A')}</span>`;
});
