// Traducción de es/cuestionarios.js. Mismas lecciones, preguntas y respuestas correctas.
export default {
  seguridad: [
    ['What voltage does the main capacitor of a switch-mode power supply charge to with 230 V mains?', ['230 V', 'About 325 V', '12 V'], 1, 'It charges to the peak value: 230 × √2.'],
    [
      'Why must you not connect the oscilloscope ground to the primary side?',
      ['Because the ground is connected to earth and causes a short circuit', 'Because the reading comes out inverted', 'Because the probe is too slow'],
      0,
      'Use an isolation transformer or a differential probe.',
    ],
    [
      'How do you correctly discharge a high-voltage capacitor?',
      ['With a screwdriver', 'With a power resistor and checking with the multimeter', 'By waiting ten seconds'],
      1,
      'A screwdriver damages the capacitor and the traces.',
    ],
  ],
  fundamentos: [
    ['A 1 kΩ resistor with 5 V applied. What current flows?', ['5 A', '5 mA', '0.2 mA'], 1, 'I = V / R = 5 / 1000.'],
    ['Two 10 kΩ resistors in parallel are equivalent to', ['20 kΩ', '10 kΩ', '5 kΩ'], 2, 'Two equal resistors in parallel give half.'],
    ['What power does a 100 Ω resistor dissipate with 10 V?', ['1 W', '0.1 W', '10 W'], 0, 'P = V² / R = 100 / 100.'],
  ],
  pasivos: [
    ['A capacitor marked 104 is', ['104 pF', '100 nF', '10 µF'], 1, '10 followed by four zeros in pF.'],
    ['Divider with Vin = 12 V, R1 = 10 kΩ and R2 = 5 kΩ. Vout?', ['4 V', '6 V', '8 V'], 0, '12 × 5 / 15.'],
    ['Roughly how long does a capacitor take to charge fully?', ['1τ', '5τ', '0.5τ'], 1, 'At 5τ it exceeds 99%.'],
  ],
  instrumentos: [
    ['How is current measured?', ['In parallel', 'In series, breaking the circuit', 'Unpowered'], 1, 'The current must flow through the ammeter.'],
    ['In diode mode, a healthy silicon diode in forward direction reads', ['0.5 to 0.7 V', '0 V', '3 V'], 0, 'Close to 0 V in both directions indicates a short.'],
    ['One cycle takes 4 divisions at 250 µs/div. Frequency?', ['4 kHz', '1 kHz', '250 Hz'], 1, 'Period of 1 ms.'],
  ],
  soldadura: [
    [
      'Where is the solder applied?',
      ['To the soldering iron tip', 'To the hot joint of lead and pad', 'To the lead before heating'],
      1,
      'The joint must melt the solder.',
    ],
    ['A grainy, dull solder joint is usually', ['Correct', 'A cold joint', 'Too much flux'], 1, 'Redo it with flux.'],
    ['What makes desoldering easier on lead-free boards?', ['Adding fresh leaded solder', 'Lowering the temperature', 'Blowing on it'], 0, 'It lowers the melting point of the mix.'],
  ],
  semiconductores: [
    ['2 V LED at 20 mA with 5 V. Resistor?', ['150 Ω', '250 Ω', '100 Ω'], 0, '(5 − 2) / 0.02.'],
    ['A MOSFET that reads almost 0 V between drain and source in both directions is', ['Fine', 'Shorted', 'Open'], 1, 'It is its usual failure mode.'],
    ['Which diode is used on the output of a switch-mode power supply?', ['Schottky or fast', 'Zener', 'LED'], 0, 'Because of its fast switching and low drop.'],
  ],
  analogica: [
    ['Inverting amplifier with Rf = 100 kΩ and Rin = 10 kΩ. Gain?', ['−10', '11', '−0.1'], 0, '−Rf / Rin.'],
    ['Non-inverting amplifier with the same values. Gain?', ['10', '11', '1'], 1, '1 + Rf / Rin.'],
    ['In the astable 555, increasing C makes the frequency', ['Go up', 'Go down', 'Stay the same'], 1, 'f is inversely proportional to C.'],
  ],
  digital: [
    ['A NAND gate with A = 1 and B = 1 gives', ['1', '0', 'Undefined'], 1, 'It is the negation of AND.'],
    ['Decimal 10 in binary is', ['1010', '1100', '0110'], 0, '8 + 2.'],
    ['Which bus needs pull-up resistors on its lines?', ['SPI', 'I²C', 'UART'], 1, 'SDA and SCL are open-drain (open-collector) lines.'],
  ],
  fuentes: [
    [
      'Which component carries the feedback from the secondary to the primary with isolation?',
      ['The optocoupler', 'The fuse', 'The bridge rectifier'],
      0,
      'Together with the TL431.',
    ],
    ['The internal reference of the TL431 is', ['1.25 V', '2.5 V', '5 V'], 1, ''],
    ['A linear regulator with 12 V in, 5 V out and 1 A dissipates', ['5 W', '7 W', '12 W'], 1, '(12 − 5) × 1.'],
  ],
  micro: [
    ['10-bit ADC with a 5 V reference. Approximate resolution', ['4.9 mV', '49 mV', '0.49 mV'], 0, '5 / 1024.'],
    [
      'To drive a motor from a GPIO pin you need',
      ['To connect it directly', 'A transistor or driver', 'A capacitor'],
      1,
      'The pin only delivers a few milliamps.',
    ],
    ['First check on a microcontroller that does not start', ['Supply on its pins', 'Reprogramming it', 'Replacing the crystal'], 0, 'Then reset, clock and buses.'],
  ],
  diagnostico: [
    [
      'What do you do before applying power to a faulty device?',
      ['Visual inspection and unpowered measurements', 'Replace all the capacitors', 'Raise the voltage slowly with no limit'],
      0,
      '',
    ],
    [
      'To locate a short on a 3.3 V rail you inject',
      ['12 V with no limit', '3.3 V or less with limited current', '230 V'],
      1,
      'Never exceed the rated voltage of the rail.',
    ],
    ['The fault is found', ['Between the last correct point and the first incorrect one', 'Always in the fuse', 'In the most expensive component'], 0, ''],
  ],
  averias: [
    ['A power supply that blinks and is slow to start when cold. Suspect', ['Electrolytics with high ESR', 'The cable', 'The transformer'], 0, ''],
    [
      'Television with sound and a black screen. Quick test',
      ['Flashlight on the screen', 'Replace the main board', 'Measure the speaker'],
      0,
      'If you see a faint picture, the backlight has failed.',
    ],
    ['After repairing a power supply, the first power-up is done', ['Straight to the mains', 'With a bulb in series', 'With no load and no fuse'], 1, 'It limits the current if a short remains.'],
  ],
  avanzado: [
    ['In a datasheet, the absolute maximum ratings are', ['The recommended operating point', 'Limits that must not be reached', 'Typical values'], 1, ''],
    ['On an unfamiliar board, each inductor usually indicates', ['A switching converter and its rail', 'An audio filter', 'An antenna'], 0, ''],
    ['Before reflashing a flash memory you must', ['Keep a copy of the original dump', 'Erase it', 'Desolder the processor'], 0, ''],
  ],
};
