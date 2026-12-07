// Vista 2D de una placa: pistas de cobre con tensión y corriente, componentes, puntas y multímetro
import { DIR } from './controls.js';
import { METER_H, meter2d, zoneAt } from './meter2d.js';
import { tipHide, tipShow } from './tooltip.js';

const COLOR = { a: '#ff9800', h: '#ff5252', s: '#69d27a', g: '#42a5f5', r: '#dfe6ea' };

/* c es la configuración, S el estado, parts los datos de cada componente y measure las medidas.
   actions: { part(datos), pad(índice), meter(zona) }, lo que ocurre al pulsar cada cosa. */
export function createView2d(canvas, zoomButtons, { c, S, parts, measure, CW, CH, actions }) {
  const x2 = canvas.getContext('2d');
  const { pads } = measure;
  const HW = c.W / 2, HD = c.D / 2;
  const byKey = Object.fromEntries(c.parts.map(p => [p.k, p]));
  let zones = [];
  const coarse = window.matchMedia('(pointer: coarse)').matches;

  // De coordenadas de la placa a píxeles. Por la cara de cobre se ve en espejo.
  const mx = x => ((S.mir ? -x : x) + HW) / c.W * CW;
  const mz = z => (z + HD) / c.D * CH;

  /* Encuadre: ampliación z y desplazamiento ox, oy */
  const V = { z: 1, ox: 0, oy: 0, moved: false, down: null };
  function clamp() {
    const m = (V.z - 0.25) / 2;
    V.ox = Math.max(-CW * m, Math.min(CW * m, V.ox));
    V.oy = Math.max(-CH * m, Math.min(CH * m, V.oy));
    // Con el dedo como puntero principal decide touchmove (más abajo), para que el multímetro siempre desplace la página
    canvas.style.touchAction = V.z > 1 && !coarse ? 'none' : '';
    canvas.style.cursor = V.z > 1 ? 'grab' : 'pointer';
  }
  const toView = q => (q ? [(q[0] - CW / 2) * V.z + CW / 2 + V.ox, (q[1] - CH / 2) * V.z + CH / 2 + V.oy] : q);
  const fromView = (px, py) => [(px - CW / 2 - V.ox) / V.z + CW / 2, (py - CH / 2 - V.oy) / V.z + CH / 2];
  function zoom(factor, px = CW / 2, py = CH / 2) {
    const z = Math.max(1, Math.min(6, V.z * factor)), k = z / V.z;
    V.ox = px - CW / 2 - (px - CW / 2 - V.ox) * k;
    V.oy = py - CH / 2 - (py - CH / 2 - V.oy) * k;
    V.z = z;
    clamp();
  }
  function move(dir, step) {
    V.ox += dir[0] * CW * step;
    V.oy -= dir[1] * CH * step;
    clamp();
  }

  /* Qué hay bajo el puntero */
  function position(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * CW, (e.clientY - r.top) / r.height * (CH + METER_H)];
  }
  function padAt(e, reach = 13) {
    const q = position(e);
    if (q[1] > CH) return -1;
    const [px, py] = fromView(q[0], q[1]);
    let best = -1, distance = reach;
    pads.forEach((p, i) => {
      const d = Math.hypot(px - mx(p.x), py - mz(p.z));
      if (d < distance) { distance = d; best = i; }
    });
    return best;
  }
  function partAt(e) {
    const q = position(e);
    if (q[1] > CH) return null;
    const [px, py] = fromView(q[0], q[1]);
    const p = c.parts.find(p => Math.abs(px - mx(p.x)) <= p.sz[0] / c.W * CW / 2 + 6 && Math.abs(py - mz(p.z)) <= p.sz[1] / c.D * CH / 2 + 6);
    return p ? parts[p.k] : null;
  }

  canvas.addEventListener('wheel', e => {
    const q = position(e);
    if (q[1] > CH) return;
    e.preventDefault();
    zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, q[0], q[1]);
  }, { passive: false });
  canvas.addEventListener('pointerdown', e => {
    const q = position(e);
    V.moved = false;
    V.down = e.pointerType !== 'touch' && q[1] <= CH ? [q[0], q[1], V.ox, V.oy] : null; // los dedos, en touchmove
  });

  /* Con los dedos: uno mueve la placa ampliada y dos la amplían. En lo demás (placa entera o sobre el multímetro) el
     gesto es del navegador y desplaza la página. */
  let finger = null, pinch = null;
  function pair(e) {
    const a = position(e.touches[0]), b = position(e.touches[1]);
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
  }
  function touches(e) {
    finger = pinch = null;
    if (e.touches.length === 2) pinch = pair(e);
    else if (e.touches.length === 1) {
      const q = position(e.touches[0]);
      if (e.type === 'touchstart') V.moved = false;
      if (q[1] <= CH && V.z > 1) finger = [q[0], q[1], V.ox, V.oy];
    }
  }
  for (const type of ['touchstart', 'touchend', 'touchcancel']) canvas.addEventListener(type, touches, { passive: true });
  canvas.addEventListener('touchmove', e => {
    if (pinch && e.touches.length === 2) {
      e.preventDefault();
      const now = pair(e);
      zoom(now.d / pinch.d, pinch.x, pinch.y);
      V.ox += now.x - pinch.x;
      V.oy += now.y - pinch.y;
      clamp();
      pinch = now;
      V.moved = true;
    } else if (finger && e.touches.length === 1) {
      e.preventDefault();
      const q = position(e.touches[0]), dx = q[0] - finger[0], dy = q[1] - finger[1];
      if (Math.abs(dx) + Math.abs(dy) > 6) V.moved = true;
      if (V.moved) {
        V.ox = finger[2] + dx;
        V.oy = finger[3] + dy;
        clamp();
      }
    }
  }, { passive: false });
  canvas.addEventListener('pointermove', e => {
    if (V.down && e.buttons) {
      const q = position(e), dx = q[0] - V.down[0], dy = q[1] - V.down[1];
      if (Math.abs(dx) + Math.abs(dy) > 6) V.moved = true;
      if (V.moved) {
        V.ox = V.down[2] + dx;
        V.oy = V.down[3] + dy;
        clamp();
      }
    }
    const i = padAt(e);
    if (i >= 0) {
      tipShow(e, measure.name({ pad: pads[i] }), S.act === 'b' ? c.t('Pulsa para apoyar aquí la punta negra.') : c.t('Pulsa para apoyar aquí la punta roja.'));
      return;
    }
    const u = partAt(e);
    if (u) tipShow(e, u.ref + ' · ' + u.name, u.pr);
    else tipHide();
  });
  canvas.addEventListener('pointerup', () => { V.down = null; });
  canvas.addEventListener('pointerleave', tipHide);
  canvas.addEventListener('click', e => {
    if (V.moved) { V.moved = false; return; } // era un arrastre
    const q = position(e), zone = zoneAt(zones, q[0], q[1]);
    if (zone) { actions.meter(zone); return; }
    let i = padAt(e);
    if (i >= 0) { actions.pad(i); return; }
    const u = partAt(e);
    if (u) { actions.part(u); return; }
    // Un dedo es menos preciso que el ratón: si no ha dado en nada, vale la pastilla a menos de 22 px de pantalla
    if (e.pointerType !== 'touch') return;
    i = padAt(e, 22 / (canvas.getBoundingClientRect().width / CW * V.z));
    if (i >= 0) actions.pad(i);
  });
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', e => {
    const dir = e.key.length > 1 ? DIR[e.key] : null;
    if (dir) {
      e.preventDefault();
      move(dir, 0.08);
    } else if (e.key === '+' || e.key === '-') {
      e.preventDefault();
      zoom(e.key === '+' ? 1.2 : 1 / 1.2);
    }
  });
  for (const b of zoomButtons) {
    b.onclick = () => {
      const a = b.getAttribute('data-z');
      if (a === 'fit') {
        Object.assign(V, { z: 1, ox: 0, oy: 0 });
        clamp();
      } else if (DIR[a]) move(DIR[a], 0.12);
      else zoom(a === 'in' ? 1.4 : 1 / 1.4);
    };
  }

  /* Dibujo */
  function trace(n) {
    x2.beginPath();
    n[0].forEach((q, i) => (i ? x2.lineTo(mx(q[0]), mz(q[1])) : x2.moveTo(mx(q[0]), mz(q[1]))));
  }
  function circle(x, y, r) {
    x2.beginPath();
    x2.arc(x, y, r, 0, 7);
  }
  function solderPad(q, r) {
    x2.fillStyle = '#d9a066';
    circle(mx(q[0]), mz(q[1]), r);
    x2.fill();
    x2.fillStyle = '#0b2e1f';
    circle(mx(q[0]), mz(q[1]), r * 0.38);
    x2.fill();
  }

  function drawIsolation() {
    const left = mx(-HW), a = mx(c.split), b = mx(c.split + 0.4);
    x2.fillStyle = 'rgba(198,40,40,0.16)';
    x2.fillRect(Math.min(left, a), 0, Math.abs(a - left), CH);
    x2.fillStyle = 'rgba(255,255,255,0.14)';
    x2.fillRect(Math.min(a, b), 0, Math.abs(b - a), CH);
    if (!c.slot) return;
    const [x0, z0, x1, z1] = c.slot; // ranura fresada en la barrera
    x2.fillStyle = '#07261a';
    x2.fillRect(Math.min(mx(x0), mx(x1)), mz(z0), Math.abs(mx(x1) - mx(x0)), mz(z1) - mz(z0));
  }

  function drawZoneLabels() {
    x2.font = 'bold 13px sans-serif';
    (c.zones || []).forEach(([text, , x], i) => {
      x2.fillStyle = i ? '#9fe3d8' : '#ffb3ab';
      x2.fillText(text, mx(x), CH - 8);
    });
  }

  function drawTraces(time, condition) {
    c.nets.forEach(n => {
      trace(n);
      x2.strokeStyle = S.mir ? '#c98a4b' : 'rgba(201,138,75,0.45)';
      x2.lineWidth = n[1] + 3;
      x2.stroke();
    });
    // Pistas con tensión
    c.nets.forEach(n => {
      if (!condition(n[4])) return;
      trace(n);
      x2.strokeStyle = COLOR[n[2]];
      x2.globalAlpha = 0.55;
      x2.lineWidth = Math.max(2, n[1] - 4);
      x2.stroke();
      x2.globalAlpha = 1;
    });
    // Pistas con corriente: trazo en movimiento y flechas
    c.nets.forEach(n => {
      if (!condition(n[5])) return;
      trace(n);
      x2.strokeStyle = COLOR[n[2]];
      x2.lineWidth = Math.max(2.5, n[1] - 5);
      x2.setLineDash([9, 13]);
      x2.lineDashOffset = -time * 20;
      x2.stroke();
      x2.setLineDash([]);
      x2.fillStyle = '#fff';
      for (let i = 1; i < n[0].length; i++) {
        const a = n[0][i - 1], b = n[0][i], ax = mx(a[0]), ay = mz(a[1]), bx = mx(b[0]), by = mz(b[1]);
        if (Math.hypot(bx - ax, by - ay) < 46) continue;
        x2.save();
        x2.translate((ax + bx) / 2, (ay + by) / 2);
        x2.rotate(Math.atan2(by - ay, bx - ax));
        x2.beginPath();
        x2.moveTo(8, 0);
        x2.lineTo(-5, -6);
        x2.lineTo(-5, 6);
        x2.closePath();
        x2.fill();
        x2.restore();
      }
    });
    c.nets.forEach(n => {
      const r = n[1] > 5 ? 7 : 5;
      if (n[3].includes('s')) solderPad(n[0][0], r);
      if (n[3].includes('e')) solderPad(n[0][n[0].length - 1], r);
    });
    (c.pads || []).forEach(q => solderPad(q, 6));
  }

  function drawJumpers() {
    (c.jp || []).forEach(j => {
      const [dx, dy] = j[3] || [16, 4];
      solderPad(j[0], 5);
      solderPad(j[1], 5);
      x2.strokeStyle = S.mir ? 'rgba(255,255,255,0.5)' : '#e8e8e8';
      x2.lineWidth = S.mir ? 1.5 : 3;
      x2.setLineDash(S.mir ? [4, 4] : []);
      x2.beginPath();
      x2.moveTo(mx(j[0][0]), mz(j[0][1]));
      x2.lineTo(mx(j[1][0]), mz(j[1][1]));
      x2.stroke();
      x2.setLineDash([]);
      x2.fillStyle = '#fff';
      x2.fillText(j[2], (mx(j[0][0]) + mx(j[1][0])) / 2 + dx, (mz(j[0][1]) + mz(j[1][1])) / 2 + dy);
    });
  }

  function drawPart(p, time) {
    const w = p.sz[0] / c.W * CW, h = p.sz[1] / c.D * CH, cx = mx(p.x), cy = mz(p.z), k = p.k;
    x2.strokeStyle = S.mir ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.9)';
    x2.lineWidth = 1.5;
    x2.setLineDash(S.mir ? [5, 4] : []);
    if (p.rnd) {
      circle(cx, cy, w / 2);
      x2.stroke();
    } else x2.strokeRect(cx - w / 2, cy - h / 2, w, h);
    x2.setLineDash([]);
    x2.fillStyle = '#fff';
    x2.fillText(p.ref, cx, cy - h / 2 - 5);
    if (S.f && c.faults[S.f].c === k) { // aro rojo del componente averiado
      x2.strokeStyle = 'rgba(255,60,60,' + (0.55 + 0.45 * Math.sin(time * 6)) + ')';
      x2.lineWidth = 4;
      circle(cx, cy, Math.max(w, h) / 2 + 9);
      x2.stroke();
    }
    const order = c.seq.indexOf(k);
    if (order >= 0) {
      x2.fillStyle = '#ffd54f';
      circle(cx - w / 2, cy + h / 2, 9);
      x2.fill();
      x2.fillStyle = '#111';
      x2.fillText(order + 1, cx - w / 2, cy + h / 2 + 4);
    }
    const both = k === S.sel && k === S.blk;
    if (k === S.sel) {
      x2.fillStyle = '#ff1744';
      circle(cx - (both ? 7 : 0), cy, 6);
      x2.fill();
    }
    if (k === S.blk) {
      x2.fillStyle = '#000';
      x2.strokeStyle = '#fff';
      x2.lineWidth = 1.5;
      circle(cx + (both ? 7 : 0), cy, 6);
      x2.fill();
      x2.stroke();
    }
  }

  /* Rodea las pastillas elegidas y devuelve dónde acaba cada cable: [roja, negra] */
  function drawProbes() {
    const { sel, blk, ext, rp, bp } = S;
    const onPad = i => [mx(pads[i].x), mz(pads[i].z)];
    const onPart = (k, dx) => [mx(byKey[k].x) + dx, mz(byKey[k].z)];
    let red = null, black = null;
    if (rp != null) red = onPad(rp);
    else if (sel) red = onPart(sel, blk === sel ? -7 : 0);
    if (bp != null) black = onPad(bp);
    else if (blk) black = onPart(blk, blk === sel ? 7 : 0);
    else if (red) {
      if (sel && sel === ext) black = [red[0] + 14, red[1]];
      else {
        const g = measure.autoGround();
        black = [mx(g[0]), mz(g[1])];
      }
    }
    [[rp, '#ff1744'], [bp, '#ffffff']].forEach(([i, color]) => {
      if (i == null) return;
      x2.strokeStyle = color;
      x2.lineWidth = 3;
      circle(mx(pads[i].x), mz(pads[i].z), 11);
      x2.stroke();
    });
    return [red, black];
  }

  /* condition(nombre) dice si se cumple una condición de la placa (tensión o corriente en una pista) */
  function draw(time, condition) {
    x2.setLineDash([]);
    x2.fillStyle = S.mir ? '#0f4f33' : '#156a45';
    x2.fillRect(0, 0, CW, CH);
    x2.save();
    x2.beginPath();
    x2.rect(0, 0, CW, CH);
    x2.clip();
    x2.translate(CW / 2 + V.ox, CH / 2 + V.oy);
    x2.scale(V.z, V.z);
    x2.translate(-CW / 2, -CH / 2);
    x2.lineCap = 'round';
    x2.lineJoin = 'round';
    if (c.split !== undefined) drawIsolation();
    drawTraces(time, condition);
    x2.font = 'bold 12px monospace';
    x2.textAlign = 'center';
    drawJumpers();
    c.parts.forEach(p => drawPart(p, time));
    drawZoneLabels();
    x2.font = 'bold 13px sans-serif';
    x2.fillStyle = '#fff';
    x2.textAlign = S.mir ? 'right' : 'left';
    x2.fillText(S.mir ? c.t('CARA DE COBRE (en espejo)') : c.t('CARA DE COMPONENTES'), S.mir ? CW - 10 : 10, 16);
    const [red, black] = drawProbes();
    x2.restore();
    const r = S.rd;
    zones = meter2d(x2, CW, CH, {
      mode: S.mode, act: S.act,
      disp: r ? r[0] : '----',
      text: r ? r[1] : c.t('Pulsa un componente del trazado para medirlo. El modo y la punta se eligen en el propio multímetro.'), t: c.t,
      warn: r ? r[2] : 0, beep: r ? r[3] : 0,
      red: toView(red), black: toView(black),
    });
  }

  return { draw };
}
