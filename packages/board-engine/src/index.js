// API pública del motor de laboratorios
export { createLab } from './lab.js';

/* Pone a cada pista el nodo eléctrico al que pertenece, en el mismo orden que board.nets */
export function assignNodes(board, nodes) {
  if (nodes.length !== board.nets.length) throw new Error(`Hay ${nodes.length} nodos para ${board.nets.length} pistas`);
  board.nets.forEach((net, i) => { net[6] = nodes[i]; });
  return board;
}
