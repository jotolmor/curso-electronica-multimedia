// Árbol del asistente de diagnóstico: t texto; y y n, a dónde lleva cada respuesta. Sin ellas es un resultado.
export default {
  s: { t: 'Con el multímetro, ¿llega la tensión correcta a la entrada del equipo (enchufe, cable o adaptador)?', y: 'fus', n: 'e1' },
  e1: { t: 'Resultado: el fallo está fuera del equipo. Sustituye el cable o el adaptador y vuelve a probar.' },
  fus: { t: 'Con el equipo desenchufado y el condensador principal descargado: ¿el fusible tiene continuidad?', y: 'hv', n: 'sh' },
  sh: { t: 'En modo diodo, ¿encuentras un cortocircuito en el puente rectificador o entre drenador y fuente del MOSFET primario?', y: 'e2', n: 'e3' },
  e2: { t: 'Resultado: sustituye el componente en corto y revisa la resistencia de sensado, el zener de puerta y el controlador PWM. Arranca con bombilla en serie.' },
  e3: {
    t: 'Resultado: revisa también el varistor y el condensador principal. Si todo mide bien, repón el fusible con uno del mismo valor y tipo y arranca con bombilla en serie.',
  },
  hv: { t: 'Con las precauciones de la lección 01: ¿hay entre 310 y 325 V en continua en el condensador principal?', y: 'out', n: 'e4' },
  e4: { t: 'Resultado: la tensión no llega al condensador. Revisa la NTC de arranque, el puente rectificador, las bobinas del filtro de entrada y las pistas agrietadas.' },
  out: { t: '¿Hay tensión en las salidas del secundario?', y: 'stb', n: 'vcc' },
  vcc: { t: '¿El controlador PWM recibe su tensión de alimentación (10 a 20 V según modelo)?', y: 'e5', n: 'e6' },
  e5: { t: 'Resultado: el controlador está alimentado y no conmuta, o se protege. Revisa diodos del secundario en corto, optoacoplador, TL431 y el propio controlador.' },
  e6: { t: 'Resultado: revisa las resistencias de arranque (suelen abrirse) y el pequeño electrolítico de alimentación del controlador, que es un fallo muy frecuente.' },
  stb: { t: '¿Las salidas tienen su valor nominal y se mantienen estables con carga?', y: 'e8', n: 'e7' },
  e7: { t: 'Resultado: electrolíticos del secundario con ESR alta. Sustitúyelos por modelos de baja ESR y 105 °C y revisa el lazo de realimentación.' },
  e8: {
    t: 'Resultado: la fuente funciona. La avería está en la placa principal: comprueba reguladores y convertidores, cortos en los raíles, el circuito de encendido y el firmware.',
  },
};
