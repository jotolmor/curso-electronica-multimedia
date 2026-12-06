// Flujo de corriente en un circuito con interruptor, resistencia y LED
import { t } from '../lib/i18n.js';
import { $, css, dec, fmt, num } from '../lib/page.js';

const LED_DROP = 2, LED_MAX = 0.03;
const L = 80, T = 50, R = 560, B = 210; // rectángulo del circuito, de 1280 px de recorrido

export default function flujoCorriente() {
  let burnt = false, closed = true, offset = 0;

  const current = () => (closed && !burnt && num('cfV') > LED_DROP ? (num('cfV') - LED_DROP) / num('cfR') : 0);

  function update() {
    const v = num('cfV');
    let I = current();
    $('cfVt').textContent = dec(v, 1) + ' V';
    if (I > LED_MAX) {
      burnt = true;
      I = 0;
    }
    $('cfS').textContent = closed ? t('Abrir interruptor') : t('Cerrar interruptor');
    $('cfOut').innerHTML = burnt
      ? '<span style="color:var(--warn)">' + t('LED destruido por exceso de corriente. Baja la tensión o sube la resistencia y repón el LED.') + '</span>'
      : `I = <span>${fmt(I, 'A')}</span> &nbsp; ` + (I > 0 ? t('LED encendido') : !closed ? t('Circuito abierto') : v > LED_DROP ? '' : t('Tensión insuficiente para el LED (necesita 2 V)'));
  }
  $('cfV').addEventListener('input', update);
  $('cfR').addEventListener('input', update);
  $('cfS').onclick = () => { closed = !closed; update(); };
  $('cfX').onclick = () => { burnt = false; update(); };
  update();

  /* Punto del circuito a una distancia d del inicio */
  function along(d) {
    if (d < 480) return [L + d, T];
    if (d < 640) return [R, T + d - 480];
    if (d < 1120) return [R - (d - 640), B];
    return [L, B - (d - 1120)];
  }
  const behindPart = (px, py) => (py === T && px > 336 && px < 444) || (px === R && Math.abs(py - 130) < 20) || (px === L && Math.abs(py - 130) < 22);

  return function draw() {
    const x = $('cfCv').getContext('2d'), I = current(), ink = css('--ink'), bg = css('--bg');
    const dot = (px, py, r) => { x.beginPath(); x.arc(px, py, r, 0, 7); };
    x.clearRect(0, 0, 640, 260);
    x.lineWidth = 2.5;
    x.strokeStyle = ink;
    x.strokeRect(L, T, R - L, B - T);
    x.font = '13px monospace';

    // Pila
    x.fillStyle = bg;
    x.fillRect(L - 12, 112, 24, 36);
    x.beginPath();
    x.moveTo(L - 20, 120);
    x.lineTo(L + 20, 120);
    x.moveTo(L - 10, 140);
    x.lineTo(L + 10, 140);
    x.stroke();
    x.fillStyle = ink;
    x.fillText('+', L - 38, 124);
    x.fillText(dec(num('cfV'), 1) + ' V', 8, 160);

    // Interruptor
    x.fillStyle = bg;
    x.fillRect(180, T - 14, 60, 28);
    x.fillStyle = ink;
    x.beginPath();
    x.arc(180, T, 4, 0, 7);
    x.arc(240, T, 4, 0, 7);
    x.fill();
    x.beginPath();
    x.moveTo(180, T);
    if (closed) x.lineTo(240, T);
    else x.lineTo(232, T - 26);
    x.stroke();
    x.fillText(t('Interruptor'), 168, T - 26);

    // Resistencia
    x.fillStyle = css('--panel');
    x.fillRect(340, T - 12, 100, 24);
    x.strokeRect(340, T - 12, 100, 24);
    x.fillStyle = ink;
    x.fillText(fmt(num('cfR'), 'Ω'), 362, T + 5);

    // LED
    x.save();
    dot(R, 130, 17);
    if (burnt) x.fillStyle = '#3a3a3a';
    else if (I > 0) {
      x.shadowColor = '#e53935';
      x.shadowBlur = 10 + I * 1500;
      x.fillStyle = 'rgba(229,57,53,' + Math.min(1, 0.35 + I / LED_MAX * 0.65) + ')';
    } else x.fillStyle = css('--line');
    x.fill();
    x.restore();
    dot(R, 130, 17);
    x.stroke();
    x.fillStyle = ink;
    x.fillText(burnt ? t('LED roto') : 'LED', R + 24, 134);

    // Cargas en movimiento
    if (!(I > 0)) return;
    offset = (offset + Math.min(I * 1000 * 0.07, 3.5)) % 1280;
    x.fillStyle = css('--copper');
    for (let k = 0; k < 32; k++) {
      const [px, py] = along((offset + k * 40) % 1280);
      if (behindPart(px, py)) continue;
      dot(px, py, 4);
      x.fill();
    }
  };
}
