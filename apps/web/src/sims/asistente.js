// Asistente de diagnóstico: preguntas de sí o no hasta un resultado
import { $ } from '../lib/page.js';
import QUESTIONS from './asistente-preguntas.js';

export default function asistente() {
  let current;
  function go(key) {
    current = QUESTIONS[key];
    $('dgQ').textContent = current.t;
    $('dgY').style.display = $('dgN').style.display = current.y ? '' : 'none';
  }
  $('dgY').onclick = () => go(current.y);
  $('dgN').onclick = () => go(current.n);
  $('dgR').onclick = () => go('s');
  go('s');
}
