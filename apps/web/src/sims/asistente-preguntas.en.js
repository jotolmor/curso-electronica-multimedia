// Traducción de asistente-preguntas.js. Mismas claves; solo cambia el texto.
export default {
  s: { t: 'With the multimeter, does the correct voltage reach the input of the device (plug, cable or adapter)?', y: 'fus', n: 'e1' },
  e1: { t: 'Result: the fault is outside the device. Replace the cable or the adapter and try again.' },
  fus: { t: 'With the device unplugged and the main capacitor discharged: does the fuse have continuity?', y: 'hv', n: 'sh' },
  sh: { t: 'In diode mode, do you find a short circuit in the bridge rectifier or between drain and source of the primary MOSFET?', y: 'e2', n: 'e3' },
  e2: { t: 'Result: replace the shorted component and check the sense resistor, the gate zener and the PWM controller. Start up with a series light bulb.' },
  e3: {
    t: 'Result: also check the varistor and the main capacitor. If everything measures fine, replace the fuse with one of the same rating and type and start up with a series light bulb.',
  },
  hv: { t: 'With the precautions from lesson 01: are there between 310 and 325 V DC on the main capacitor?', y: 'out', n: 'e4' },
  e4: { t: 'Result: the voltage does not reach the capacitor. Check the inrush NTC, the bridge rectifier, the input filter chokes and any cracked traces.' },
  out: { t: 'Is there voltage on the secondary outputs?', y: 'stb', n: 'vcc' },
  vcc: { t: 'Does the PWM controller receive its supply voltage (10 to 20 V depending on the model)?', y: 'e5', n: 'e6' },
  e5: { t: 'Result: the controller is powered and does not switch, or it goes into protection. Check for shorted secondary diodes, the optocoupler, the TL431 and the controller itself.' },
  e6: { t: 'Result: check the startup resistors (they tend to go open) and the small electrolytic that supplies the controller, a very common fault.' },
  stb: { t: 'Do the outputs have their rated value and stay stable under load?', y: 'e8', n: 'e7' },
  e7: { t: 'Result: secondary electrolytics with high ESR. Replace them with low-ESR 105 °C parts and check the feedback loop.' },
  e8: {
    t: 'Result: the power supply works. The fault is on the main board: check regulators and converters, shorts on the rails, the power-on circuit and the firmware.',
  },
};
