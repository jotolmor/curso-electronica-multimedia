// Marcado de un laboratorio. El motor encuentra cada pieza por sus atributos data-*:
//   data-b botones de la placa · data-m modo del multímetro · data-p punta · data-v cara de la vista 2D
//   data-z encuadre 2D · data-p3 mover la placa 3D · data-r el resto de elementos, por nombre
import { METER_H } from './meter2d.js';
import { escapeHtml as e, textsOf } from './texts.js';

const caption = text => `<span style="font-size:13px;color:var(--mute)">${text}</span>`;

const arrows = (attribute, t) => [['l', t('Mover a la izquierda'), '◀'], ['u', t('Mover arriba'), '▲'], ['d', t('Mover abajo'), '▼'], ['r', t('Mover a la derecha'), '▶']]
  .map(([k, label, icon]) => `<button type="button" class="ghost" ${attribute}="${k}" aria-label="${label}">${icon}</button>`).join('');

export function labTemplate(c, CW, CH) {
  const text = textsOf(c), t = c.t;
  const buttons = c.btns.map((_, i) => `<button type="button" data-b="${i}"></button>`).join('');
  const discharge = c.bulk ? `<button type="button" class="ghost" data-r="dis">${t('Descargar condensador')}</button>` : '';
  const faults = Object.keys(c.faults).map(f => `<option value="${e(f)}">${e(c.faults[f].t)}</option>`).join('');
  return `<div class="row">${buttons}${discharge}<label>${e(text.state)}<select class="wide" data-r="f"><option value="">${t('Funciona correctamente')}</option>${faults}</select></label><button type="button" data-r="fix">${t('Reparar la avería')}</button></div>`
    + `<div class="row prb" style="margin-top:10px">${caption(t('Multímetro:'))}<button type="button" data-m="dc">${t('V continua')}</button><button type="button" data-m="ac">${t('V alterna')}</button><button type="button" data-m="ohm">${t('Continuidad')}</button><button type="button" data-m="dio">${t('Diodo')}</button></div>`
    + `<div class="row prb" style="margin-top:10px">${caption(t('Punta que colocas al pulsar:'))}<button type="button" data-p="r">${t('Roja')}</button><button type="button" data-p="b">${t('Negra')}</button><button type="button" data-r="g">${t('Negra a masa automática')}</button><button type="button" data-r="x"></button><button type="button" data-r="l">${t('Ocultar etiquetas')}</button><button type="button" class="ghost" data-r="snd">${t('Pitido: activado')}</button><button type="button" class="ghost" data-r="mv">${t('Arrastre en 3D: girar')}</button>${caption(t('Mover la placa 3D:'))}${arrows('data-p3', t)}</div>`
    + `<div data-r="3d" class="lab3d" style="margin-top:10px"></div><h4 style="margin-top:18px">${t('Placa en 2D: pistas de cobre y sentido de la corriente')}</h4>`
    + `<div class="row prb"><button type="button" data-v="c">${t('Cara de componentes')}</button><button type="button" data-v="s">${t('Cara de cobre (vista inferior)')}</button><button type="button" class="ghost" data-z="in">${t('Acercar +')}</button><button type="button" class="ghost" data-z="out">${t('Alejar −')}</button><button type="button" class="ghost" data-z="fit">${t('Ver entera')}</button>${caption(t('Mover:'))}${arrows('data-z', t)}</div>`
    + `<div class="tw"><canvas data-r="2d" class="lab2d" width="${CW}" height="${CH + METER_H}" aria-label="${e(text.canvas)}"></canvas></div>`
    + '<p style="font-size:14px;color:var(--mute);margin:6px 0 0">' + e(text.legend) + '</p>'
    + `<h4 style="margin-top:18px">${t('Recorrido de la corriente, paso a paso')}</h4><ol class="steps" data-r="steps"></ol>`
    + `<div class="out" data-r="st"></div><div class="msg" data-r="rd">${t('Pulsa un componente de la placa para apoyar la punta roja y medir.')}</div>`
    + '<p data-r="in" style="margin:8px 0 0"></p><div class="tip" data-r="fx" style="margin-bottom:0"></div>';
}
