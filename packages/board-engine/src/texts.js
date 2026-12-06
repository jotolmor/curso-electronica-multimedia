// Textos que una placa puede sustituir en su campo `texts`
import { translator } from './i18n.js';

const TEXTS = t => ({
  state: t('Estado de la placa'),
  canvas: t('Trazado de pistas con el sentido de la corriente'),
  legend: t('Los números amarillos, en el 3D y en el 2D, indican el orden en que la corriente recorre los componentes. Debajo de la placa 2D está el multímetro: elige el modo y la punta en el propio multímetro y pulsa un componente o un punto de soldadura (las pastillas de cobre) para apoyar ahí la punta. Con las dos puntas en las soldaduras de un mismo componente mides ese componente; en dos puntos de una misma pista compruebas su continuidad. En los modos de continuidad y diodo el multímetro pita cuando hay continuidad o un componente en cortocircuito. Para ver los detalles, acerca la placa con la rueda del ratón o los botones. Puedes moverla en cualquier dirección arrastrándola con el ratón, con los botones de flecha o con las flechas del teclado después de pulsar sobre ella.'),
  live: t('Nunca midas continuidad ni diodos con la placa alimentada: la lectura es falsa y puedes dañar el multímetro.'),
  danger: ' ' + t('Zona primaria con tensión peligrosa: en la placa real, una sola mano y sin tocarla.'),
  remount: t('Vuelve a montar el componente extraído antes de alimentar la placa.'),
  extractLive: t('Nunca desueldes con la placa alimentada: corta la alimentación antes de extraer un componente.'),
  repairLive: t('Corta la alimentación antes de reparar: nunca se suelda con la placa alimentada.'),
  repairStart: t('Con la placa sin alimentación'),
  repairEnd: '',
});

/* Texto de una placa listo para ir dentro de HTML */
export const escapeHtml = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

/* Línea de estado: lista de [rótulo, valor, color opcional]. El texto de la placa siempre va escapado */
export const statusHtml = st => st
  .map(([label, value, tone]) => escapeHtml(label) + ': <span' + (tone ? ` style="color:var(--${tone})"` : '') + '>' + escapeHtml(value) + '</span>')
  .join(' &nbsp; ');

/* Línea de estado como texto plano */
export const statusText = st => st.map(([label, value]) => label + ': ' + value).join(' ');

export const textsOf = (c, t = c.t ?? translator('es')) => ({
  ...TEXTS(t),
  ...(c.split !== undefined && { repairStart: t('Con la placa sin alimentación y los condensadores del primario descargados') }),
  ...c.texts,
});
