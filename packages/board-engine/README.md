# Motor de laboratorios

Monta el laboratorio de una placa: vista 3D y 2D, multímetro de dos puntas, extracción de componentes, averías, ficha y parte de reparación.

```js
import { createLab } from '@curso/board-engine';
import placa from './boards/lineal.json';

const lab = createLab(document.getElementById('labLin'), placa);
(function loop() { lab.tick(); requestAnimationFrame(loop); })();
```

- `createLab(root, placa, { state, lang, onRepair })` vacía `root` y monta en él el laboratorio. `placa` es un documento JSON que ha pasado el validador (formato en `packages/board-schema/README.md`). Si no lo es, lanza un error. `state`, opcional, sustituye valores del estado inicial. `lang` es el idioma de los textos de la placa y del propio laboratorio (`'es'` por omisión; sin traducción, se usa el español). Los textos del motor están en español dentro de `c.t('…')` y su inglés en `src/en.json`, con el español como clave (`src/i18n.js`). En inglés los números llevan punto decimal; en español, `t.num()` pone la coma. `onRepair({ fault, part })`, opcional, se llama cada vez que se repara una avería: `fault` es su id y `part`, el componente que el alumno tenía extraído o en la punta roja (o `null`); el sitio lo usa para guardar el intento.
- `tick()` avanza y dibuja un fotograma. No hace nada si el laboratorio no está a la vista.
- `destroy()` libera la memoria gráfica y vacía `root`.

Los estilos (`.sim`, `.lab3d`, `.lab2d`, `.msg`…) están en `apps/web/src/style.css`.

## Configuración interna

`document.js` convierte el documento en esta configuración, que es la que usan los demás módulos. Ninguna placa se escribe así: se escriben como documento JSON. Las funciones reciben el estado `S`: `S.f` es la avería activa (`''` si no hay) y los interruptores de la placa están en las claves de `state` y `S.time` son los segundos de animación.

| Campo | Contenido |
|---|---|
| `W`, `D` | Ancho y fondo de la placa. El centro es (0, 0) |
| `parts` | Componentes: `k` clave, `ref`, `name`, `info`, `bad` avería típica, `pr` propiedades, `x`, `z`, `h` altura, `sz` huella, `rnd` si es redondo, `mk(grupo, K)` dibuja la pieza 3D |
| `nets` | Pistas: `[puntos, ancho, color, pastillas, tensión, corriente, nodo]`. Color: `a` alterna, `h` positivo de entrada, `s` salida, `g` control, `r` retorno. Pastillas: `s` al inicio, `e` al final. Tensión y corriente son nombres de `cd` o `no`. Nodo: clave de un componente, `g` masa o `x` impulsos |
| `cd` | Condiciones con nombre: `S => booleano` |
| `seq` | Orden en que la corriente recorre los componentes |
| `state`, `btns` | Estado inicial y botones: `k` clave, `a` texto apagado, `b` texto encendido, `pw` si alimenta la placa |
| `live(S)` | Si la placa está alimentada |
| `volt(clave, 'dc' \| 'ac', S)` | Lectura de tensión respecto a masa: `'pantalla\|explicación'` |
| `IN`, `OUT` | Lecturas sin tensión, en placa y fuera de ella: `{ avería: { clave: lectura } }`. La avería `''` es la placa sana |
| `faults` | Averías: `{ id: { t: título, c: componente, x: qué ocurre } }` |
| `status(S)`, `ok` | Línea de estado (lista de `[rótulo, valor, color]`, opcional si hay `bulk`) y texto de funcionamiento normal |
| `gnd` | Punto donde se apoya la punta negra automática |
| `anim(S, K)` | Opcional. Anima la placa con lo que `mk` guardó en `K.keep` |
| `split`, `zone(clave)`, `gndOf('ent' \| 'out')`, `hot(clave, S)` | Placas con primario aislado: posición de la barrera, zona (`p` o `s`), masa del primario y del secundario, y tensión peligrosa |
| `zones`, `slot` | Opcional. Rótulos del primario y el secundario, `[texto, x en 3D, x en 2D, ancho en 3D]`, y ranura de aislamiento en 2D, `[x0, z0, x1, z1]` |
| `bulk` | Opcional. Condensador principal que conserva la carga: `{ volts, feeds(S), tau(S) }`, con la tensión de carga, si le llega energía y los segundos de su descarga natural. Añade el botón «Descargar condensador» y su línea de estado, e impide medir continuidad en el primario y soldar mientras tenga carga. Su tensión es `S.v`, que en las placas sin `bulk` vale siempre 0 |
| `across(clave, modo, S)` | Opcional. Tensión con las dos puntas en el mismo componente |
| `jp`, `pads` | Opcional. Puentes, `[inicio, fin, referencia, [dx, dy] del texto]`, y pastillas que solo se dibujan |
| `camera`, `meter` | Opcional. Posición inicial de la cámara y del multímetro en 3D |
| `decimals` | Opcional. Decimales al medir entre dos componentes; a partir de 100 V se redondea. Sin él, siempre 2 |
| `dangerInRed` | `false` para no poner en rojo las lecturas en zona peligrosa |
| `texts` | Opcional. Textos propios de la placa en lugar de los de `texts.js` |

Los textos de una placa se muestran siempre como texto, nunca como HTML. `status(S)` devuelve una lista de `[rótulo, valor, color]` que el motor escapa.

En la conversión, las expresiones pasan a funciones del estado, los textos al idioma pedido y las formas a funciones `mk`.

## Módulos

| Archivo | Contenido |
|---|---|
| `lab.js` | Estado, botones y animación: une todo lo demás |
| `document.js` | Convierte un documento JSON en la configuración interna |
| `expr.js`, `shapes.js` | Lenguaje de expresiones (cada variable se calcula una vez por consulta; cadenas de 1000 caracteres y plantillas de 10 000 como mucho) y biblioteca de formas 3D de los documentos |
| `template.js` | HTML del laboratorio |
| `scene3d.js`, `parts3d.js` | Vista 3D; pistas, corriente, etiquetas y selección |
| `view2d.js`, `meter2d.js` | Vista 2D y multímetro dibujado |
| `measure.js` | Qué marca el multímetro |
| `bulk.js` | Carga y descarga del condensador principal |
| `texts.js` | Textos que una placa puede sustituir |
| `faults.js` | Ficha de avería y parte de reparación |
| `controls.js`, `steps.js`, `tooltip.js`, `sound.js` | Mover la placa, recorrido, etiqueta emergente y pitido |

Además de `createLab`, se pueden importar:

- `@curso/board-engine/controls` y `@curso/board-engine/parts3d`. Los usa la placa 3D del ejercicio de inspección (`apps/web/src/sims/inspeccion.js`), que no es un laboratorio.
- `@curso/board-engine/expr` (lenguaje de expresiones) y `@curso/board-engine/shapes` (biblioteca de formas 3D), para el formato JSON de las placas. Ver `packages/board-schema/README.md`.
