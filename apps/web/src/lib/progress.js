// Lecciones completadas, guardadas en el navegador
const KEY = 'curso-elec';
let done = {};
try {
  done = JSON.parse(localStorage.getItem(KEY)) || {};
} catch { /* sin almacenamiento, el progreso dura lo que dure la página abierta */ }

export const isDone = id => !!done[id];

export function toggleDone(id) {
  done[id] = !done[id];
  try {
    localStorage.setItem(KEY, JSON.stringify(done));
  } catch { /* igual que al leer */ }
}
