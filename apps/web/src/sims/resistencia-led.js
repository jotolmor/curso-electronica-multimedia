// Resistencia para un LED, con el valor comercial superior de la serie E12
import { t } from '../lib/i18n.js';
import { $, fmt, num, on } from '../lib/page.js';

const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];

export default () => on(['lV', 'lF', 'lI'], () => {
  const drop = num('lV') - num('lF'), r = drop / (num('lI') / 1000);
  if (!(r > 0)) {
    $('lOut').textContent = t('La alimentación debe superar la caída del LED.');
    return;
  }
  const decade = Math.pow(10, Math.floor(Math.log10(r)) - 1);
  const best = [decade, decade * 10].flatMap(m => E12.map(e => e * m)).find(c => c >= r) ?? null;
  $('lOut').innerHTML = `${t('R calculada')} = <span>${fmt(r, 'Ω')}</span> &nbsp; ${t('Valor comercial superior')} = <span>${fmt(best, 'Ω')}</span> &nbsp; ${t('Potencia')} = <span>${fmt(drop * drop / best, 'W')}</span>`;
});
