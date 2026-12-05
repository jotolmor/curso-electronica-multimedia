// Ley de Ohm
import { $, fmt, num, on } from '../lib/page.js';

export default () => on(['oV', 'oR'], () => {
  const v = num('oV'), r = num('oR');
  $('oOut').innerHTML = `I = <span>${fmt(v / r, 'A')}</span> &nbsp; P = <span>${fmt(v * v / r, 'W')}</span>`;
});
