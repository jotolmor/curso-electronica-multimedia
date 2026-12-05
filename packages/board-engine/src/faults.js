// Ficha de la avería activa (causas, efectos, confirmación y reparación) y parte de reparación
import { settledVolts } from './bulk.js';
import { textsOf } from './texts.js';

function causesOf(title) {
  const t = title.toLowerCase();
  if (/condensador|agotad|sec[oa]\b/.test(t)) return 'Envejecimiento por calor: el electrolito se evapora con los años, sobre todo junto a disipadores y transformadores. Muchas horas de uso y poca ventilación lo aceleran.';
  if (/fusible/.test(t)) return 'Un fusible casi nunca se funde solo. Lo habitual es un cortocircuito aguas abajo (MOSFET, puente rectificador o condensador) o un pico de red. Solo a veces es fatiga del propio fusible.';
  if (/espiras/.test(t)) return 'Sobrecalentamiento prolongado que degrada el barniz aislante del hilo, o una sobrecarga mantenida en la salida.';
  if (/corto/.test(t)) return 'Sobretensión (picos de red, tormentas), sobrecalentamiento o una sobrecorriente provocada por el fallo de otro componente. Los semiconductores de potencia suelen fallar en cortocircuito.';
  if (/abiert|carboniz|quemad|sin vcc/.test(t)) return 'Una sobrecorriente que funde el componente por dentro, una soldadura fría o agrietada por los ciclos de calor, o un golpe. En resistencias, exceso de potencia disipada, a menudo por el corto de un componente vecino.';
  if (/borne|conector|red|alimentaci/.test(t)) return 'Contacto flojo que se recalienta, soldadura agrietada en el conector, cable dañado o fallo en el equipo que entrega esa tensión.';
  if (/protecci/.test(t)) return 'Deriva de los componentes que miden la tensión (resistencias que cambian de valor, referencia dañada) o un transistor con fugas.';
  return 'Fallo interno del componente, con frecuencia arrastrado por la avería de otro al que gobierna, por una sobretensión en su alimentación o por calor.';
}

/* sections: [título, texto o lista de textos]. Los apartados vacíos no se muestran. */
function card(el, title, sections, ok) {
  const bold = text => {
    const b = document.createElement('b');
    b.textContent = text;
    return b;
  };
  el.replaceChildren(bold(title));
  for (const [heading, content] of sections) {
    if (!content?.length) continue;
    const div = document.createElement('div');
    div.style.marginTop = '8px';
    div.appendChild(bold(heading + ' '));
    if (Array.isArray(content)) {
      const ul = document.createElement('ul');
      ul.style.margin = '4px 0 0';
      for (const text of content) {
        const li = document.createElement('li');
        li.textContent = text;
        ul.appendChild(li);
      }
      div.appendChild(ul);
    } else div.appendChild(document.createTextNode(content));
    el.appendChild(div);
  }
  el.style.borderLeftColor = ok ? 'var(--ok)' : '';
  el.style.background = ok ? 'var(--bg)' : '';
}

/* Lecturas que cambian entre dos estados de la placa. reverse las cuenta de averiada a reparada. */
function differences(a, b, name, reverse) {
  const list = [];
  for (const k in a) {
    if (k === '_st' || a[k] === b[k] || a[k] === '----' || b[k] === '----') continue;
    list.push(name(k) + ': ' + (reverse ? b[k] + ' → ' + a[k] : a[k] + ' → ' + b[k]).replace(/\./g, ','));
  }
  if (list.length <= 12) return list;
  return [...list.slice(0, 11), '… y ' + (list.length - 11) + ' puntos más.'];
}

/* Lecturas y estado de la placa con todo conectado y la avería f ('' sin avería) */
function evaluate(c, S, f) {
  const T = { ...S };
  c.btns.forEach(b => { T[b.k] = true; });
  T.f = f;
  T.v = settledVolts(c, T);
  const o = {};
  c.parts.forEach(p => {
    const ac = c.volt(p.k, 'ac', T).split('|')[0];
    o[p.k] = parseFloat(ac) > 0 ? ac : c.volt(p.k, 'dc', T).split('|')[0];
  });
  if (c.status) o._st = c.status(T).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  return o;
}

/* Datos de la avería f para la ficha y el parte. parts son los datos de cada componente por clave. */
export function faultData(c, S, parts, f) {
  const fault = c.faults[f], k = fault.c, u = parts[k], inBoard = c.IN[f] || {};
  const text = textsOf(c);
  const nm = z => parts[z].ref + ' ' + parts[z].name;
  const oth = Object.keys(inBoard).filter(q => q !== k).map(q => [nm(q), inBoard[q]]);
  return {
    title: fault.t, x: fault.x, ref: nm(k), pr: u.pr, nm, oth,
    base: evaluate(c, S, ''), flt: evaluate(c, S, f),
    inF: inBoard[k], inN: c.IN[''][k], outF: (c.OUT[f] || {})[k],
    fix: text.repairStart + ', desuelda ' + u.ref + ', comprueba que el recambio tiene las mismas características (' + u.pr + ') y suéldalo respetando su orientación.'
      + (oth.length ? ' Sustituye también ' + oth.map(o => o[0]).join(' y ') + '.' : '')
      + text.repairEnd + ' Cuando lo tengas localizado y medido, pulsa «Reparar la avería».',
  };
}

/* Ficha de la avería activa */
export function fShow(el, d) {
  const affected = differences(d.base, d.flt, d.nm);
  if (d.base._st && d.base._st !== d.flt._st) affected.push('Estado general: ' + d.flt._st);
  const confirm = [];
  const text = reading => reading.split('|').pop();
  if (d.inF) confirm.push('En placa y sin tensión, en continuidad o diodo: ' + text(d.inF) + (d.inN ? ' (lectura normal: ' + d.inN.split('|')[0].replace('.', ',') + ').' : ''));
  if (d.outF) confirm.push('Extraído de la placa: ' + text(d.outF));
  if (!confirm.length) confirm.push('No se detecta con el multímetro sin tensión: se confirma por las tensiones de la lista anterior y descartando los componentes de su entorno.');
  d.oth.forEach(o => confirm.push('Comprueba también ' + o[0] + ': ' + text(o[1])));
  card(el, 'Avería activa: ' + d.title, [
    ['Qué ocurre.', d.x],
    ['Causas probables.', causesOf(d.title)],
    ['A qué afecta (lecturas con la placa alimentada, normal → con avería):', affected.length ? affected : ['Las tensiones no cambian: la avería solo se nota en el funcionamiento descrito.']],
    ['Cómo confirmarla:', confirm],
    ['Cómo se repara.', d.fix],
  ]);
}

/* Parte de la reparación hecha */
export function fFixed(el, d) {
  const recovered = differences(d.base, d.flt, d.nm, true);
  const others = d.oth.length ? ', y también ' + d.oth.map(o => o[0]).join(' y ') + ', dañados por la misma avería' : '';
  card(el, 'Reparación realizada: ' + d.ref, [
    ['Avería que había.', d.title + '. ' + d.x],
    ['Qué se ha reparado.', 'Se ha sustituido ' + d.ref + ' por uno nuevo de las mismas características (' + d.pr + ')' + others + '. Se han repasado las soldaduras de la zona.'],
    ['Por qué falló.', causesOf(d.title)],
    ['Qué recupera la placa (con avería → reparada):', recovered.length ? recovered : ['El funcionamiento descrito vuelve a ser normal.']],
    ['Comprobación final.', 'Alimenta la placa y verifica con el multímetro las lecturas de la lista. Si la avería se repite, busca la causa de fondo en los componentes de su entorno antes de volver a sustituir la pieza.'],
  ], true);
}
