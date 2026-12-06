// Laboratorio de la lección de seguridad: fuente conmutada
import { createLab } from '@curso/board-engine';
import { lang } from '../lib/i18n.js';
import { $ } from '../lib/page.js';
import conmutada from '../boards/conmutada.json';

export default () => createLab($('labCon'), conmutada, { lang }).tick;
