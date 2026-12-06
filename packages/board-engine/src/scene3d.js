// Vista 3D de una placa: componentes, pistas, corriente, multímetro y puntas con sus cables
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { btns3, keys3 } from './controls.js';
import { cu3, hover, netFlow, numLabel, pick, refLabel, zoneLabel } from './parts3d.js';

/* Ayudas que recibe cada componente para dibujarse: mk(grupo, K). En K.keep guarda lo que luego anima la placa. */
function toolkit(scene) {
  const K = { keep: {} };
  K.M = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...options });
  K.mesh = (geometry, material, x, y, z, parent) => {
    const o = new THREE.Mesh(geometry, material);
    o.position.set(x || 0, y || 0, z || 0);
    (parent || scene).add(o);
    return o;
  };
  K.cyl = (r, h, material, x, y, z, parent, flat) => {
    const o = K.mesh(new THREE.CylinderGeometry(r, r, h, 24), material, x, y, z, parent);
    if (flat) o.rotation.z = Math.PI / 2;
    return o;
  };
  K.bx = (w, h, d, material, x, y, z, parent) => K.mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);
  K.metal = K.M(0xbfc5c9, { metalness: 0.8, roughness: 0.3 });
  K.blk = K.M(0x1c1c1c);
  return K;
}

/* box es el contenedor, c la configuración de la placa y parts los datos de cada componente por clave.
   Lanza un error si el navegador no admite WebGL. */
export function createScene(box, c, parts) {
  const HW = c.W / 2, HD = c.D / 2;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const el = renderer.domElement;
  box.appendChild(el);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 5 / 3, 0.1, 100);
  camera.position.set(...(c.camera || [0, c.W * 0.85, HD + c.W * 0.8]));
  const orbit = new OrbitControls(camera, el);
  orbit.target.set(0, 0, c.D * 0.2);
  orbit.maxPolarAngle = 1.5;
  orbit.minDistance = 3;
  orbit.maxDistance = 26;
  orbit.enablePan = true;
  orbit.screenSpacePanning = true;
  scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const light = new THREE.DirectionalLight(0xffffff, 0.8);
  light.position.set(4, 12, 8);
  scene.add(light);
  const K = toolkit(scene);

  /* Placa, zona primaria y barrera de aislamiento, pistas y corriente */
  K.bx(c.W, 0.2, c.D, K.M(0x14613f), 0, 0, 0);
  const isolated = c.split !== undefined;
  if (isolated) {
    K.bx(c.split + HW, 0.02, c.D, K.M(0xc62828, { transparent: true, opacity: 0.28 }), (c.split - HW) / 2, 0.11, 0);
    K.bx(0.4, 0.022, c.D, K.M(0xf2f2f2, { transparent: true, opacity: 0.85 }), c.split + 0.2, 0.11, 0);
  }
  (c.zones || []).forEach(([text, x, , width], i) => zoneLabel(text, i ? '#3fbfae' : '#ff6b5e', x, HD + 0.45, width, scene));
  const copper = K.M(0xc98a4b, { metalness: 0.6, roughness: 0.35 });
  c.nets.forEach(n => cu3(scene, n[0], n[1] / 9 * 0.2, isolated ? 0.127 : 0.106, copper));
  const flow = netFlow(scene, c.nets, 0.2);

  /* Componentes y etiquetas */
  const groups = {}, labels = [];
  c.parts.forEach(p => {
    const g = new THREE.Group();
    g.position.set(p.x, 0.1, p.z);
    g.userData = parts[p.k];
    scene.add(g);
    groups[p.k] = g;
    p.mk(g, K);
    labels.push(refLabel(p.ref, g, p.h + 0.45));
    const order = c.seq.indexOf(p.k);
    if (order >= 0) labels.push(numLabel(order + 1, g, p.h + 0.92));
  });

  /* Multímetro, con la pantalla dibujada en un canvas */
  const meter = new THREE.Group();
  const [meterX, meterZ] = c.meter || [-HW + 1.6, HD + 2.3];
  meter.position.set(meterX, 0, meterZ);
  scene.add(meter);
  K.bx(2.1, 0.5, 3.3, K.M(0xf2b705), 0, 0.25, 0, meter);
  K.bx(1.8, 0.52, 3, K.M(0x23272b), 0, 0.26, 0, meter);
  const display = document.createElement('canvas');
  display.width = 256;
  display.height = 112;
  const texture = new THREE.CanvasTexture(display);
  const screenMesh = K.mesh(new THREE.PlaneGeometry(1.5, 0.66), new THREE.MeshBasicMaterial({ map: texture }), 0, 0.53, -0.95, meter);
  screenMesh.rotation.x = -Math.PI / 2;
  const dial = K.cyl(0.45, 0.14, K.M(0x3a3f45), 0, 0.58, 0.25, meter);
  K.bx(0.08, 0.05, 0.4, K.M(0xffffff), 0, 0.09, -0.2, dial);
  K.cyl(0.1, 0.1, K.M(0xc62828), 0.45, 0.55, 1.2, meter);
  K.cyl(0.1, 0.1, K.blk, -0.45, 0.55, 1.2, meter);

  /* Puntas y cables */
  function probe(color) {
    const q = new THREE.Group();
    K.cyl(0.1, 1.4, K.M(color), 0, 1.2, 0, q);
    K.cyl(0.025, 0.5, K.metal, 0, 0.25, 0, q);
    q.rotation.x = 0.35;
    scene.add(q);
    return q;
  }
  const red = probe(0xc62828), black = probe(0x111111);
  const redWire = K.mesh(new THREE.BufferGeometry(), K.M(0xc62828)), blackWire = K.mesh(new THREE.BufferGeometry(), K.M(0x111111));
  function wire(w, jackX, q) {
    const a = new THREE.Vector3(meter.position.x + jackX, 0.6, meter.position.z + 1.2);
    const b = new THREE.Vector3(q.position.x, q.position.y + 1.75, q.position.z + 0.68);
    const middle = new THREE.Vector3((a.x + b.x) / 2, Math.max(a.y, b.y) + 1.6, (a.z + b.z) / 2 + 1);
    w.geometry.dispose();
    w.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, middle, b), 24, 0.045, 6);
  }

  /* Coloca los componentes (el extraído, levantado) y las puntas según el estado S */
  function place(S, { pads, autoGround }) {
    for (const k in groups) groups[k].position.y = k === S.ext ? 1.8 : 0.1;
    const onPart = (q, k, dx) => {
      const g = groups[k];
      q.position.set(g.position.x + dx, g.position.y + g.userData.h, g.position.z);
    };
    const onPad = (q, i) => q.position.set(pads[i].x, 0.14, pads[i].z);
    if (S.rp != null) onPad(red, S.rp);
    else if (S.sel) onPart(red, S.sel, -0.16);
    else red.position.set(meter.position.x + 1.8, 0.1, meter.position.z - 0.3);
    if (S.bp != null) onPad(black, S.bp);
    else if (S.blk) onPart(black, S.blk, 0.16);
    else if (S.sel && S.sel === S.ext) onPart(black, S.sel, 0.16);
    else if (S.sel || S.rp != null) {
      const g = autoGround();
      black.position.set(g[0], 0.1, g[1]);
    } else black.position.set(meter.position.x + 2.4, 0.1, meter.position.z - 0.3);
    wire(redWire, 0.45, red);
    wire(blackWire, -0.45, black);
  }

  function setScreen(text, mode, beeping) {
    const x = display.getContext('2d');
    x.fillStyle = '#b9c7a3';
    x.fillRect(0, 0, 256, 112);
    x.fillStyle = '#1a1a1a';
    x.font = 'bold 18px monospace';
    x.textAlign = 'left';
    x.fillText({ dc: 'V DC', ac: 'V AC', ohm: c.t('CONTINUIDAD'), dio: c.t('DIODO') }[mode], 10, 24);
    x.font = 'bold ' + (text.length > 7 ? 44 : 56) + 'px monospace';
    x.textAlign = 'right';
    x.fillText(text, 246, 92);
    if (beeping) {
      x.font = 'bold 18px monospace';
      x.fillText(')))', 246, 24);
    }
    texture.needsUpdate = true;
  }

  /* Selección con el puntero; un arrastre de más de 8 px es un giro, no una pulsación */
  const ray = new THREE.Raycaster();
  function onPick(fn) {
    let down = null;
    el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', e => {
      if (!down || Math.abs(e.clientX - down[0]) + Math.abs(e.clientY - down[1]) > 8) return;
      const u = pick(e, el, camera, scene, ray);
      if (u) fn(u);
    });
    hover(el, camera, scene, ray);
    keys3(el, camera, orbit, c.lang);
  }

  let width = 0;
  return {
    K, flow, place, setScreen, onPick,
    setDial(mode) { dial.rotation.y = { dc: 0.7, ac: 0, ohm: -0.7, dio: -1.3 }[mode]; },
    bindButtons(buttons) { btns3(buttons, camera, orbit); },
    /* Cambia el arrastre entre girar y mover. Devuelve true si ahora mueve. */
    toggleDrag() {
      const pan = orbit.mouseButtons.LEFT === THREE.MOUSE.ROTATE;
      orbit.mouseButtons.LEFT = pan ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
      orbit.touches.ONE = pan ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
      return pan;
    },
    /* Muestra u oculta las etiquetas. Devuelve true si ahora se ven. */
    toggleLabels() {
      const v = !labels[0].visible;
      labels.forEach(l => { l.visible = v; });
      return v;
    },
    /* Ajusta el tamaño al contenedor. Devuelve false si no se ve. */
    fit() {
      const w = box.clientWidth;
      if (!w) return false;
      if (w !== width) {
        width = w;
        const h = Math.round(w * 0.6);
        renderer.setSize(w, h, false);
        el.style.width = w + 'px';
        el.style.height = h + 'px';
      }
      return true;
    },
    render() {
      orbit.update();
      renderer.render(scene, camera);
    },
    destroy() {
      orbit.dispose();
      scene.traverse(o => {
        o.geometry?.dispose();
        for (const m of [o.material].flat()) {
          m?.map?.dispose();
          m?.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss(); // los navegadores limitan el número de contextos WebGL abiertos
      el.remove();
    },
  };
}
