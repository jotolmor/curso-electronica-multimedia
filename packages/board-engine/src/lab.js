// Laboratorio de una placa: une la vista 3D, la vista 2D, las medidas y las averías con un mismo estado
import { bulkStatus, isCharged, stepBulk } from './bulk.js';
import { faultData, fFixed, fShow } from './faults.js';
import { createMeasure } from './measure.js';
import { compileBoard } from './document.js';
import { createScene } from './scene3d.js';
import { beep, isMuted, toggleMute } from './sound.js';
import { stepList } from './steps.js';
import { labTemplate } from './template.js';
import { escapeHtml, statusHtml, textsOf } from './texts.js';
import { tipHide } from './tooltip.js';
import { createView2d } from './view2d.js';

const CW = 876; // ancho de la vista 2D, en píxeles del canvas

/* Monta el laboratorio de una placa dentro de root. board es un documento JSON que ha pasado el validador
   (packages/board-schema).
   options.state: valores con los que sustituir el estado inicial de la placa. options.lang: idioma ('es' o 'en').
   options.onRepair({ fault, part }): se llama al reparar una avería (part: componente extraído o en la punta roja).
   Devuelve { tick, destroy }: tick() avanza y dibuja un fotograma si el laboratorio está a la vista. */
export function createLab(root, board, options = {}) {
  if (board?.schema === undefined) throw new Error('createLab espera un documento JSON de placa (packages/board-schema)');
  const c = compileBoard(board, options.lang);
  const CH = Math.round(CW * c.D / c.W), text = textsOf(c);
  root.innerHTML = labTemplate(c, CW, CH);
  const $ = name => root.querySelector(`[data-r="${name}"]`);
  const all = selector => root.querySelectorAll(selector);
  const message = $('rd'), info = $('in'), select = $('f'), box = $('3d');

  /* Estado: f avería, mode modo del multímetro, sel y blk componentes de la punta roja y la negra, rp y bp pastillas
     de cada punta, act punta que se coloca al pulsar, ext componente extraído, mir vista por la cara de cobre,
     hold hasta cuándo se mantiene un aviso, last última lectura mostrada, rd lectura del multímetro 2D,
     fixed última reparación, time segundos de animación, v tensión del condensador principal y dis si se está
     descargando (solo si la placa tiene bulk). La placa añade los suyos (interruptores). */
  const S = { f: '', mode: 'dc', sel: null, blk: null, rp: null, bp: null, act: 'r', ext: null, hold: 0, last: '', mir: false, time: 0, v: 0, ...(c.bulk && { dis: false }), ...c.state, ...options.state };
  const parts = Object.fromEntries(c.parts.map(p => [p.k, { key: p.k, ref: p.ref, name: p.name, info: p.info, bad: p.bad, pr: p.pr, h: p.h }]));

  function note(warning) {
    message.textContent = warning;
    message.className = 'msg ko';
    S.hold = performance.now() + 3500;
    S.last = '';
  }

  let scene;
  try {
    scene = createScene(box, c, parts);
  } catch (error) {
    console.error(error);
    note(c.t('Este navegador no admite gráficos 3D (WebGL).'));
    return { tick() {}, destroy() { root.replaceChildren(); } };
  }
  const measure = createMeasure(c, S, parts);
  const place = () => scene.place(S, measure);

  function showFault() {
    const el = $('fx');
    if (S.f) fShow(el, faultData(c, S, parts, S.f));
    else if (S.fixed) fFixed(el, S.fixed);
    else {
      el.textContent = c.ok;
      el.style.borderLeftColor = '';
      el.style.background = '';
    }
  }

  /* Refleja el estado en los botones, la ficha y el multímetro */
  function ui() {
    all('[data-b]').forEach(b => {
      const d = c.btns[b.dataset.b];
      b.textContent = S[d.k] ? d.b : d.a;
    });
    showFault();
    scene.setDial(S.mode);
    all('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === S.mode));
    all('[data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === S.act));
    all('[data-v]').forEach(b => b.classList.toggle('on', (b.dataset.v === 's') === S.mir));
    all('[data-s]').forEach(li => li.classList.toggle('on', li.dataset.s === S.sel));
    $('g').className = S.blk ? 'ghost' : '';
    $('x').textContent = S.ext ? c.t('Volver a montar {ref}', { ref: parts[S.ext].ref }) : c.t('Extraer componente seleccionado');
    $('snd').textContent = isMuted() ? c.t('Pitido: silenciado') : c.t('Pitido: activado');
    S.last = '';
    if (measure.read()?.[0][3]) beep();
  }

  /* Apoya la punta activa en un componente o en una pastilla */
  function choosePart(u) {
    const e = escapeHtml;
    info.innerHTML = '<b>' + e(u.ref) + ' · ' + e(u.name) + '.</b> ' + e(u.info) + ' <b>' + e(c.t('Propiedades:')) + '</b> ' + e(u.pr) + '. <b>' + e(c.t('Avería típica:')) + '</b> ' + e(u.bad);
    if (S.act === 'b') {
      S.blk = u.key;
      S.bp = null;
      if (!S.sel && S.rp == null) S.sel = u.key;
    } else {
      S.sel = u.key;
      S.rp = null;
    }
    S.hold = 0;
    place();
    ui();
  }
  function choosePad(i) {
    if (S.act === 'b') {
      S.bp = i;
      S.blk = null;
    } else {
      S.rp = i;
      S.sel = null;
    }
    S.hold = 0;
    info.textContent = measure.name({ pad: measure.pads[i] }) + '. ' + c.t('Punto de conexión sobre el cobre: aquí puedes apoyar una punta del multímetro.');
    place();
    ui();
  }

  /* Controles */
  const unsafe = () => c.live(S) || isCharged(c, S); // no se puede soldar
  stepList($('steps'), c.seq.map(k => parts[k]), choosePart);
  const onClick = (selector, fn) => all(selector).forEach(b => { b.onclick = () => fn(b); });
  onClick('[data-b]', b => {
    const d = c.btns[b.dataset.b];
    if (d.pw && !S[d.k] && S.ext) {
      note(text.remount);
      return;
    }
    S[d.k] = !S[d.k];
    if (d.pw && c.bulk) S.dis = false;
    ui();
  });
  onClick('[data-r="dis"]', () => {
    if (c.live(S)) note(c.t('Desenchufa primero: no se descarga un condensador con la red conectada.'));
    else S.dis = true;
  });
  onClick('[data-m]', b => { S.mode = b.dataset.m; ui(); });
  onClick('[data-p]', b => { S.act = b.dataset.p; ui(); });
  onClick('[data-v]', b => { S.mir = b.dataset.v === 's'; ui(); });
  select.onchange = () => {
    S.f = select.value;
    S.fixed = null;
    ui();
  };
  $('fix').onclick = () => {
    if (!S.f) {
      note(c.t('No hay ninguna avería activa que reparar.'));
      return;
    }
    if (unsafe()) {
      note(text.repairLive);
      return;
    }
    S.fixed = faultData(c, S, parts, S.f);
    // Quien use el laboratorio (el sitio, para guardar el intento) sabe qué avería se reparó y qué componente
    // tenía el alumno extraído o en la punta roja
    options.onRepair?.({ fault: S.f, part: S.ext ?? S.sel ?? null });
    S.f = '';
    select.value = '';
    if (S.ext) {
      S.ext = null;
      place();
    }
    ui();
  };
  $('g').onclick = () => {
    S.blk = null;
    S.bp = null;
    place();
    ui();
  };
  $('x').onclick = () => {
    if (S.ext) S.ext = null;
    else if (!S.sel) {
      note(c.t('Selecciona primero un componente con la punta roja.'));
      return;
    } else if (unsafe()) {
      note(text.extractLive);
      return;
    } else {
      S.ext = S.sel;
      if (S.blk && S.blk !== S.sel) S.blk = null;
    }
    place();
    ui();
  };
  $('snd').onclick = () => { toggleMute(); ui(); };
  $('mv').onclick = () => { $('mv').textContent = scene.toggleDrag() ? c.t('Arrastre en 3D: mover') : c.t('Arrastre en 3D: girar'); };
  $('l').onclick = () => { $('l').textContent = scene.toggleLabels() ? c.t('Ocultar etiquetas') : c.t('Mostrar etiquetas'); };
  scene.bindButtons(all('button[data-p3]'));
  scene.onPick(choosePart);

  const view = createView2d($('2d'), all('button[data-z]'), {
    c, S, parts, measure, CW, CH,
    actions: {
      part: choosePart,
      pad: choosePad,
      meter(zone) {
        if (zone[4] === 'm') S.mode = zone[5];
        else S.act = zone[5];
        ui();
      },
    },
  });

  ui();
  place();
  scene.setScreen('----', S.mode);

  /* Animación */
  const condition = name => name !== 'no' && !!c.cd[name](S);
  let last = performance.now(), destroyed = false;

  const inRed = warning => warning === 1 || (warning === 2 && c.dangerInRed !== false);
  function showReading([reading, full]) {
    const key = full + reading[0] + S.mode;
    if (key === S.last) return;
    S.last = key;
    scene.setScreen(reading[0], S.mode, reading[3]);
    message.textContent = full;
    message.className = 'msg' + (inRed(reading[2]) ? ' ko' : '');
    S.rd = [reading[0], full, inRed(reading[2]), reading[3]];
  }
  function inView() {
    const r = root.getBoundingClientRect();
    return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight;
  }

  function tick() {
    if (destroyed || !inView() || !scene.fit()) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    S.time += dt;
    stepBulk(c, S, dt);
    scene.flow(S.time, condition);
    c.anim?.(S, scene.K);
    view.draw(S.time, condition);
    $('st').innerHTML = [bulkStatus(c, S), c.status && statusHtml(c.status(S))].filter(Boolean).join(' &nbsp; ');
    const reading = now > S.hold ? measure.read() : null;
    if (reading) showReading(reading);
    scene.render();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    scene.destroy();
    tipHide();
    root.replaceChildren();
  }

  return { tick, destroy };
}
