// Amplificador operacional, inversor y no inversor
import { $, fmt, num, on, short } from '../lib/page.js';

export default () => on(['aM', 'aF', 'aI', 'aV'], () => {
  const ratio = num('aF') / num('aI'), gain = $('aM').value === 'inv' ? -ratio : 1 + ratio;
  $('aOut').innerHTML = `Ganancia = <span>${short(gain)}</span> &nbsp; Vout = <span>${fmt(gain * num('aV'), 'V')}</span>`;
});
