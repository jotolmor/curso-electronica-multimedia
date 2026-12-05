// Decimal a binario y hexadecimal
import { $, num, on } from '../lib/page.js';

export default () => on(['nD'], () => {
  const n = Math.max(0, Math.min(65535, Math.floor(num('nD')) || 0));
  $('nOut').innerHTML = `Binario = <span>${n.toString(2)}</span> &nbsp; Hex = <span>0x${n.toString(16).toUpperCase()}</span>`;
});
