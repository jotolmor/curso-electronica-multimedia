// Condensador principal: se carga con la placa alimentada y conserva la carga al desconectarla.
// La placa lo describe en `bulk`: { volts, feeds(S), tau(S) }. Su tensión es S.v y S.dis indica que se está descargando.

const SAFE = 5; // voltios por debajo de los que se puede medir en el primario y soldar

export const isCharged = (c, S) => !!c.bulk && S.v > SAFE;

/* Tensión a la que queda el condensador en el estado S, pasado el tiempo suficiente */
export const settledVolts = (c, S) => (c.bulk?.feeds(S) ? c.bulk.volts : 0);

export function stepBulk(c, S, dt) {
  if (!c.bulk) return;
  if (c.bulk.feeds(S)) S.v += (c.bulk.volts - S.v) * Math.min(1, dt * 4);
  else S.v *= Math.exp(-dt / (S.dis ? 0.3 : c.bulk.tau(S)));
  if (S.v < 0.5) {
    S.v = 0;
    S.dis = false;
  }
}

/* Motivo por el que no se puede medir continuidad en una zona, o null */
export const chargeBlock = (c, S, zone) => (zone === 'p' && isCharged(c, S)
  ? 'El condensador principal sigue cargado a ' + Math.round(S.v) + ' V. Descárgalo antes de medir en el primario.' : null);

export function bulkStatus(c, S) {
  if (!c.bulk) return '';
  const V = Math.round(S.v);
  return 'Condensador principal: <span style="color:var(' + (V > 50 ? '--warn' : '--ok') + ')">' + V + ' V</span> &nbsp; '
    + (V > 50 ? 'PELIGRO: no tocar' : V > SAFE ? 'Aún con carga' : 'Descargado')
    + (c.live(S) ? ' &nbsp; Red conectada' : ' &nbsp; Desenchufada');
}
