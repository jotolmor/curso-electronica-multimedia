# Correcciones sobre la versión original

Resultado del paso 0 de la fase 1 (4 de diciembre de 2026).

## Cómo se probó

La página original se abrió en Chrome (1280 × 900) con Playwright. Se recorrieron las 19 secciones pulsando todos los botones y pasando por todas las opciones de los selectores y los extremos de los controles deslizantes. No hubo errores ni avisos de consola, peticiones fallidas ni valores `NaN` o `undefined` en pantalla. La versión pública pasó el mismo recorrido.

No se ha probado en un móvil físico, en Firefox ni en Safari.

## Correcciones aplicadas

Ninguna: no había errores que impidieran funcionar. La referencia completa es idéntica al original.

## Diferencias de la versión pública

`curso/index.html` es la misma página sin la placa real: se quitó su configuración, sus funciones auxiliares y el contenido de la práctica 18, que muestra «No hay placas reales disponibles en esta copia».

## Corregidos después de la fase 1

- El motor común no simulaba la carga que conserva el condensador principal al desenchufar ni bloqueaba la continuidad mientras dura; solo la fuente conmutada de la lección 01 lo hacía. Desde la fase 2 el motor lo hace con el campo `bulk`, y la placa Samsung lo tiene activado: al desenchufar, el primario sigue marcando la tensión del condensador, la zona sigue siendo peligrosa y no se puede medir continuidad ni soldar hasta descargarlo. Sus lecturas de la página original se siguen comparando con la placa sin `bulk`; las nuevas están grabadas aparte.

## Defectos conocidos, sin corregir

Se dejan como están para que las lecturas grabadas coincidan con las de hoy. Se corrigen después de la fase 1, en commits aparte.

- El modo continuidad muestra caídas de diodo en voltios, que corresponden al modo diodo.
- El multímetro no distingue la polaridad de las puntas.
- A 375 px de ancho, las lecciones con laboratorio se desbordan en horizontal y el texto de la vista 2D es ilegible.
