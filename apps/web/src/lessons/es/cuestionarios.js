// Cuestionario de cada lección: [pregunta, respuestas, índice de la correcta, explicación]
export default {
  seguridad: [
    ['¿A qué tensión se carga el condensador principal de una fuente conmutada con red de 230 V?', ['230 V', 'Unos 325 V', '12 V'], 1, 'Se carga al valor de pico: 230 × √2.'],
    [
      '¿Por qué no debes conectar la masa del osciloscopio a la zona primaria?',
      ['Porque la masa está unida a tierra y provoca un cortocircuito', 'Porque la lectura sale invertida', 'Porque la sonda es demasiado lenta'],
      0,
      'Usa transformador de aislamiento o sonda diferencial.',
    ],
    [
      '¿Cómo se descarga correctamente un condensador de alta tensión?',
      ['Con un destornillador', 'Con una resistencia de potencia y comprobando con el multímetro', 'Esperando diez segundos'],
      1,
      'El destornillador daña el condensador y las pistas.',
    ],
  ],
  fundamentos: [
    ['Una resistencia de 1 kΩ con 5 V aplicados. ¿Qué corriente circula?', ['5 A', '5 mA', '0,2 mA'], 1, 'I = V / R = 5 / 1000.'],
    ['Dos resistencias de 10 kΩ en paralelo equivalen a', ['20 kΩ', '10 kΩ', '5 kΩ'], 2, 'Dos iguales en paralelo dan la mitad.'],
    ['¿Qué potencia disipa una resistencia de 100 Ω con 10 V?', ['1 W', '0,1 W', '10 W'], 0, 'P = V² / R = 100 / 100.'],
  ],
  pasivos: [
    ['Un condensador marcado 104 vale', ['104 pF', '100 nF', '10 µF'], 1, '10 seguido de cuatro ceros en pF.'],
    ['Divisor con Vin = 12 V, R1 = 10 kΩ y R2 = 5 kΩ. ¿Vout?', ['4 V', '6 V', '8 V'], 0, '12 × 5 / 15.'],
    ['¿Cuánto tarda aproximadamente un condensador en cargarse por completo?', ['1τ', '5τ', '0,5τ'], 1, 'A 5τ supera el 99 %.'],
  ],
  instrumentos: [
    ['¿Cómo se mide la corriente?', ['En paralelo', 'En serie, abriendo el circuito', 'Sin alimentación'], 1, 'El amperímetro debe ser atravesado por la corriente.'],
    ['En modo diodo, un diodo de silicio sano en directa marca', ['0,5 a 0,7 V', '0 V', '3 V'], 0, 'Cerca de 0 V en ambos sentidos indica corto.'],
    ['Un ciclo ocupa 4 divisiones a 250 µs/div. ¿Frecuencia?', ['4 kHz', '1 kHz', '250 Hz'], 1, 'Periodo de 1 ms.'],
  ],
  soldadura: [
    [
      '¿Dónde se aplica el estaño?',
      ['En la punta del soldador', 'En la unión caliente de patilla y anillo', 'En la patilla antes de calentar'],
      1,
      'La unión debe fundir el estaño.',
    ],
    ['Una soldadura granulada y mate suele ser', ['Correcta', 'Una soldadura fría', 'Exceso de flux'], 1, 'Rehazla con flux.'],
    ['¿Qué facilita desoldar en placas sin plomo?', ['Añadir estaño nuevo con plomo', 'Bajar la temperatura', 'Soplar'], 0, 'Baja el punto de fusión de la mezcla.'],
  ],
  semiconductores: [
    ['LED de 2 V a 20 mA con 5 V. ¿Resistencia?', ['150 Ω', '250 Ω', '100 Ω'], 0, '(5 − 2) / 0,02.'],
    ['Un MOSFET que marca casi 0 V entre drenador y fuente en ambos sentidos está', ['Correcto', 'En cortocircuito', 'Abierto'], 1, 'Es su modo de fallo habitual.'],
    ['¿Qué diodo se usa en la salida de una fuente conmutada?', ['Schottky o rápido', 'Zener', 'LED'], 0, 'Por su conmutación rápida y baja caída.'],
  ],
  analogica: [
    ['Inversor con Rf = 100 kΩ y Rin = 10 kΩ. ¿Ganancia?', ['−10', '11', '−0,1'], 0, '−Rf / Rin.'],
    ['No inversor con los mismos valores. ¿Ganancia?', ['10', '11', '1'], 1, '1 + Rf / Rin.'],
    ['En el 555 astable, aumentar C hace que la frecuencia', ['Suba', 'Baje', 'No cambie'], 1, 'f es inversamente proporcional a C.'],
  ],
  digital: [
    ['Una puerta NAND con A = 1 y B = 1 da', ['1', '0', 'Indeterminado'], 1, 'Es la negación de AND.'],
    ['El decimal 10 en binario es', ['1010', '1100', '0110'], 0, '8 + 2.'],
    ['¿Qué bus necesita resistencias a positivo en sus líneas?', ['SPI', 'I²C', 'UART'], 1, 'SDA y SCL son de colector abierto.'],
  ],
  fuentes: [
    [
      '¿Qué componente transmite la realimentación del secundario al primario con aislamiento?',
      ['El optoacoplador', 'El fusible', 'El puente rectificador'],
      0,
      'Junto con el TL431.',
    ],
    ['La referencia interna del TL431 es de', ['1,25 V', '2,5 V', '5 V'], 1, ''],
    ['Un regulador lineal con 12 V de entrada, 5 V de salida y 1 A disipa', ['5 W', '7 W', '12 W'], 1, '(12 − 5) × 1.'],
  ],
  micro: [
    ['ADC de 10 bits con referencia de 5 V. Resolución aproximada', ['4,9 mV', '49 mV', '0,49 mV'], 0, '5 / 1024.'],
    [
      'Para mover un motor desde una patilla GPIO necesitas',
      ['Conectarlo directamente', 'Un transistor o controlador', 'Un condensador'],
      1,
      'La patilla solo entrega unos miliamperios.',
    ],
    ['Primera comprobación en un microcontrolador que no arranca', ['Alimentación en sus patillas', 'Reprogramarlo', 'Cambiar el cristal'], 0, 'Después reset, reloj y buses.'],
  ],
  diagnostico: [
    [
      '¿Qué se hace antes de aplicar tensión a un equipo averiado?',
      ['Inspección visual y medidas sin alimentación', 'Cambiar todos los condensadores', 'Subir la tensión poco a poco sin límite'],
      0,
      '',
    ],
    [
      'Para localizar un corto en un raíl de 3,3 V inyectas',
      ['12 V sin límite', '3,3 V o menos con corriente limitada', '230 V'],
      1,
      'Nunca superes la tensión nominal del raíl.',
    ],
    ['El fallo se encuentra', ['Entre el último punto correcto y el primero incorrecto', 'Siempre en el fusible', 'En el componente más caro'], 0, ''],
  ],
  averias: [
    ['Fuente que parpadea y tarda en arrancar en frío. Sospecha de', ['Electrolíticos con ESR alta', 'El cable', 'El transformador'], 0, ''],
    [
      'Televisor con sonido y pantalla negra. Prueba rápida',
      ['Linterna sobre la pantalla', 'Cambiar la placa principal', 'Medir el altavoz'],
      0,
      'Si se ve imagen tenue, falla la retroiluminación.',
    ],
    ['Tras reparar una fuente, el primer arranque se hace', ['Directo a red', 'Con bombilla en serie', 'Sin carga y sin fusible'], 1, 'Limita la corriente si queda un corto.'],
  ],
  avanzado: [
    ['En una hoja de datos, los valores máximos absolutos son', ['El punto de trabajo recomendado', 'Límites que no deben alcanzarse', 'Valores típicos'], 1, ''],
    ['En una placa desconocida, cada bobina suele indicar', ['Un convertidor conmutado y su raíl', 'Un filtro de audio', 'Una antena'], 0, ''],
    ['Antes de regrabar una memoria flash debes', ['Guardar una copia de la lectura original', 'Borrarla', 'Desoldar el procesador'], 0, ''],
  ],
};
