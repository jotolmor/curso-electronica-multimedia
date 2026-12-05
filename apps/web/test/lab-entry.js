// Entrada que construye lab.test.mjs: deja el motor y una placa al alcance de la prueba
import { createLab } from '@curso/board-engine';
import conmutada from '../src/boards/conmutada.js';
import lineal from '../src/boards/lineal.js';

Object.assign(window, { createLab, conmutada, lineal });
