// Pitido del multímetro. El silencio vale para todas las placas a la vez.
let audio = null;
let muted = false;

export const isMuted = () => muted;
export const toggleMute = () => { muted = !muted; };

export function beep() {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'square';
    o.frequency.value = 2400;
    g.gain.value = 0.05;
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + 0.5);
  } catch {
    // Sin audio disponible el laboratorio funciona igual: la pantalla también avisa del pitido
  }
}
