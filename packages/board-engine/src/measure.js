// Qué marca el multímetro. Una lectura es [pantalla, explicación, aviso, pitido]:
// aviso 0 normal, 1 medida prohibida, 2 zona con tensión peligrosa.
// Las placas escriben sus lecturas como texto «pantalla|explicación».
import { chargeBlock } from './bulk.js';
import { translator } from './i18n.js';
import { textsOf } from './texts.js';

/* Puntos de conexión (pastillas de soldadura) como puntos de medida */
export function padsOf(nets) {
  const pads = [];
  nets.forEach((n, i) => {
    const pts = n[0], node = n[6] || 'x', end = pts[pts.length - 1];
    if (n[3].includes('s')) pads.push({ x: pts[0][0], z: pts[0][1], node, net: i });
    if (n[3].includes('e')) pads.push({ x: end[0], z: end[1], node, net: i });
  });
  return pads;
}

/* Modo diodo y pitido de continuidad o cortocircuito */
export function dconv(r, mode, t = translator('es')) {
  if (!r || r[2] === 1 || (mode !== 'ohm' && mode !== 'dio')) return r;
  const d = r[0], v = parseFloat(d), ohm = /Ω/.test(d), high = /kΩ|MΩ/.test(d), volt = / V$/.test(d) && !ohm;
  let beep = false;
  if (isNaN(v)) return r;
  if (mode === 'dio') {
    if (ohm) {
      if (!high && v < 30) {
        r = ['0.00 V', r[1] + ' ' + t('En modo diodo marca 0 V y pita: hay continuidad entre las puntas.'), r[2]];
        beep = true;
      } else r = ['OL', r[1] + ' ' + t('En modo diodo una resistencia alta se ve como circuito abierto.'), r[2]];
    } else if (volt) {
      if (v < 0.1) {
        r = [d, r[1] + ' ' + t('Pitido: la unión está en cortocircuito.'), r[2]];
        beep = true;
      } else r = [d, r[1] + ' ' + t('Sin pitido: caída de tensión normal de una unión.'), r[2]];
    }
  } else if (volt) {
    // En continuidad el multímetro mide resistencia: una unión de semiconductor no marca voltios
    if (v < 0.1) {
      r = ['0.0 Ω', r[1] + ' ' + t('Pitido de continuidad.'), r[2]];
      beep = true;
    } else r = ['OL', t('En continuidad una unión de semiconductor no conduce lo bastante para pitar y marca circuito abierto. Pasa al modo diodo para medir su caída de tensión.'), r[2]];
  } else if (ohm && !high && v < 30) {
    r = [d, r[1] + ' ' + t('Pitido de continuidad.'), r[2]];
    beep = true;
  }
  r[3] = beep;
  return r;
}

/* Tensión entre las puntas: en continua, la de la roja menos la de la negra, con su signo; en alterna, sin signo */
export function between(x, y, mode, fmt, t) {
  const d = mode === 'dc' ? x - y : Math.abs(x - y), n = fmt(Math.abs(d)), neg = d < 0 && parseFloat(n) !== 0;
  return (neg ? '-' : '') + n + ' V|' + t('Diferencia de tensión entre los dos puntos.')
    + (neg ? ' ' + t('Sale negativa porque la punta roja está a menos tensión que la negra.') : '');
}

/* Lectura con al menos una punta en un punto de soldadura. R y B son los puntos de la punta roja y la negra:
   { k: componente } o { pad }. El resto de o son las consultas a la placa. */
export function padRead(o) {
  const { mode: m, R, B } = o, t = o.t ?? translator('es');
  let s;
  function nodeVolt(T) {
    if (T.k) return o.volt(T.k, m);
    const n = T.pad.node;
    return n === 'g' ? '0.0 V|' + t('0 V: este punto es masa.')
      : n === 'x' ? '----|' + t('En este punto hay impulsos de conmutación: se observan con osciloscopio, no con el multímetro.')
        : o.volt(n, m);
  }
  if (m === 'ohm') {
    if (o.live) return ['ERR', t('Nunca midas continuidad ni diodos con la placa alimentada: la lectura es falsa y puedes dañar el multímetro.'), 1];
    if (o.block) return ['ERR', o.block, 1];
    if (!B) return ['----', t('Coloca también la punta negra en otro punto para medir la continuidad de una pista o un componente entre sus dos soldaduras.'), 0];
    if (R.pad && B.pad && R.pad === B.pad) return ['0.0 Ω', t('Las dos puntas están en el mismo punto.'), 0];
    const b = o.comps(B), shared = o.comps(R).find(k => b.includes(k));
    if (shared) {
      const q = o.tab(shared).split('|');
      return [q[0], o.ref(shared) + t(', medido entre sus puntos de soldadura:') + ' ' + (q[1] || t.num(q[0])), 0];
    }
    if (R.pad && B.pad && ((R.pad.node === B.pad.node && R.pad.node !== 'x') || R.pad.net === B.pad.net)) return ['0.0 Ω', t('Continuidad y pitido: los dos puntos están unidos por la misma pista.'), 0];
    return ['OL', t('Sin continuidad directa entre estos dos puntos.'), 0];
  }
  if (!B) s = nodeVolt(R);
  else if (o.zone(R) !== o.zone(B)) s = 'FLOT|' + t('Primario y secundario están aislados: no hay referencia común y la lectura flota. Lleva la punta negra a un punto de la misma zona.');
  else {
    const x = parseFloat(nodeVolt(R)), y = parseFloat(nodeVolt(B));
    s = isNaN(x) || isNaN(y) ? '----|' + t('Medida sin sentido entre estos dos puntos.') : between(x, y, m, d => (d >= 100 ? String(Math.round(d)) : d.toFixed(2)), t);
  }
  const q = s.split('|'), hot = o.hot(R) || (B && o.hot(B));
  return [q[0], (q[1] || t.num(q[0])) + (hot ? ' ' + t('Zona primaria con tensión peligrosa: una sola mano y sin tocar la placa.') : ''), hot ? 2 : 0];
}

/* Medidas de una placa: sabe dónde está cada punta (S) y qué marca el multímetro.
   c es la configuración de la placa, S su estado y parts los datos de cada componente por clave. */
export function createMeasure(c, S, parts) {
  const pads = padsOf(c.nets), text = textsOf(c), t = c.t;
  const boxes = c.parts.map(p => ({ k: p.k, x: p.x, z: p.z, w: p.sz[0], d: p.sz[1] }));
  const fromTable = (table, k) => (table[S.f] || {})[k] || table[''][k];
  const ref = k => parts[k].ref;
  const label = k => parts[k].ref + ' ' + parts[k].name;

  // Punto de una punta: una pastilla, un componente o ninguno
  const target = (pad, k) => (pad != null ? { pad: pads[pad] } : k ? { k } : null);
  const red = () => target(S.rp, S.sel);
  const black = () => target(S.bp, S.blk);
  const componentsAt = T => (T.k ? [T.k]
    : boxes.filter(p => Math.abs(T.pad.x - p.x) <= p.w / 2 + 0.3 && Math.abs(T.pad.z - p.z) <= p.d / 2 + 0.3).map(p => p.k));
  const zone = T => (T.k ? (c.zone ? c.zone(T.k) : 's') : c.split !== undefined && T.pad.x < c.split ? 'p' : 's');
  // Dónde se apoya la punta negra cuando está en automático
  const autoGround = () => (c.gndOf ? c.gndOf(zone(red()) === 'p' ? 'ent' : 'out') : c.gnd);

  function name(T) {
    if (T.k) return label(T.k);
    const ks = componentsAt(T);
    return (ks.length ? t('Punto de soldadura de {refs}', { refs: ks.map(ref).join(t(' y ')) }) : t('Punto de soldadura de pista')) + (T.pad.node === 'g' ? t(' (masa)') : '');
  }

  function readPads(m) {
    const R = red(), B = black();
    return padRead({
      mode: m, t, live: c.live(S), block: chargeBlock(c, S, zone(R)) || (B && chargeBlock(c, S, zone(B))), R, B,
      volt: (k, mode) => c.volt(k, mode, S), zone, comps: componentsAt, ref,
      tab: k => fromTable(k === S.ext ? c.OUT : c.IN, k) || '----|' + t('Sin lectura útil en este punto.'),
      hot: T => { const k = T.k || T.pad.node; return !!(c.hot && parts[k] && c.hot(k, S)); },
    });
  }

  function readPart(k, m) {
    const b = S.blk, same = !b || b === k;
    let s, extra = '';
    if (m === 'ohm') {
      if (c.live(S)) return ['ERR', text.live, 1];
      if (k === S.ext) {
        s = same ? fromTable(c.OUT, k) || '----|' + t('Este componente necesita un circuito de prueba específico.') : 'OL|' + t('Coloca las dos puntas sobre el componente extraído para medirlo.');
        extra = ' ' + t('Medido fuera de placa.');
      } else {
        const block = chargeBlock(c, S, zone({ k }));
        if (block) return ['ERR', block, 1];
        s = same ? fromTable(c.IN, k) || '----|' + t('Sin lectura útil en este punto.') : '----|' + t('Para comprobar un componente coloca las dos puntas sobre él, o deja la negra en automático.');
        if (same) extra = ' ' + t('Medido en placa.');
      }
    } else if (k === S.ext) s = '0.0 V|' + t('El componente está fuera de la placa: no tiene tensión.');
    else if (!b) s = c.volt(k, m, S);
    else if (b === S.ext) s = '----|' + t('La punta negra está en un componente extraído: no hay circuito.');
    else if (b === k) s = (c.across && c.across(k, m, S)) || '----|' + t('Sobre este componente la medida de tensión aporta poco. Mide respecto a masa.');
    else if (c.zone && c.zone(k) !== c.zone(b)) s = 'FLOT|' + t('Primario y secundario están aislados: no hay referencia común y la lectura flota. Lleva la punta negra a la masa de la misma zona.');
    else {
      const x = parseFloat(c.volt(k, m, S)), y = parseFloat(c.volt(b, m, S));
      s = isNaN(x) || isNaN(y) ? '----|' + t('Medida sin sentido entre estos dos puntos.')
        : between(x, y, m, d => (c.decimals === undefined ? d.toFixed(2) : d >= 100 ? String(Math.round(d)) : d.toFixed(c.decimals)), t);
    }
    const q = s.split('|'), hot = m !== 'ohm' && k !== S.ext && c.hot && c.hot(k, S);
    return [q[0], (q[1] || t.num(q[0])) + extra + (hot ? text.danger : ''), hot ? 2 : 0];
  }

  /* Lectura actual: [lectura, texto completo], o null si la punta roja no está en ningún sitio */
  function read() {
    if (!S.sel && S.rp == null) return null;
    const usesPads = S.rp != null || S.bp != null;
    const m = S.mode === 'dio' ? 'ohm' : S.mode; // el modo diodo se deduce de la medida de continuidad
    const r = dconv(usesPads ? readPads(m) : readPart(S.sel, m), S.mode, t);
    const B = black();
    const where = usesPads ? name(red()) + (B ? t(' respecto a ') + name(B) : '')
      : label(S.sel) + (S.blk && S.blk !== S.sel ? t(' respecto a ') + ref(S.blk) : '');
    return [r, where + ': ' + r[1]];
  }

  return { pads, name, autoGround, read };
}
