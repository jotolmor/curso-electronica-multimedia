// Simuladores de cada lección. Cada uno es una función que lo pone en marcha y, si está animado, devuelve la que
// dibuja un fotograma.
import asistente from './asistente.js';
import bases from './bases.js';
import cargaRc from './carga-rc.js';
import colores from './colores.js';
import divisor from './divisor.js';
import flujoCorriente from './flujo-corriente.js';
import ohm from './ohm.js';
import operacional from './operacional.js';
import osciloscopio from './osciloscopio.js';
import puertas from './puertas.js';
import rectificador from './rectificador.js';
import resistenciaLed from './resistencia-led.js';
import taller from './taller.js';
import temporizador555 from './temporizador-555.js';
import transistor from './transistor.js';
import { API } from '../lib/api.js';

export const SIMS = {
  fundamentos: [ohm],
  pasivos: [colores, divisor, cargaRc],
  instrumentos: [osciloscopio],
  semiconductores: [resistenciaLed],
  analogica: [operacional, temporizador555],
  digital: [puertas, bases],
  diagnostico: [asistente],
  sim2d: [flujoCorriente, rectificador, transistor],
  taller: [taller],
};

// Simuladores con three.js, que se descargan al abrir su lección. boxes: los elementos donde se montan. Su default()
// devuelve (o promete) la función que dibuja un fotograma
export const LABS = {
  seguridad: { boxes: ['labCon'], load: () => import('./laboratorio-conmutada.js') },
  // Placas reales: sus elementos los crea el propio módulo (dynamic). Solo se cargan si esta copia tiene placas privadas
  // (__PLACAS_PRIVADAS__, de vite.config.js) o API de donde sacarlas
  ...((__PLACAS_PRIVADAS__ || API) && { modelos: { boxes: [], dynamic: true, load: () => import('./placas-reales.js') } }),
  placa3d: { boxes: ['b3d', 'labLin', 'labTr'], load: () => import('./laboratorios-placas.js') },
};
