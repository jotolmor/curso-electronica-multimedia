// Laboratorio de la lección de seguridad: fuente conmutada
import { createLab } from '@curso/board-engine';
import { $ } from '../lib/page.js';
import conmutada from '../boards/conmutada.js';

export default () => createLab($('labCon'), conmutada).tick;
