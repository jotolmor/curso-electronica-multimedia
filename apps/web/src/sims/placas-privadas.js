// Laboratorios de las placas reales de la práctica 18. La lista la da vite.config.js: [elemento, placa]
import BOARDS from 'virtual:placas-privadas';
import { createLab } from '@curso/board-engine';
import { lang } from '../lib/i18n.js';
import { $ } from '../lib/page.js';

export default function placasPrivadas() {
  const ticks = BOARDS.map(([box, board]) => createLab($(box), board, { lang }).tick);
  return () => ticks.forEach(tick => tick());
}
