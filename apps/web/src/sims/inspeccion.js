// Placa en 3D de la fuente lineal: función de cada componente y ejercicio de inspección visual
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { keys3 } from '@curso/board-engine/controls';
import { hover, pick, refLabel } from '@curso/board-engine/parts3d';
import { lang, t } from '../lib/i18n.js';
import { $ } from '../lib/page.js';

// Lo que se dice al encontrar cada componente dañado
const FOUND = {
  cap: t('Correcto. La tapa abombada y la fuga en la base delatan un electrolítico agotado. Sustitúyelo por uno de igual capacidad, tensión igual o superior y 105 °C.'),
  res: t('Correcto. La resistencia está carbonizada y la placa tostada. Antes de cambiarla, averigua por qué circuló tanta corriente.'),
  fus: t('Correcto. El vidrio ennegrecido indica una fusión violenta: hay un cortocircuito aguas abajo que debes localizar.'),
  reg: t('Correcto. El encapsulado tiene un cráter. Revisa si hubo un corto en la salida o una sobretensión en la entrada.'),
  pte: t('Correcto. El puente está agrietado y con marcas de calor. Comprueba también el fusible y el condensador de filtro.'),
};
const FAULTS = Object.keys(FOUND);

const M = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...options });
const metal = () => M(0xbfc5c9, { metalness: 0.8, roughness: 0.3 });
const lid = () => M(0xc9ced2, { metalness: 0.7, roughness: 0.3 });
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cylinder = (r, h, segments) => new THREE.CylinderGeometry(r, r, h, segments);

function mesh(parent, geometry, material, x, y, z) {
  const o = new THREE.Mesh(geometry, material);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
/* Cilindro tumbado a lo largo del eje x */
function lying(...args) {
  const o = mesh(...args);
  o.rotation.z = Math.PI / 2;
  return o;
}

/* Dibuja la placa. Devuelve show(avería, alimentada), que deja a la vista el daño y enciende el LED. */
function buildBoard(scene) {
  const damage = {}; // objetos que solo se ven cuando falla su componente
  function part(key, ref, name, info, pr, [x, y, z], labelHeight, draw) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.userData = { key, ref, name, info, pr };
    scene.add(g);
    damage[key] = [];
    draw(g, (...args) => {
      const o = mesh(g, ...args);
      o.visible = false;
      damage[key].push(o);
      return o;
    });
    refLabel(ref, g, labelHeight);
  }

  mesh(scene, box(10.4, 0.2, 6.4), M(0x14613f), 0, 0, 0);
  const copper = M(0xc98a4b, { metalness: 0.6, roughness: 0.35 });
  for (const [x, z, length] of [[-3, -1.5, 2.2], [-0.6, -1.5, 1.4], [1.6, -1.5, 1.2], [3.3, 1, 1], [-1, 2.2, 6.2]]) {
    mesh(scene, box(length, 0.02, 0.12), copper, x, 0.11, z);
  }
  mesh(scene, box(0.12, 0.02, 2.4), copper, 2.6, 0.11, -0.2);

  part('bor', 'CN1', t('Bornes de entrada'), t('Aquí llega la alterna de 12 V del transformador.'),
    t('Regleta de 2 polos, 12 V de alterna'), [-4.3, 0.1, 1.2], 1.3, g => {
      mesh(g, box(1.2, 0.9, 1), M(0x1f5fbf), 0, 0.45, 0);
    });

  let glass, wire;
  part('fus', 'F1', t('Fusible'), t('Protege contra sobrecorriente. Si está fundido, busca el cortocircuito que lo provocó antes de reponerlo.'),
    t('F1A 250 V, rápido, 5×20 mm'), [-3.6, 0.1, -1.5], 1, g => {
      glass = lying(g, cylinder(0.24, 1.3, 20), M(0xddeeff, { transparent: true, opacity: 0.45 }), 0, 0.4, 0);
      for (const x of [-0.75, 0.75]) lying(g, cylinder(0.27, 0.3, 20), metal(), x, 0.4, 0);
      wire = lying(g, cylinder(0.02, 1.3, 6), M(0x999999), 0, 0.4, 0);
    });

  part('pte', 'BD1', t('Puente rectificador'), t('Cuatro diodos que convierten la alterna en continua pulsante.'),
    t('Puente de 1,5 A y 100 V'), [-1.6, 0.1, -1.5], 1.3, (g, hidden) => {
      mesh(g, box(1.3, 0.8, 1.3), M(0x1c1c1c), 0, 0.4, 0);
      hidden(cylinder(0.4, 0.02, 20), M(0x9a9a92), 0.1, 0.81, 0.1);
      hidden(box(1.1, 0.03, 0.04), M(0x000000), 0, 0.82, 0.05);
    });

  part('cap', 'C1', t('Condensador electrolítico de filtro'), t('Alisa la tensión rectificada. Con los años se seca: tapa abombada, ESR alta y rizado excesivo.'),
    t('2200 µF, 25 V, 85 °C'), [0.6, 0.1, -1.3], 2.7, (g, hidden) => {
      mesh(g, cylinder(0.8, 2, 28), M(0x1b2f6b), 0, 1, 0);
      mesh(g, cylinder(0.74, 0.04, 28), lid(), 0, 2.01, 0);
      hidden(new THREE.SphereGeometry(0.74, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lid(), 0, 2, 0).scale.y = 0.4;
      hidden(cylinder(1.15, 0.02, 24), M(0x5a3a1a), 0.2, 0.02, 0.15);
    });

  part('reg', 'U1', t('Regulador 7805'), t('Entrega 5 V estables. Necesita al menos 7 V de entrada y disipa en calor la tensión sobrante.'),
    t('7805: 5 V y 1 A, TO-220, entrada de 7 a 25 V'), [2.7, 0.1, -1.5], 2.6, (g, hidden) => {
      mesh(g, box(1, 1, 0.45), M(0x1c1c1c), 0, 0.8, 0);
      mesh(g, box(1, 1.8, 0.08), metal(), 0, 1.2, -0.26);
      for (const x of [-0.3, 0, 0.3]) mesh(g, box(0.08, 0.35, 0.05), M(0xbfc5c9, { metalness: 0.8 }), x, 0.17, 0);
      hidden(new THREE.SphereGeometry(0.2, 12, 8), M(0x6b6b66), 0.15, 0.9, 0.22);
      hidden(cylinder(0.9, 0.02, 20), M(0x0c2a1c), 0, 0.02, 0.5);
    });

  const resistor = []; // [material, color cuando está sana]
  part('res', 'R1', t('Resistencia de 330 Ω'), t('Limita la corriente del LED a unos 9 mA.'),
    t('330 Ω, 0,25 W, 5 %'), [2.6, 0.1, 1], 0.95, (g, hidden) => {
      const piece = (color, r, length, segments, x) => {
        const material = M(color);
        lying(g, cylinder(r, length, segments), material, x, 0.35, 0);
        resistor.push([material, color]);
      };
      piece(0xd9c39a, 0.2, 1.1, 16, 0);
      for (const [color, x] of [[0xf57c00, -0.3], [0xf57c00, -0.1], [0x7b4a1e, 0.1], [0xc9a227, 0.35]]) piece(color, 0.205, 0.09, 16, x);
      hidden(cylinder(0.85, 0.02, 20), M(0x0c2a1c), 0, 0.02, 0);
    });

  const led = M(0xb71c1c, { emissive: 0xff1a1a, emissiveIntensity: 0, transparent: true, opacity: 0.9 });
  part('led', 'LED1', t('LED indicador'), t('Se enciende cuando hay 5 V en la salida.'),
    t('LED rojo de 5 mm, 2 V y 20 mA'), [4.2, 0.1, 1], 1.3, g => {
      mesh(g, cylinder(0.28, 0.5, 20), led, 0, 0.4, 0);
      mesh(g, new THREE.SphereGeometry(0.28, 20, 12), led, 0, 0.65, 0);
    });

  return function show(fault, powered) {
    for (const key in damage) damage[key].forEach(o => { o.visible = key === fault; });
    for (const [material, color] of resistor) material.color.setHex(fault === 'res' ? 0x2a2420 : color);
    glass.material.color.setHex(fault === 'fus' ? 0x1a1a1a : 0xddeeff);
    glass.material.opacity = fault === 'fus' ? 0.92 : 0.45;
    wire.visible = fault !== 'fus';
    led.emissiveIntensity = powered && !fault ? 1.4 : 0;
  };
}

export default function inspeccion() {
  const container = $('b3d');
  function say(text, kind) {
    $('b3dMsg').textContent = text;
    $('b3dMsg').className = 'msg' + (kind ? ' ' + kind : '');
  }
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (error) {
    console.error(error);
    say(t('Este navegador no admite gráficos 3D (WebGL).'), 'ko');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const el = renderer.domElement;
  container.append(el);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 5 / 3, 0.1, 100);
  camera.position.set(0, 9, 11);
  const orbit = new OrbitControls(camera, el);
  orbit.target.set(0, 0.5, 0);
  orbit.maxPolarAngle = 1.5;
  orbit.minDistance = 4;
  orbit.maxDistance = 22;
  orbit.enablePan = true;
  orbit.screenSpacePanning = true;
  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const light = new THREE.DirectionalLight(0xffffff, 0.8);
  light.position.set(5, 10, 6);
  scene.add(light);
  const show = buildBoard(scene);

  let fault = null, powered = false;
  function update() {
    show(fault, powered);
    $('b3dP').textContent = powered ? t('Cortar alimentación') : t('Alimentar placa');
  }
  $('b3dP').onclick = () => {
    powered = !powered;
    update();
    if (fault && powered) say(t('La placa está alimentada y el LED no enciende. Busca el componente dañado.'));
  };
  $('b3dN').onclick = () => {
    const previous = fault;
    while (fault === previous) fault = FAULTS[Math.floor(Math.random() * FAULTS.length)];
    update();
    say(t('Ejercicio: un componente tiene daño visible. Gira la placa, acércate y púlsalo.'));
  };
  $('b3dF').onclick = () => {
    fault = null;
    update();
    say(t('Vista libre: pulsa un componente para ver su función.'));
  };
  update();

  /* Un arrastre de más de 8 px es un giro, no una pulsación */
  const ray = new THREE.Raycaster();
  let down = null;
  el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  el.addEventListener('pointerup', e => {
    if (!down || Math.abs(e.clientX - down[0]) + Math.abs(e.clientY - down[1]) > 8) return;
    const u = pick(e, el, camera, scene, ray);
    if (!u) return;
    if (!fault) say(`${u.ref} · ${u.name}. ${u.info} ${t('Propiedades:')} ${u.pr}.`);
    else if (u.key === fault) say(FOUND[fault], 'ok');
    else say(u.name + t(': no presenta daños. Sigue buscando abombamientos, zonas ennegrecidas o grietas.'), 'ko');
  });
  hover(el, camera, scene, ray);
  keys3(el, camera, orbit, lang);

  let width = 0;
  return function draw() {
    const w = container.clientWidth;
    if (!w) return;
    if (w !== width) {
      width = w;
      const h = Math.round(w * 0.6);
      renderer.setSize(w, h, false);
      el.style.width = w + 'px';
      el.style.height = h + 'px';
    }
    orbit.update();
    renderer.render(scene, camera);
  };
}
