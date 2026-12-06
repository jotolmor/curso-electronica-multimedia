// Asistente de diagnóstico: preguntas de sí o no hasta un resultado
import { $ } from '../lib/page.js';
import { lang } from '../lib/i18n.js';
import QUESTIONS_EN from './asistente-preguntas.en.js';
import QUESTIONS_ES from './asistente-preguntas.js';

const QUESTIONS = lang === 'en' ? QUESTIONS_EN : QUESTIONS_ES;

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
