// Lecciones completadas. Siempre se guardan en el navegador; con la sesión abierta, además, en el servidor
// (account.js pone la función que las envía con syncWith).
const KEY = 'curso-elec';
let done = {};
try {
  done = JSON.parse(localStorage.getItem(KEY)) || {};
} catch { /* sin almacenamiento, el progreso dura lo que dure la página abierta */ }

const listeners = [];
let remote = null;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(done));
  } catch { /* igual que al leer */ }
  listeners.forEach(fn => fn());
}

export const isDone = id => !!done[id];

/* Las completadas, como las guarda el navegador: { lección: true } */
export const completed = () => Object.fromEntries(Object.keys(done).filter(id => done[id]).map(id => [id, true]));

export function toggleDone(id) {
  done[id] = !done[id];
  save();
  remote?.(id, done[id]);
}

/* Pone el progreso que viene del servidor */
export function replaceProgress(lessons) {
  done = { ...lessons };
  save();
}

/* fn() cada vez que cambia el progreso */
export const onProgress = fn => listeners.push(fn);

/* fn(lección, completada) cada vez que se marca o desmarca una; null para dejar de enviarlas */
export const syncWith = fn => { remote = fn; };
