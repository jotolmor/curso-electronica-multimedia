// Entrada que construye lab.test.mjs: deja el motor y unas placas al alcance de la prueba
import { createLab } from '@curso/board-engine';
import minima from '../../../packages/board-schema/test/minima.json';
import conmutada from '../src/boards/conmutada.json';
import lineal from '../src/boards/lineal.json';

Object.assign(window, { createLab, conmutada, lineal, minima });
