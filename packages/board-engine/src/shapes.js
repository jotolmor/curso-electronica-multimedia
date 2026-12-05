// Biblioteca de formas 3D que una placa usa con { "use": nombre, "params": {...} }.
// Cada forma devuelve la lista de piezas básicas que la componen. Una forma entra aquí solo si la usa más de una placa.

/* Cada forma tiene check(params), que devuelve la lista de errores, y pieces(params), sus piezas básicas */
const color = v => typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v);
const name = v => typeof v === 'string' && /^[A-Za-z_][A-Za-z0-9_]*$/.test(v);

export const SHAPES = {
  /* Resistencia de montaje axial con sus bandas de color */
  resistor: {
    check: p => (Array.isArray(p.bands) && p.bands.length >= 3 && p.bands.length <= 6 && p.bands.every(color) ? [] : ['bands: de 3 a 6 colores']),
    pieces: p => [
      { type: 'cyl', args: [0.2, 1.0], mat: '#d9c39a', at: [0, 0.35, 0], flat: true },
      ...p.bands.map((b, i) => ({ type: 'cyl', args: [0.205, 0.09], mat: b, at: [-0.3 + i * 0.2, 0.35, 0], flat: true })),
    ],
  },
  /* LED de 5 mm; su material se llama id para encenderlo desde effects */
  led: {
    check: p => [
      ...(name(p.id) ? [] : ['id: nombre del material']),
      ...(color(p.color) ? [] : ['color: color del encapsulado']),
      ...(color(p.emissive) ? [] : ['emissive: color de la luz']),
    ],
    pieces: p => [
      { type: 'cyl', args: [0.25, 0.45], mat: { id: p.id, color: p.color, emissive: p.emissive, emissiveIntensity: 0 }, at: [0, 0.35, 0] },
      { type: 'sphere', args: [0.25, 16, 10], mat: { ref: p.id }, at: [0, 0.58, 0] },
    ],
  },
  /* Bloque de bornes */
  block: {
    check: p => (color(p.color) ? [] : ['color: color del bloque']),
    pieces: p => [{ type: 'box', args: [1.1, 0.9, 1], mat: p.color, at: [0, 0.45, 0] }],
  },
};

export const SHAPE_NAMES = Object.keys(SHAPES);
