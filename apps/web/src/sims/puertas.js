// Puertas lógicas
import { t } from '../lib/i18n.js';
import { $ } from '../lib/page.js';

const GATES = {
  AND: (a, b) => a & b, OR: (a, b) => a | b, NAND: (a, b) => +!(a & b),
  NOR: (a, b) => +!(a | b), XOR: (a, b) => a ^ b, NOT: a => +!a,
};

export default function puertas() {
  let a = 0, b = 0;
  function show() {
    const type = $('gT').value;
    $('gA').textContent = 'A = ' + a;
    $('gB').textContent = 'B = ' + b;
    $('gB').style.visibility = type === 'NOT' ? 'hidden' : 'visible';
    $('gOut').innerHTML = `${t('Salida')} = <span>${GATES[type](a, b)}</span>`;
  }
  $('gA').onclick = () => { a ^= 1; show(); };
  $('gB').onclick = () => { b ^= 1; show(); };
  $('gT').onchange = show;
  show();
}
