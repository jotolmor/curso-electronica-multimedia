# Esquema de las placas

Formato JSON de una placa del curso y su validador. Un documento describe la placa entera sin código: el comportamiento se escribe con expresiones del lenguaje de las placas, que el motor interpreta.

```js
import { validate } from '@curso/board-schema';

const { ok, errors } = validate(documento); // errors: [{ path: 'parts/3/shape/0', message: '...' }]
```

- `board.schema.json`: el esquema (JSON Schema 2020-12). Cada campo lleva su descripción.
- `validate(doc)` comprueba el esquema y además lo que el esquema no puede: que las referencias entre campos existen (componentes, averías, condiciones, interruptores, materiales), que cada expresión y plantilla se entiende y solo usa nombres definidos, que ninguna variable o condición depende de sí misma y que las formas de biblioteca reciben parámetros válidos.
- También ejecuta las expresiones y plantillas con el estado inicial y con todos los interruptores puestos, sin avería y con cada una.
- Límites: 150 componentes, 100 averías, 300 pistas, 100 variables y 100 condiciones (20 000 caracteres entre todas), 600 piezas 3D de hasta 64 segmentos, coordenadas entre −100 y 100, placa de hasta 60 × 60 y nombre de 200 caracteres. Los nombres de `Object.prototype` (`__proto__`, `constructor`, `prototype`…) no se admiten.
- `test/minima.json` es la placa válida más pequeña: sirve de ejemplo de casi todos los campos.

## Textos

Todo texto es `{ "es": "...", "en": "..." }`. El español es obligatorio; mientras falte el inglés se muestra el español.

## Expresiones

Las define `packages/board-engine/src/expr.js`:

- Valores: números, `'cadenas'`, `true`, `false` y listas tras `in`: `f in ['f1', 'f7']`.
- Operadores: `?:`, `||`, `&&`, `==`, `!=`, `<`, `<=`, `>`, `>=`, `in`, `+` (también une textos), `-`, `*`, `/`, `%`, `!`.
- Funciones: `min`, `max`, `round`, `floor`, `abs`, `fixed(x, decimales)` y `comma(texto)`, que cambia el punto por coma.
- Nada más: ni propiedades, ni llamadas arbitrarias, ni asignaciones. No se usa `eval`.

Nombres disponibles:

| Nombre | Qué es |
|---|---|
| `f` | Avería activa, `''` sin avería |
| `time` | Segundos de animación |
| `v` | Tensión del condensador principal; sin `bulk` vale siempre 0 |
| las claves de `state` | Interruptores de la placa |
| las claves de `faultVars` | Lo que cambia cada avería (campo `set`); sin avería, su valor de `faultVars` |
| las claves de `vars` y `conditions` | Valores y condiciones con nombre, calculados al usarlos |

Las **plantillas** son textos con expresiones entre llaves: `"{round(v)} V"`. Son plantillas las lecturas (`screen` y `text`) y los valores de `status`.

## Lecturas

`readings.dc`, `readings.ac` y `readings.across.dc` / `.ac` son listas de reglas `{ parts, when, show }`: vale la primera cuyo `parts` incluye el componente (sin `parts`, todos) y cuyo `when` se cumple (sin `when`, siempre). `show` es la pantalla del multímetro (`"5.00 V"`) o `{ screen, text }` con la explicación.

`in` y `out` son las lecturas sin tensión, con el componente en la placa y extraído: `{ "": { componente: lectura }, avería: { ... } }`. Una avería solo indica lo que cambia respecto a la placa sana (`""`).

## Línea de estado

`status` es una lista de `{ label, value }`. `value` son reglas `{ when, text, tone }`: vale la primera cuyo `when` se cumple. `tone` colorea el valor: `"ok"` (verde) o `"warn"` (rojo), por ejemplo para avisar de que el primario tiene tensión.

## Práctica (placas reales)

`practice`, opcional, es el texto de la práctica 18 de una placa real, como datos y sin HTML: el sitio lo pinta
(`apps/web/src/lib/practice.js`). Lleva `title` y `blocks`, una lista de bloques según su `kind`:

| `kind` | Campos |
|---|---|
| `paragraph` | `text`; `small: true` para letra pequeña |
| `table` | `head` (columnas) y `rows`, con tantas celdas por fila como columnas |
| `warning` | `text` y, opcional, `title` (en negrita) |
| `tip` | `text` |
| `lab` | Donde se monta el laboratorio; `id` opcional, que empieza por `lab` y no es de otro laboratorio del curso (por omisión `lab-<id de la placa>`; si está ocupado, el sitio da otro). Exactamente uno |
| `sources` | `links` (`text` y `url`, solo `https://`) y `note` opcional. Se pinta «Fuentes consultadas: …» |

Todos los textos son `{ es, en }`. Sin `practice`, la práctica 18 muestra el nombre de la placa y su laboratorio.

## Formas 3D

`shape` es una lista de piezas:

- Básicas: `{ "type": "box" | "cyl" | "cylinder" | "torus" | "sphere", "args": [...], "mat": ..., "at": [x, y, z], "rot": [...], "scale": [...], "flat": true }`. `cyl` es un cilindro de 24 lados con radio y alto; `cylinder`, `torus` y `sphere` reciben los argumentos de su geometría de three.js.
- De biblioteca: `{ "use": "resistor" | "led" | "block", "params": { ... } }`. Están en `packages/board-engine/src/shapes.js`; una forma entra ahí solo si la usa más de una placa.
- Material: `"metal"`, `"black"`, un color `"#rrggbb"` u `{ "color", "metalness", "roughness", "opacity", "emissive", "emissiveIntensity", "id" }`. `{ "ref": id }` reutiliza un material definido antes.
- Una pieza con `id` se puede mostrar u ocultar desde `effects` (varias piezas con el mismo `id` se animan juntas); con `visibleWhen`, solo se ve cuando se cumple la expresión.

`effects` anima la placa: `{ "target": id, "prop": "emissiveIntensity" | "opacity" | "color" | "visible", "value": expresión }`.
