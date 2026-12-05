// Formas 3D que comparten varias placas. Cada una devuelve la función mk(grupo, K) de un componente.
import * as THREE from 'three';

export function resMk(col){return function(g,K){K.cyl(0.2,1.0,K.M(0xd9c39a),0,0.35,0,g,1);col.forEach(function(b,i){K.cyl(0.205,0.09,K.M(b),-0.3+i*0.2,0.35,0,g,1)})}}
export function ledMk(name,col,em){return function(g,K){var m=K.M(col,{emissive:em,emissiveIntensity:0});K.keep[name]=m;K.cyl(0.25,0.45,m,0,0.35,0,g);K.mesh(new THREE.SphereGeometry(0.25,16,10),m,0,0.58,0,g)}}
export function blkMk(col){return function(g,K){K.bx(1.1,0.9,1,K.M(col),0,0.45,0,g)}}
