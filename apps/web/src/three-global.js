// La página original espera three.js como variable global, con OrbitControls dentro
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

window.THREE = { ...THREE, OrbitControls };
