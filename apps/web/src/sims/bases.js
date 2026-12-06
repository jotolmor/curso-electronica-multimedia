// Decimal a binario y hexadecimal
import { t } from '../lib/i18n.js';
import { $, num, on } from '../lib/page.js';

export default () => on(['nD'], () => {
  const n = Math.max(0, Math.min(65535, Math.floor(num('nD')) || 0));
  $('nOut').innerHTML = `${t('Binario')} = <span>${n.toString(2)}</span> &nbsp; Hex = <span>0x${n.toString(16).toUpperCase()}</span>`;
});
