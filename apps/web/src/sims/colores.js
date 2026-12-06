// Código de colores de las resistencias
import { t } from '../lib/i18n.js';
import { $, fmt, on } from '../lib/page.js';

const COLORS = [[t('Negro'), '#111'], [t('Marrón'), '#7b4a1e'], [t('Rojo'), '#d32f2f'], [t('Naranja'), '#f57c00'], [t('Amarillo'), '#fbc02d'],
  [t('Verde'), '#2e7d32'], [t('Azul'), '#1565c0'], [t('Violeta'), '#7b1fa2'], [t('Gris'), '#888'], [t('Blanco'), '#f5f5f5']];
const TOLERANCE = { 5: '#c9a227', 10: '#b0b0b0', 1: '#7b4a1e' };

export default function colores() {
  [['c1', 4], ['c2', 7], ['c3', 2]].forEach(([id, initial]) => {
    const multiplier = id === 'c3';
    COLORS.slice(0, multiplier ? 7 : 10).forEach(([name], i) => $(id).append(new Option(name + (multiplier ? ' ×10^' : ' ') + i, i)));
    $(id).value = initial;
  });
  on(['c1', 'c2', 'c3', 'c4'], () => {
    const a = +$('c1').value, b = +$('c2').value, m = +$('c3').value, tol = $('c4').value;
    $('resBands').innerHTML = [COLORS[a][1], COLORS[b][1], COLORS[m][1], TOLERANCE[tol]].map(c => `<i class="band" style="background:${c}"></i>`).join('');
    $('cOut').innerHTML = `${t('Valor:')} <span>${fmt((a * 10 + b) * Math.pow(10, m), 'Ω')} ${t('±{tol} %', { tol })}</span>`;
  });
}
