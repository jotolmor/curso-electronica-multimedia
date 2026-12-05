// Fuente conmutada de 12 V (lección de seguridad)
import * as THREE from 'three';
import { assignNodes } from '@curso/board-engine';

/* Qué le pasa al circuito con cada avería. dead: componente en el que se detiene la alterna, blown: fusible abierto,
   conv: 'no' no conmuta, 'hic' arranca y se protege en ráfagas, 'ovp' corta por sobretensión en ciclos */
const EFFECT = {
  f1: { blown: 1, conv: 'no' }, f2: { conv: 'no' }, f3: { conv: 'hic' }, f5: { conv: 'ovp', nofb: 1 },
  f6: { dead: 'ent', conv: 'no' }, f7: { blown: 1, conv: 'no' }, f8: { dead: 'emi', conv: 'no' }, f9: { blown: 1, conv: 'no' },
  f11: { conv: 'no' }, f12: { conv: 'hic' }, f14: { conv: 'hic' }, f15: { noled: 1 },
};
const effect = S => EFFECT[S.f] || {};

/* Hasta dónde llega la alterna: entrada, después del fusible y después del filtro */
const acIn = S => S.plug && effect(S).dead !== 'ent';
const acFused = S => acIn(S) && !effect(S).blown;
const acFiltered = S => acFused(S) && effect(S).dead !== 'emi';

/* La fuente intenta conmutar, y está conmutando en este instante */
const converts = S => S.plug && S.v > 100 && effect(S).conv !== 'no';
const switching = S => {
  const { conv } = effect(S);
  return converts(S) && (conv === 'hic' ? S.time % 1.5 < 0.25 : conv === 'ovp' ? S.time % 4 < 1.5 : true);
};

const PRIMARY = ['ent', 'fus', 'emi', 'pte', 'cap', 'mos', 'rar', 'pwm'];
const isPrimary = k => PRIMARY.includes(k);
const isMains = k => k === 'ent' || k === 'fus' || k === 'emi';

/* Tensiones continuas del control y del secundario mientras conmuta: normales y con cada avería */
const DC = { pwm: '14.8 V', dio: '12.1 V', ocap: '12.1 V', out: '12.1 V', tl: '2.50 V', opt: '1.1 V' };
const output = reading => ({ dio: reading, ocap: reading, out: reading });
const hiccup = '8-15 V|Oscila entre 8 y 15 V: el control arranca y se protege.';
const DC_FAULT = {
  f3: { pwm: hiccup, ...output('0.1 V'), tl: '0.0 V', opt: '0.0 V' },
  f4: output('11.4 V|11,4 V con 1,6 Vpp de rizado: filtrado deficiente.'),
  f5: { pwm: '22 V|Sube a 22 V y la protección corta.', ...output('16 V|Sube a 16 V y se corta: no hay regulación.'), tl: '3.3 V|3,3 V: por encima de la referencia de 2,50 V.', opt: '0.0 V|0 V: el LED interno no conduce.' },
  f10: output('11.8 V|11,8 V con rizado de 100 Hz: el condensador principal ya no filtra.'),
  f12: { pwm: hiccup, ...output('0.3 V'), tl: '0.0 V', opt: '0.0 V' },
  f13: { ...output('5.2 V|5,2 V: la fuente regula muy por debajo de 12 V.'), tl: '0.9 V|0,9 V en lugar de 2,50 V: el TL431 conduce siempre.', opt: '1.2 V|1,2 V: el LED del optoacoplador está siempre encendido.' },
  f14: { pwm: hiccup, ...output('0.1 V'), out: '0.0 V|0 V: la salida está en cortocircuito.', tl: '0.0 V', opt: '0.0 V' },
};

function volt(k, mode, S) {
  const V = Math.round(S.v);
  if (k === 'tra') return '----|El transformador se comprueba sin tensión, en modo de continuidad.';
  if (k === 'led') k = 'out';
  if (mode === 'ac') {
    const live = k === 'ent' ? S.plug : k === 'fus' ? acFused(S) : k === 'emi' && acFiltered(S);
    return live ? '230 V~' : '0.0 V~|0 V en alterna.' + (isPrimary(k) && !isMains(k) && S.v > 5 ? ' Cuidado: en este punto la tensión es continua. Cambia a V continua.' : '');
  }
  if (isMains(k)) return '0.0 V|0 V en continua.' + (S.plug ? ' Cuidado: aquí la tensión es alterna. Cambia a V alterna.' : '');
  if (k === 'pwm' && S.f === 'f11' && S.v > 100) return '16 V|16 V de alimentación presentes, pero el integrado no genera impulsos.';
  if (isPrimary(k) && k !== 'pwm') {
    if (S.f === 'f10' && S.plug && V > 100) return '290 V|Media de 290 V con 60 Vpp de rizado a 100 Hz: el condensador principal ha perdido capacidad.';
    return V + ' V';
  }
  if (!converts(S)) return '0.0 V';
  return (DC_FAULT[S.f] || {})[k] || DC[k];
}

/* Las dos puntas en el mismo componente */
function across(k, mode, S) {
  const V = Math.round(S.v);
  if (mode === 'ac') return k === 'fus' && acIn(S) && effect(S).blown ? '230 V~|230 V sobre el fusible: está abierto y toda la tensión de red cae en él.' : '0.0 V~|0 V en alterna sobre este componente.';
  if (k === 'cap') return V + ' V|' + V + ' V entre los terminales del condensador.';
  if (k === 'mos') return V + ' V|' + V + ' V de valor medio entre drenador y fuente.';
  if (k === 'rar') {
    const d = Math.max(0, V - (converts(S) ? 15 : 0));
    return d + ' V|' + d + ' V de caída en las resistencias de arranque.';
  }
  if (k === 'ocap' || k === 'out' || k === 'led') return volt(k, 'dc', S);
  if (k === 'dio') return converts(S) ? '0.4 V|0,4 V de caída media: el diodo conduce.' : '0.0 V';
  if (k === 'fus') return '0.0 V|0 V de caída en continua. Prueba en V alterna.';
  return null;
}

/* Mancha de quemado bajo un componente, visible solo con su avería */
function scorch(K, f, r, z, g) {
  const o = K.cyl(r, 0.02, K.M(0x0c1a12), 0, 0.02, z, g);
  o.visible = false;
  K.keep[f] = [o];
}

const parts = [
  { k: 'ent', ref: 'CN1', name: 'Entrada de red', info: 'Aquí llegan los 230 V de alterna del enchufe.', bad: 'Bornes flojos o recalentados.', pr: 'Regleta de 2 polos, 250 V~ y 10 A', x: -6.4, z: 1.6, h: 0.9, sz: [1.1, 1.3],
    mk(g, K) { K.bx(1.1, 0.9, 1.3, K.M(0x1f5fbf), 0, 0.45, 0, g); } },
  { k: 'fus', ref: 'F1', name: 'Fusible', info: 'Corta la entrada si la corriente es excesiva. Es una protección contra incendio, no protege a los semiconductores.', bad: 'Fundido como consecuencia de un cortocircuito aguas abajo.', pr: 'T2A 250 V, retardado, 5×20 mm', x: -6.2, z: -1.7, h: 0.7, sz: [1.9, 0.6],
    mk(g, K) {
      K.keep.glass = K.M(0xddeeff, { transparent: true, opacity: 0.45 });
      K.cyl(0.24, 1.3, K.keep.glass, 0, 0.4, 0, g, 1);
      [-0.75, 0.75].forEach(x => K.cyl(0.27, 0.3, K.metal, x, 0.4, 0, g, 1));
    } },
  { k: 'emi', ref: 'L1', name: 'Filtro EMI', info: 'Bobina de modo común y condensador X2. Impide que el ruido de conmutación salga a la red.', bad: 'Condensador X2 agrietado o bobina con soldaduras rotas.', pr: 'Bobina de modo común de 2×10 mH y condensador X2 de 100 nF', x: -4.5, z: -1.8, h: 1, sz: [1.5, 1.5],
    mk(g, K) { K.mesh(new THREE.TorusGeometry(0.55, 0.22, 12, 28), K.M(0x8a5a2b), 0, 0.3, 0, g).rotation.x = Math.PI / 2; } },
  { k: 'pte', ref: 'BD1', name: 'Puente rectificador', info: 'Convierte la alterna en continua pulsante que carga el condensador principal.', bad: 'Uno o varios diodos en corto: funde el fusible al instante.', pr: 'Puente de 2 A y 600 V', x: -3, z: -1.8, h: 0.8, sz: [1.3, 1.1],
    mk(g, K) { K.bx(1.3, 0.8, 1, K.blk, 0, 0.4, 0, g); } },
  { k: 'cap', ref: 'C1', name: 'Condensador principal', info: 'Almacena la energía rectificada a unos 322 V. Es el componente más peligroso de la placa: conserva la carga con el equipo desenchufado.', bad: 'Pérdida de capacidad o tapa abombada: zumbido y reinicios.', pr: '100 µF, 400 V, 105 °C', x: -1.6, z: 1.1, h: 2.5, sz: [1.9, 1.9], rnd: 1,
    mk(g, K) {
      K.cyl(0.95, 2.4, K.M(0x1b2f6b), 0, 1.2, 0, g);
      K.cyl(0.88, 0.04, K.metal, 0, 2.41, 0, g);
      K.keep.charge = K.M(0xff5722, { transparent: true, opacity: 0 });
      K.cyl(1.02, 2.3, K.keep.charge, 0, 1.2, 0, g);
    } },
  { k: 'rar', ref: 'R1-R2', name: 'Resistencias de arranque', info: 'Llevan una pequeña corriente desde los 322 V al control PWM para que pueda dar el primer impulso.', bad: 'Se abren con los años: la fuente queda muerta con el condensador cargado.', pr: '2 × 330 kΩ, 0,5 W', x: -3.2, z: 0.4, h: 0.4, sz: [0.9, 1.0],
    mk(g, K) { [-0.35, 0.35].forEach(z => K.cyl(0.13, 0.9, K.M(0x4a90c2), 0, 0.2, z, g, 1)); } },
  { k: 'pwm', ref: 'U1', name: 'Control PWM', info: 'Integrado que decide cuánto tiempo conduce el MOSFET en cada ciclo, según la realimentación.', bad: 'Dañado tras un corto del MOSFET, o sin alimentación por su condensador seco.', pr: 'Controlador PWM en modo corriente, SO-8, 65 kHz', x: -4.2, z: 2.2, h: 0.4, sz: [1.0, 0.9],
    mk(g, K) { K.bx(0.9, 0.3, 0.7, K.blk, 0, 0.15, 0, g); } },
  { k: 'mos', ref: 'Q1', name: 'MOSFET de conmutación', info: 'Interruptor que conecta y desconecta el transformador decenas de miles de veces por segundo.', bad: 'Cortocircuito entre drenador y fuente: funde el fusible.', pr: 'MOSFET de canal N, 650 V y 7 A, Rds(on) 1,2 Ω, TO-220', x: -0.3, z: -2.2, h: 1.9, sz: [1.0, 0.5],
    mk(g, K) {
      K.bx(1, 1, 0.4, K.blk, 0, 0.8, 0, g);
      K.bx(1.6, 1.9, 0.12, K.metal, 0, 1.0, -0.3, g);
      [-0.5, 0, 0.5].forEach(x => K.bx(0.08, 1.9, 0.5, K.metal, x, 1.0, -0.6, g));
      scorch(K, 'f1', 1.1, 0.4, g);
    } },
  { k: 'tra', ref: 'T1', name: 'Transformador', info: 'Transfiere la energía al secundario, adapta la tensión y aísla al usuario de la red.', bad: 'Rara vez falla. Espiras en corto provocan calentamiento y protección.', pr: 'Flyback con núcleo de ferrita EE25, aislamiento de 3 kV', x: 1.15, z: -0.8, h: 2.1, sz: [2.2, 2.0],
    mk(g, K) {
      K.bx(2.2, 1.9, 2, K.M(0xd8b400), 0, 0.95, 0, g);
      K.bx(2.5, 0.4, 1.2, K.M(0x3a3a3a), 0, 1.9, 0, g);
    } },
  { k: 'opt', ref: 'U2', name: 'Optoacoplador', info: 'Envía la señal de realimentación del secundario al primario mediante luz, sin contacto eléctrico.', bad: 'LED interno agotado o abierto: la salida sube sin control.', pr: 'PC817, aislamiento de 5 kV', x: 1.15, z: 2.3, h: 0.5, sz: [1.0, 0.7],
    mk(g, K) { K.bx(0.9, 0.35, 0.6, K.M(0xe8e8e8), 0, 0.18, 0, g); } },
  { k: 'dio', ref: 'D1', name: 'Diodo rectificador del secundario', info: 'Diodo Schottky o rápido que rectifica los impulsos del transformador.', bad: 'En cortocircuito: la fuente intenta arrancar y se protege con un chasquido periódico.', pr: 'Schottky de 10 A y 100 V, TO-220', x: 3.4, z: -2.2, h: 1.5, sz: [1.0, 0.5],
    mk(g, K) {
      K.bx(1, 1, 0.4, K.blk, 0, 0.8, 0, g);
      K.bx(1, 1.6, 0.08, K.metal, 0, 1.0, -0.25, g);
      scorch(K, 'f3', 0.9, 0.3, g);
    } },
  { k: 'ocap', ref: 'C2-C3', name: 'Condensadores de salida', info: 'Filtran el rizado de alta frecuencia. Trabajan calientes y son la avería más común.', bad: 'ESR alta y tapa abombada: rizado, reinicios y arranque difícil en frío.', pr: '2 × 1000 µF, 25 V, baja ESR, 105 °C', x: 4.8, z: 0, h: 1.8, sz: [1.1, 2.2],
    mk(g, K) {
      K.keep.f4 = [-0.55, 0.55].map(z => {
        K.cyl(0.5, 1.7, K.M(0x20242a), 0, 0.85, z, g);
        K.cyl(0.46, 0.04, K.metal, 0, 1.71, z, g);
        const bulge = K.mesh(new THREE.SphereGeometry(0.46, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), K.metal, 0, 1.7, z, g);
        bulge.scale.y = 0.45;
        bulge.visible = false;
        return bulge;
      });
    } },
  { k: 'tl', ref: 'U3', name: 'Referencia TL431', info: 'Compara la salida con 2,50 V y gobierna el LED del optoacoplador.', bad: 'Poco frecuente. Si falla, la salida queda mal regulada.', pr: 'TL431, referencia de 2,50 V, TO-92', x: 3.3, z: 2.3, h: 0.7, sz: [0.9, 0.5],
    mk(g, K) { K.cyl(0.22, 0.6, K.blk, 0, 0.3, 0, g); } },
  { k: 'out', ref: 'CN2', name: 'Salida de 12 V', info: 'Bornes de salida hacia el equipo alimentado.', bad: 'Si la carga está en corto, la fuente se protege.', pr: 'Regleta de 2 polos, 12 V y 3 A', x: 6.5, z: 0.6, h: 0.9, sz: [1.1, 1.3],
    mk(g, K) { K.bx(1.1, 0.9, 1.3, K.M(0x2e7d32), 0, 0.45, 0, g); } },
  { k: 'led', ref: 'LED1', name: 'LED indicador', info: 'Se enciende cuando hay tensión correcta en la salida.', bad: 'Apagado no significa que la placa esté sin tensión: mira siempre el primario.', pr: 'LED verde de 3 mm con resistencia de 1 kΩ', x: 6.2, z: 2.5, h: 0.8, sz: [0.9, 0.5],
    mk(g, K) {
      const m = (K.keep.led = K.M(0x1b5e20, { emissive: 0x33ff66, emissiveIntensity: 0 }));
      K.cyl(0.2, 0.4, m, 0, 0.3, 0, g);
      K.mesh(new THREE.SphereGeometry(0.2, 16, 10), m, 0, 0.5, 0, g);
    } },
];

const faults = {
  f6: { c: 'ent', t: 'CN1 · Borne de entrada quemado', x: 'El borne de entrada está quemado. Hay 230 V en el cable, pero no llegan a la placa: ninguna pista tiene tensión.' },
  f7: { c: 'fus', t: 'F1 · Fusible abierto por fatiga', x: 'El fusible se ha abierto por envejecimiento, sin cortocircuito detrás. Es el único caso en que basta con reponerlo, y solo después de comprobar que el puente y el MOSFET miden bien.' },
  f8: { c: 'emi', t: 'L1 · Bobina del filtro EMI abierta', x: 'Un devanado de la bobina del filtro está abierto, a menudo por una soldadura agrietada. La alterna llega hasta el fusible y se detiene en L1.' },
  f9: { c: 'pte', t: 'BD1 · Puente rectificador en corto', x: 'El puente rectificador está en corto y ha fundido el fusible. No lo repongas sin cambiar antes el puente.' },
  f10: { c: 'cap', t: 'C1 · Condensador principal seco', x: 'El condensador principal ha perdido capacidad. La alta tensión tiene mucho rizado de 100 Hz, que aparece también en la salida como zumbido.' },
  f2: { c: 'rar', t: 'R1-R2 · Resistencia de arranque abierta', x: 'El control PWM nunca recibe su alimentación inicial. El condensador principal está a 322 V pero nada conmuta. Al desenchufar, la carga permanece mucho tiempo.' },
  f11: { c: 'pwm', t: 'U1 · Control PWM averiado', x: 'El control PWM tiene alimentación pero no genera impulsos. Nada conmuta y el condensador principal queda cargado al desenchufar.' },
  f1: { c: 'mos', t: 'Q1 · MOSFET en corto y fusible fundido', x: 'El MOSFET quedó en cortocircuito y el fusible se fundió. Hay 230 V hasta el fusible y nada después. En modo diodo el MOSFET marca 0 V en ambos sentidos.' },
  f12: { c: 'tra', t: 'T1 · Transformador con espiras en corto', x: 'El transformador tiene espiras en corto. El MOSFET ve una sobrecorriente en cada intento y el control se protege en ráfagas.' },
  f5: { c: 'opt', t: 'U2 · Optoacoplador abierto', x: 'Sin realimentación el control entrega toda la potencia, la salida sube a 16 V y actúa la protección de sobretensión, en ciclos.' },
  f3: { c: 'dio', t: 'D1 · Diodo del secundario en corto', x: 'El diodo del secundario está en corto. El control arranca, detecta sobrecorriente y se detiene, en ráfagas. La salida no supera 0,1 V.' },
  f4: { c: 'ocap', t: 'C2-C3 · Condensadores de salida agotados', x: 'Los condensadores de salida han perdido sus propiedades. La fuente conmuta bien pero la salida tiene mucho rizado y cae con carga.' },
  f13: { c: 'tl', t: 'U3 · TL431 en corto', x: 'El TL431 está en corto y mantiene encendido el optoacoplador. El control cree que la salida está alta y la reduce a unos 5 V.' },
  f14: { c: 'out', t: 'CN2 · Cortocircuito en la salida', x: 'Hay un cortocircuito en la salida. La fuente intenta arrancar, detecta sobrecorriente y se detiene, en ráfagas. Desconecta la carga para saber si el corto está en la placa.' },
  f15: { c: 'led', t: 'LED1 · LED indicador abierto', x: 'El LED indicador está abierto. La fuente funciona y entrega 12 V, pero parece muerta: nunca te fíes del piloto para decidir si hay tensión.' },
};

const fuseOpen = 'OL|Circuito abierto: fusible fundido.';
const IN = {
  '': {
    ent: '----|Sin lectura útil en este punto.', fus: '0.1 Ω|0,1 Ω y pitido: fusible correcto.', emi: '0.3 Ω|0,3 Ω: devanados con continuidad, correcto.',
    pte: '0.55 V|0,55 V en cada diodo del puente: correcto.', cap: 'OL|La lectura sube hasta circuito abierto mientras el multímetro carga el condensador: correcto.',
    rar: '210 kΩ|En placa marca 210 kΩ en lugar de 330 kΩ: otros componentes en paralelo falsean la lectura. Extráelas para medirlas bien.',
    pwm: '----|Sin lectura útil: es un integrado.', mos: '0.52 V|0,52 V en un sentido y abierto en el otro: correcto.', tra: '0.4 Ω|0,4 Ω en el primario: continuidad correcta.',
    opt: '1.1 V|1,1 V en el LED interno: correcto.', dio: '0.12 V|En placa marca 0,12 V: el devanado del transformador queda en paralelo. Extráelo para una medida fiable.',
    ocap: 'OL|Sube hasta circuito abierto: correcto.', tl: '----|Sin lectura útil en este punto.', out: '1.2 kΩ|Más de 1 kΩ entre salida y masa: correcto.', led: '1.8 V|1,8 V y luce débilmente: correcto.',
  },
  f1: { fus: fuseOpen, mos: '0.00 V|0,00 V en ambos sentidos: MOSFET en cortocircuito.' },
  f2: { rar: '1.9 MΩ|En placa marca 1,9 MΩ en lugar de los 210 kΩ habituales: sospechosa. Extráela para confirmar.' },
  f3: { dio: '0.00 V|0,00 V en placa. Puede ser el diodo o algo en paralelo: extráelo para confirmar.', out: '0.3 Ω|0,3 Ω entre salida y masa: hay un corto.' },
  f4: { ocap: '2.8 Ω|ESR de 2,8 Ω: condensadores agotados.' },
  f5: { opt: 'OL|Abierto en el LED interno del optoacoplador.' },
  f6: { ent: 'OL|Sin continuidad entre el borne y su pista: borne quemado o soldadura rota.' },
  f7: { fus: fuseOpen },
  f8: { emi: 'OL|Devanado abierto.' },
  f9: { fus: fuseOpen, pte: '0.00 V|0,00 V en dos de los diodos: puente en cortocircuito.' },
  f10: { cap: 'OL|En modo óhmico parece correcto. Extráelo para medir su capacidad.' },
  f11: { pwm: '----|No se comprueba con el multímetro. Se diagnostica por descarte: alimentación presente y sin impulsos de puerta.' },
  f12: { tra: '0.4 Ω|0,4 Ω: la continuidad no revela espiras en corto. Extráelo para medir su inductancia.' },
  f13: { tl: '0.02 V|0,02 V entre cátodo y ánodo: en cortocircuito.' },
  f14: { out: '0.2 Ω|0,2 Ω entre los bornes de salida: cortocircuito en el borne o en la carga.' },
  f15: { led: 'OL|Abierto en ambos sentidos: LED averiado.' },
};
const OUT = {
  '': {
    fus: '0.1 Ω|0,1 Ω: fusible correcto.', emi: '0.3 Ω|0,3 Ω por devanado y aislamiento entre ambos: correcto.', pte: '0.55 V|0,55 V en cada uno de los cuatro diodos: correcto.',
    cap: '98 µF|98 µF de 100 µF nominales y ESR de 0,2 Ω: correcto.', rar: '330 kΩ|330 kΩ exactos: correctas.', mos: '0.52 V|Diodo interno a 0,52 V y puerta aislada: correcto.',
    tra: '0.4 Ω|Primario 0,4 Ω, secundario 0,1 Ω y aislamiento abierto entre ellos: correcto.', opt: '1.1 V|LED interno a 1,1 V y transistor abierto en reposo: correcto.',
    dio: '0.25 V|0,25 V en directa y abierto en inversa: correcto.', ocap: '990 µF|990 µF de 1000 µF y ESR de 0,03 Ω: correctos.', led: '1.8 V|1,8 V y luce: correcto.',
  },
  f1: { fus: fuseOpen, mos: '0.00 V|0,00 V entre los tres terminales: MOSFET destruido.' },
  f2: { rar: 'OL|Circuito abierto: avería confirmada.' },
  f3: { dio: '0.00 V|0,00 V en ambos sentidos: diodo en corto, confirmado.' },
  f4: { ocap: '610 µF|610 µF de 1000 µF y ESR de 2,8 Ω: agotados.' },
  f5: { opt: 'OL|LED interno abierto: avería confirmada.' },
  f6: { ent: 'OL|Borne quemado: sin continuidad entre tornillo y patilla.' },
  f7: IN.f7,
  f8: IN.f8,
  f9: { fus: fuseOpen, pte: '0.00 V|0,00 V en dos diodos: puente en corto, confirmado.' },
  f10: { cap: '22 µF|22 µF de 100 µF nominales y ESR de 4 Ω: seco, confirmado.' },
  f12: { tra: '0.1 Ω|Inductancia del primario muy por debajo de la nominal: espiras en corto, confirmado.' },
  f13: { tl: '0.02 V|0,02 V entre cátodo y ánodo fuera de placa: confirmado.' },
  f14: { out: '0.2 Ω|Puente de estaño entre los dos polos del borne.' },
  f15: IN.f15,
};

const conmutada = {
  W: 14.6, D: 7, camera: [0, 12.5, 14], meter: [-4.8, 5.9],
  parts, faults, IN, OUT, volt, across,
  seq: ['ent', 'fus', 'emi', 'pte', 'cap', 'rar', 'pwm', 'mos', 'tra', 'dio', 'ocap', 'out', 'led', 'tl', 'opt'],
  state: { plug: false },
  btns: [{ k: 'plug', a: 'Enchufar a la red', b: 'Desenchufar', pw: 1 }],
  ok: 'Funcionamiento normal. La red se rectifica, el condensador principal se carga a 322 V, el MOSFET conmuta sobre el transformador y el secundario entrega 12 V regulados por el TL431 y el optoacoplador.',
  live: S => S.plug,
  bulk: { volts: 322, feeds: acFiltered, tau: S => (effect(S).conv === 'no' ? 240 : 25) }, // si no conmuta, nada consume la carga

  /* Primario y secundario aislados */
  split: 0.95,
  zones: [['PRIMARIO · hasta 325 V', -3.4, -4.4, 6], ['SECUNDARIO · aislado', 4.6, 4.6, 5]],
  slot: [1.05, 1.75, 1.25, 3.3],
  zone: k => (isPrimary(k) ? 'p' : 's'),
  gndOf: k => (isPrimary(k) ? [-0.5, 1.9] : [6.5, 1.2]),
  hot: (k, S) => isPrimary(k) && k !== 'pwm' && (isMains(k) ? S.plug : S.v > 50),
  dangerInRed: false, decimals: 1,

  cd: {
    pl: acIn, a1: acFused, a2: acFiltered,
    hv: S => S.v > 5, hvf: S => S.v > 100, vc: S => S.v > 100 && S.f !== 'f2',
    sw: switching, fb: S => switching(S) && !effect(S).nofb,
  },
  nets: [
    [[[-6.6, 1.3], [-6.95, 0.9], [-6.95, -1.7]], 8, 'a', 'se', 'pl', 'a2'],
    [[[-5.45, -1.7], [-5.2, -2.2], [-4.9, -2.2]], 8, 'a', 'se', 'a1', 'a2'],
    [[[-4.1, -2.2], [-3.4, -2.2]], 8, 'a', 'se', 'a2', 'a2'],
    [[[-3.4, -1.5], [-3.7, -1.3], [-4.1, -1.3]], 8, 'r', 'se', 'no', 'a2'],
    [[[-4.9, -1.3], [-5.3, -1.3], [-5.7, -0.9], [-5.7, 1.4], [-6.2, 1.9]], 8, 'r', 'se', 'no', 'a2'],
    [[[-2.6, -2.2], [-2, -2.8], [0.55, -2.8], [0.55, -1.6]], 9, 'h', 'se', 'hv', 'sw'],
    [[[-1.6, -2.8], [-1.6, 0.7]], 9, 'h', 'e', 'hv', 'sw'],
    [[[0.55, -1], [0, -1.3], [0, -1.9]], 9, 'h', 'se', 'hv', 'sw'],
    [[[-0.3, -1.9], [-0.3, 1.5], [-1.6, 1.5]], 9, 'r', 'se', 'no', 'sw'],
    [[[-1.6, 1.5], [-2.3, 1.5], [-2.3, -1], [-2.6, -1.5]], 9, 'r', 'e', 'no', 'a2'],
    [[[-1.6, 0.4], [-2, 0.4]], 4, 'h', 'e', 'hv', 'hvf'],
    [[[-2.6, 0.4], [-2.85, 0.4]], 4, 'h', 'se', 'hv', 'hvf'],
    [[[-3.55, 0.4], [-4.5, 1.3], [-4.5, 1.95]], 4, 'g', 'se', 'vc', 'vc'],
    [[[-3.9, 1.95], [-3.5, 1.5], [-2.3, 1.5]], 4, 'r', 's', 'no', 'vc'],
    [[[-3.9, 2.5], [-3.5, 2.8], [-0.75, 2.8], [-0.75, 1.85]], 4, 'g', 'se', 'sw', 'sw'],
    [[[-0.75, 1.15], [-0.75, -1.6], [-0.6, -1.9]], 4, 'g', 'se', 'sw', 'sw'],
    [[[0.8, 2.3], [0.4, 3.2], [-4.9, 3.2], [-4.9, 2.75], [-4.5, 2.5]], 4, 'g', 'se', 'fb', 'fb'],
    [[[1.75, -1.3], [2.6, -2.2], [3.1, -2.2]], 9, 's', 'se', 'sw', 'sw'],
    [[[3.7, -2.2], [4.5, -1.6], [4.5, 0.55]], 9, 's', 'se', 'sw', 'sw'],
    [[[4.5, -1.6], [5.6, -1.6], [6.3, -0.9], [6.3, 0.2]], 9, 's', 'e', 'sw', 'sw'],
    [[[6.3, 1], [5.6, 1.2], [2.4, 1.2], [2.4, 0.35], [1.75, -0.3]], 9, 'r', 'se', 'no', 'sw'],
    [[[5.1, -0.55], [5.1, 1.2]], 9, 'r', 's', 'no', 'sw'],
    [[[6.3, 0.2], [6.9, 0.5], [6.9, 2.5], [6.5, 2.5]], 4, 's', 'e', 'sw', 'sw'],
    [[[5.9, 2.5], [5.6, 2], [5.6, 1.2]], 4, 'r', 's', 'no', 'sw'],
    [[[6.5, 2.5], [6.2, 3.1], [3.6, 3.1], [3.6, 2.3]], 4, 's', 'e', 'sw', 'sw'],
    [[[3.3, 2.3], [3.3, 2.75], [1.9, 2.75], [1.5, 2.5]], 4, 'g', 'se', 'fb', 'fb'],
    [[[3, 2.3], [3, 1.2]], 4, 'r', 's', 'no', 'sw'],
  ],
  jp: [[[-2.0, 0.4], [-2.6, 0.4], 'J1', [0, -9]], [[-0.75, 1.85], [-0.75, 1.15], 'J2', [18, 0]]],
  pads: [[4.5, -0.55], [5.1, 0.55], [1.5, 2.1], [0.8, 2.6], [-1.6, 1.5]],

  anim(S, K) {
    const { blown, conv, noled } = effect(S);
    for (const f of ['f1', 'f3', 'f4']) K.keep[f].forEach(o => { o.visible = f === S.f; });
    K.keep.glass.color.setHex(blown ? 0x1a1a1a : 0xddeeff);
    K.keep.glass.opacity = blown ? 0.92 : 0.45;
    K.keep.led.emissiveIntensity = switching(S) && conv !== 'hic' && !noled ? 1.5 : 0;
    K.keep.charge.opacity = Math.min(0.35, S.v / 322 * 0.35);
  },

  texts: {
    state: 'Estado de la fuente',
    canvas: 'Trazado de pistas de la fuente conmutada con el sentido de la corriente',
    legend: 'Los trazos discontinuos en movimiento y las flechas indican el sentido convencional de la corriente. Naranja: red de alterna (se dibuja un semiciclo; en la realidad se invierte 50 veces por segundo). Rojo: alta tensión continua. Verde: secundario. Azul: señales de control y realimentación. Gris claro: retorno por masa. Los números amarillos, también visibles en el 3D, marcan el orden en que la corriente recorre los quince componentes. El aro rojo señala el componente averiado. Debajo de la placa está el multímetro: elige el modo y la punta en el propio multímetro y pulsa un componente o un punto de soldadura (las pastillas de cobre) para apoyar ahí la punta. Con las dos puntas en las soldaduras de un mismo componente mides ese componente; en dos puntos de una misma pista compruebas su continuidad. En los modos de continuidad y diodo el multímetro pita cuando hay continuidad o un componente en cortocircuito. Para ver los detalles, acerca la placa con la rueda del ratón o los botones. Puedes moverla en cualquier dirección arrastrándola con el ratón, con los botones de flecha o con las flechas del teclado después de pulsar sobre ella.',
    live: 'Nunca midas continuidad ni diodos con el equipo enchufado: puedes destruir el multímetro y recibir una descarga.',
    danger: ' Zona primaria con tensión peligrosa: una sola mano y sin tocar la placa.',
    remount: 'Vuelve a montar el componente extraído antes de enchufar.',
    extractLive: 'Nunca desueldes con tensión: desenchufa y descarga el condensador principal antes de extraer un componente.',
    repairLive: 'Desenchufa y descarga el condensador principal antes de reparar: nunca se suelda con tensión.',
    repairStart: 'Con la fuente desenchufada y el condensador principal descargado',
    repairEnd: ' Primer arranque con bombilla en serie.',
  },
};

export default assignNodes(conmutada, ['ent', 'fus', 'emi', 'g', 'g', 'cap', 'cap', 'mos', 'g', 'g', 'cap', 'cap', 'pwm', 'g', 'x', 'x', 'x', 'x', 'dio', 'out', 'g', 'g', 'out', 'g', 'out', 'opt', 'g']);
