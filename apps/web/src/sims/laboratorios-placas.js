// Práctica de placas en 3D: inspección visual y los laboratorios de la fuente lineal y del LED con transistor
import { createLab } from '@curso/board-engine';
import { $ } from '../lib/page.js';
import lineal from '../boards/lineal.js';
import transistor from '../boards/transistor.js';
import inspeccion from './inspeccion.js';

export default function laboratoriosPlacas() {
  const ticks = [inspeccion(), createLab($('labLin'), lineal).tick, createLab($('labTr'), transistor).tick];
  return () => ticks.forEach(tick => tick?.());
}
