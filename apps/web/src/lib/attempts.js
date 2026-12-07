// Intentos de diagnóstico: con la sesión abierta, cada avería reparada en un laboratorio se guarda en el servidor
// (POST /attempts), si la placa está publicada en la base. Si acertó lo decide la API. Sin API, nada.
import { api, API } from './api.js';
import { signedIn } from './account.js';

let catalog = null;
const published = () => (catalog ??= api('GET', '/catalog').catch(() => {
  catalog = null;
  return { placas: [] };
}));

/* Para createLab(…, { onRepair }). version: la de la placa servida por la API; sin ella, la publicada en el catálogo. */
export function onRepairOf(board, version) {
  if (!API) return undefined;
  return async ({ fault, part }) => {
    if (!signedIn()) return;
    try {
      const v = version ?? (await published()).placas.find(p => p.slug === board.id)?.version;
      if (v) await api('POST', '/attempts', { placa: board.id, version: v, averia: fault, diagnostico: part });
    } catch { /* sin conexión o placa cambiada: el intento no se guarda */ }
  };
}
