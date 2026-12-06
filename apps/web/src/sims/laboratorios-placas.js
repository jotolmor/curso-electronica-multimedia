// Práctica de placas en 3D: inspección visual y los laboratorios de la fuente lineal y del LED con transistor
import { createLab } from '@curso/board-engine';
import { lang } from '../lib/i18n.js';
import { $ } from '../lib/page.js';
import lineal from '../boards/lineal.json';
import transistor from '../boards/transistor.json';
import inspeccion from './inspeccion.js';

export default function laboratoriosPlacas() {
  const ticks = [inspeccion(), createLab($('labLin'), lineal, { lang }).tick, createLab($('labTr'), transistor, { lang }).tick];
  return () => ticks.forEach(tick => tick?.());
}
