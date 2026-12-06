// Multímetro dibujado debajo de la vista 2D: pantalla, modos, selección de punta y cables hasta los puntos de medida

/* Altura que ocupa el multímetro debajo de la placa */
export const METER_H = 130;

export function wrapText(x, text, X, Y, W, lineHeight, maxLines) {
  const words = String(text).split(' ');
  let line = '', n = 0;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (x.measureText(t).width > W && line) {
      x.fillText(line, X, Y + n * lineHeight);
      n++;
      line = w;
      if (n >= maxLines) return;
    } else line = t;
  }
  if (line && n < maxLines) x.fillText(line, X, Y + n * lineHeight);
}

function rrect(x, X, Y, W, H, r) {
  x.beginPath();
  x.moveTo(X + r, Y);
  x.arcTo(X + W, Y, X + W, Y + H, r);
  x.arcTo(X + W, Y + H, X, Y + H, r);
  x.arcTo(X, Y + H, X, Y, r);
  x.arcTo(X, Y, X + W, Y, r);
  x.closePath();
}

/* o: { mode, act, disp, text, warn, beep, red, black }, con red y black como puntos [x, y] o null.
   Devuelve las zonas que se pueden pulsar: [x, y, ancho, alto, 'm' modo | 'p' punta, valor]. */
export function meter2d(x, CW, CH, o) {
  const Y = CH, X = 12, W = 336, H = 114, zones = [];
  x.setLineDash([]);
  x.globalAlpha = 1;
  x.fillStyle = '#16242a';
  x.fillRect(0, Y, CW, METER_H);
  rrect(x, X, Y + 8, W, H, 10);
  x.fillStyle = '#f2b705';
  x.fill();
  rrect(x, X + 6, Y + 14, W - 12, H - 12, 7);
  x.fillStyle = '#23272b';
  x.fill();

  x.fillStyle = '#b9c7a3';
  x.fillRect(X + 14, Y + 22, 196, 56);
  x.fillStyle = '#1a1a1a';
  x.textAlign = 'left';
  x.font = 'bold 12px monospace';
  x.fillText({ dc: 'V DC', ac: 'V AC', ohm: o.t('CONTINUIDAD'), dio: o.t('DIODO') }[o.mode], X + 20, Y + 36);
  x.textAlign = 'right';
  if (o.beep) x.fillText(o.t('))) PITIDO'), X + 204, Y + 36);
  x.font = 'bold ' + (o.disp.length > 7 ? 26 : 34) + 'px monospace';
  x.fillText(o.disp, X + 204, Y + 70);

  [['dc', o.t('V continua')], ['ac', o.t('V alterna')], ['ohm', o.t('Continuidad')], ['dio', o.t('Diodo')]].forEach((m, i) => {
    const bx = X + 218, by = Y + 20 + i * 22, on = o.mode === m[0];
    x.fillStyle = on ? '#4fc4b4' : '#3a4248';
    x.fillRect(bx, by, 104, 19);
    x.fillStyle = on ? '#06231f' : '#fff';
    x.font = 'bold 12px sans-serif';
    x.textAlign = 'center';
    x.fillText(m[1], bx + 52, by + 14);
    zones.push([bx, by, 104, 19, 'm', m[0]]);
  });
  [['r', o.t('Punta roja'), '#d50000'], ['b', o.t('Punta negra'), '#000']].forEach((q, i) => {
    const bx = X + 14 + i * 100, by = Y + 86, on = o.act === q[0];
    x.fillStyle = q[2];
    x.fillRect(bx, by, 96, 22);
    x.strokeStyle = on ? '#ffd54f' : '#888';
    x.lineWidth = on ? 3 : 1;
    x.strokeRect(bx, by, 96, 22);
    x.fillStyle = '#fff';
    x.font = 'bold 12px sans-serif';
    x.textAlign = 'center';
    x.fillText(q[1], bx + 48, by + 15);
    zones.push([bx, by, 96, 22, 'p', q[0]]);
  });

  x.textAlign = 'left';
  x.fillStyle = o.warn ? '#ff8a80' : '#fff';
  x.font = '14px sans-serif';
  wrapText(x, o.text, X + W + 64, Y + 30, CW - (X + W + 78), 19, 5);

  function lead(jack, target, color) {
    const t = target || [jack[0] + 30, jack[1]];
    const path = () => {
      x.beginPath();
      x.moveTo(jack[0], jack[1]);
      x.bezierCurveTo(jack[0] + 60, jack[1], t[0], t[1] + 110, t[0], t[1]);
    };
    x.lineCap = 'round';
    path();
    x.strokeStyle = 'rgba(255,255,255,0.8)';
    x.lineWidth = 6;
    x.stroke();
    path();
    x.strokeStyle = color;
    x.lineWidth = 3.5;
    x.stroke();
    x.fillStyle = color;
    x.strokeStyle = '#fff';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(t[0], t[1], 6, 0, 7);
    x.fill();
    x.stroke();
    x.fillStyle = color;
    x.beginPath();
    x.arc(jack[0], jack[1], 7, 0, 7);
    x.fill();
    x.stroke();
  }
  lead([X + W, Y + 86], o.black, '#111');
  lead([X + W, Y + 40], o.red, '#ff1744');
  return zones;
}

export function zoneAt(zones, px, py) {
  return zones.find(z => px >= z[0] && px <= z[0] + z[2] && py >= z[1] && py <= z[1] + z[3]) ?? null;
}
