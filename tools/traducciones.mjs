// Estado de las traducciones al inglés.
//   node tools/traducciones.mjs                  informe: qué falta, qué está desactualizado y qué no se ha revisado
//   node tools/traducciones.mjs --sellar RUTA…   guarda la huella del español actual (después de traducir o actualizar)
//   node tools/traducciones.mjs --revisada RUTA… marca la traducción como revisada por una persona
// RUTA es la del archivo inglés tal como sale en el informe; «todas» vale por todas las del informe.
// Sellar deja la traducción como no revisada: el español cambió y hay que volver a leerla.
import { check, inventory, loadState, saveState } from './lib/traducciones.mjs';

const [command, ...paths] = process.argv.slice(2);
const items = inventory();
const pick = () => {
  if (paths.includes('todas')) return items;
  const chosen = items.filter(i => paths.includes(i.en));
  const unknown = paths.filter(p => !items.some(i => i.en === p));
  if (unknown.length) {
    console.error('No están en el inventario: ' + unknown.join(', '));
    process.exit(1);
  }
  return chosen;
};

if (command === '--sellar' || command === '--revisada') {
  const state = { public: loadState('public'), private: loadState('private') };
  for (const item of pick()) {
    const which = item.privada ? 'private' : 'public';
    if (item.problemas.includes('falta el archivo')) {
      console.log(`Falta, no se puede ${command === '--sellar' ? 'sellar' : 'revisar'}: ${item.en}`);
      continue;
    }
    if (command === '--sellar') state[which][item.en] = { origen: item.origen, huella: item.huella, revisada: false };
    else if (!state[which][item.en] || state[which][item.en].huella !== item.huella) {
      console.error(`${item.en}: séllala antes de marcarla como revisada`);
      process.exit(1);
    } else state[which][item.en].revisada = true;
    console.log((command === '--sellar' ? 'Sellada: ' : 'Revisada: ') + item.en);
  }
  saveState('public', state.public);
  if (items.some(i => i.privada)) saveState('private', state.private);
} else if (command) {
  console.error('Uso: node tools/traducciones.mjs [--sellar RUTA… | --revisada RUTA…]');
  process.exit(1);
} else {
  const results = check(items);
  const bad = results.filter(r => r.problemas.length);
  for (const r of results) {
    const mark = r.problemas.length ? '✗' : r.revisada ? '✓' : '·';
    console.log(`${mark} ${r.en}${r.problemas.length ? '' : r.revisada ? '' : '  (sin revisar)'}`);
    for (const p of r.problemas) console.log('    ' + p);
  }
  const pending = results.filter(r => !r.revisada).length;
  console.log(`\n${results.length} traducciones: ${bad.length} con problemas, ${pending} sin revisar.`);
  process.exit(bad.length ? 1 : 0);
}
