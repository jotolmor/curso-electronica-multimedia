// Temporizador 555 astable, con un LED que parpadea a su frecuencia
import { t } from '../lib/i18n.js';
import { $, fmt, num, on } from '../lib/page.js';

export default function temporizador() {
  let timer = null;
  on(['tR1', 'tR2', 'tC'], () => {
    const a = num('tR1'), b = num('tR2'), c = num('tC') * 1e-6;
    const f = 1.44 / ((a + 2 * b) * c), duty = (a + b) / (a + 2 * b), led = $('tLed');
    $('tOut').innerHTML = `f = <span>${fmt(f, 'Hz')}</span> &nbsp; ${t('Ciclo de trabajo')} = <span>${(duty * 100).toFixed(1)} %</span>` + (f > 15 ? ' &nbsp; ' + t('(demasiado rápido para verlo parpadear)') : '');
    clearTimeout(timer);
    if (!isFinite(f) || f > 15) {
      led.classList.add('on');
      return;
    }
    const period = 1000 / f;
    (function blink(lit) {
      led.classList.toggle('on', lit);
      timer = setTimeout(() => blink(!lit), lit ? period * duty : period * (1 - duty));
    })(true);
  });
}
