# Criatura Studio 2.0: informe de pruebas

11 de diciembre de 2026

**Resultado: 680 de 680 pruebas correctas.** De ellas, 467 se ejecutaron en Chrome (15 de estas en cinco tamaños de pantalla) y 213 en WebKit, el motor de Safari.

## 1. Por qué el lápiz se ponía lento de pronto

En la versión 1 encontramos cinco causas:

1. **Cada movimiento del lápiz redibujaba toda la vista**, con la sombra difuminada del papel y el lienzo completo. En el motor de Safari eso costaba de 27 a 65 ms por cuadro, cuando el límite para ir fluido es de 16 ms.
2. **Al levantar el lápiz se leían dos veces todos los píxeles del lienzo** para poder deshacer. Eso bloqueaba la app entre 230 y 450 ms después de cada trazo.
3. **El guardado automático codificaba las imágenes en el hilo principal.** En el motor de Safari de pruebas, guardar una sola capa congelaba la app unos 3 segundos. Esta es la lentitud repentina.
4. El estabilizador dejaba la tinta unos 15 px detrás de la punta.
5. La mano apoyada podía mover el lienzo o deshacer un trazo.

## 2. Qué cambió en el motor

- El lienzo se muestra tal cual y la GPU se encarga de acercar, mover y girar la vista. Mover el lápiz sin tocar o desplazar el lienzo ya no redibuja píxeles.
- Las guías y la interfaz (lazo, asas, punta predicha) van en capas aparte, así que no obligan a recomponer el dibujo.
- **Deshacer guarda copias de la zona afectada**, sin leer píxeles. Al levantar el lápiz solo se redibuja la punta final del trazo.
- **El guardado ocurre en segundo plano** (un *worker*), nunca a mitad de un trazo, y solo guarda la zona con contenido. Las capas vacías no ocupan espacio.
- La tinta aparece en cuanto el lápiz toca el lienzo, cada tramo se dibuja al instante y el trazo termina exactamente donde se levanta el lápiz.
- Hay una **punta predicha** que lleva la tinta hasta la punta del lápiz.
- El estabilizador es más ligero y alcanza la punta cuando el lápiz se detiene.
- Funcionan la **inclinación** del lápiz (en el lápiz de boceto y el crayón) y un ajuste de **fuerza mínima**.
- **Ignorar la mano:** los toques se descartan mientras el lápiz dibuja y durante 350 ms después de levantarlo, y también los contactos muy anchos poco después de usarlo. Si la mano movió la vista justo antes del lápiz, la vista vuelve a su sitio.
- El panel **Diagnóstico del lápiz** (en Proyecto) muestra lo que la app recibe del Pencil.
- El menú muestra la versión: «Criatura Studio · versión 2.0».

## 3. Errores que encontró la batería y se corrigieron

| Zona | Qué pasaba | Corrección |
|---|---|---|
| Forma rápida | Los círculos y elipses salían corridos de 11 a 16 px hacia donde empezó el trazo, porque el centro se calculaba como el promedio de los puntos y los puntos se amontonan donde el lápiz va más lento. | Ajuste geométrico de elipse por mínimos cuadrados (Fitzgibbon) sobre puntos repartidos por igual a lo largo del trazo. Los arcos pasan exactamente por el inicio y el final. Una elipse casi horizontal o casi vertical (a menos de 3°) queda recta. |
| Transformar | En selecciones pequeñas, arrastrar el centro estiraba en vez de mover, y el asa lateral actuaba como esquina. | Gana el asa más cercana. Si el centro está más cerca que cualquier asa, se mueve la selección. |
| Color del aerógrafo y puntas suaves | El matiz se perdía al acumular muchos toques tenues. El rojo #ff2040 quedaba casi rojo puro y el morado oscuro, casi negro azulado. | El búfer del trazo guarda solo la cobertura y el color se aplica una vez. Ahora el color pintado es exacto, también en la tinta y el pincel. |
| Safari en navegación privada | No se podía guardar nada, porque ahí no se admiten Blob en IndexedDB. | Las imágenes se guardan como ArrayBuffer, que funciona en todos los navegadores. |
| Guardado en WebKit | Cada guardado perdía hasta 1.5 niveles en los bordes semitransparentes, porque el PNG de WebKit no es exacto. | Se guardan los píxeles exactos comprimidos con deflate, sin pérdida en ningún motor. El PNG queda como respaldo y los personajes guardados antes se abren igual y pasan solos al formato nuevo. |
| Galería | Si se volvía a la galería durante un guardado automático, los últimos cambios podían perderse. | «Guardar ya» espera al guardado en curso y guarda otra vez. Hay una prueba que falla con el código anterior y pasa con el nuevo. |
| Galería | Dos lecturas solapadas podían pintar una lista vieja. | Se espera a la lista y se descarta la lectura antigua. |
| Rueda del ratón | Los navegadores que miden la rueda en líneas (como Firefox) apenas desplazaban el lienzo. | Se convierten líneas y páginas a píxeles. |
| Rendimiento | La composición dibujaba también las capas vacías de la zona. | Se omiten las capas sin contenido en esa zona. Con la misma medición en Chrome, deshacer un trazo grande pasó de 44 a 13 ms. |

### Pruebas mal planteadas que se corrigieron (no eran fallos de la app)

- **Fuerza mínima:** el pincel de la prueba era tan fino que no se podía medir la diferencia.
- **Composición con el papel oculto:** ahora se comparan valores premultiplicados. La diferencia en píxeles casi transparentes era redondeo de 8 bits, de menos de 2 niveles.
- **Deshacer al azar:** elegir capa no forma parte del historial, igual que en Procreate.
- **Vista previa:** había que entregar el trazo vivo a la pantalla antes de comparar. En capas con opacidad menor al 100 % se admite ±1 nivel de redondeo, que es invisible.
- **Pellizcar para alejar:** el gesto de la prueba era tan rápido que activaba «pellizco rápido encaja el lienzo».
- **Rueda:** Chrome entrega 60 px en una pantalla 2×, y la app desplaza exactamente lo que recibe.
- **Pastel:** el aclarado se mide por luminancia, no por el canal V de HSV.
- **Bloqueo al guardar:** se compara con el ruido de la máquina en reposo, que aquí es de 8 a 14 ms según cómo se mida.
- **Lazo en WebKit:** hay que esperar a que se pinte el cuadro antes de medir.

## 4. Rendimiento antes y después

Mismo método para las dos versiones: un trazo de tinta de 300 movimientos en un lienzo de 2048 × 2048 px, forzando el dibujo en cada cuadro. Los datos están en `benchmark.json`.

| Medida | Motor de Safari: antes → ahora | Chrome: antes → ahora |
|---|---|---|
| Tiempo por cuadro al dibujar (mediana) | 27 → 3 ms | 2.9 → 0.2 ms |
| Tiempo por cuadro (95 % de los cuadros) | 37 → 4 ms | 90.8 → 0.6 ms |
| Peor cuadro | 72 → 40 ms | 515.7 → 1 ms |
| Levantar el lápiz | 242 → 51 ms | 86 → 42 ms |
| Guardar | 3.2 s con la app congelada → 0.27 s en segundo plano | bloqueo máximo 57 → 11 ms |

## 5. Grupos de pruebas

| Grupo | Motor | Pruebas |
|---|---|---|
| Lápiz: presión, inclinación y precisión | Chrome | 42 |
| Pinceles (7 puntas y borrador con cada punta) | Chrome / WebKit | 43 / 43 |
| Forma rápida (líneas, arcos, círculos, elipses) | Chrome | 21 |
| Relleno inteligente | Chrome / WebKit | 35 / 35 |
| Lazo | Chrome / WebKit | 15 / 15 |
| Transformar | Chrome | 20 |
| Capas | Chrome / WebKit | 36 / 36 |
| Composición contra un compositor de referencia | Chrome / WebKit | 41 / 26 |
| Deshacer y rehacer al azar (20 secuencias) | Chrome | 22 |
| Gestos y mano apoyada | Chrome | 25 |
| Pintura mágica | Chrome | 16 |
| Piezas de personaje | Chrome | 15 |
| Guías de construcción | Chrome | 12 |
| Interfaz | Chrome | 47 |
| Interfaz en 5 tamaños de pantalla | Chrome | 15 |
| Rendimiento | Chrome / WebKit | 26 / 26 |
| Guardado y archivos | Chrome / WebKit | 35 / 31 |
| Consola sin errores | Chrome / WebKit | 1 / 1 |
| **Total** | | **680** |

El detalle de cada prueba, con su medida, está en `resultados.json`.

## 6. Límites

- El lápiz y los dedos se simularon con eventos de Chrome que llevan presión, inclinación y tamaño del toque. **Esto no sustituye probar con el Apple Pencil en el iPad.**
- El WebKit de las pruebas es la versión para Linux. Safari en el iPad usa otro sistema de dibujo. Además, este WebKit no aplica el desenfoque de fondo de los paneles, que en el iPad sí se ve.
- Los gestos táctiles solo se pudieron probar en Chrome.
- Los tiempos se midieron en una máquina de 2 núcleos sin GPU. En el iPad Air M4 deberían ser bastante menores.

## 7. Cómo repetir las pruebas

Se necesita Python con Playwright (Chrome y WebKit).

```
cd fuente
python3 build.py                                  # genera dist/index.html
(cd dist && python3 -m http.server 8765) &
python3 pruebas/bateria.py                        # todas las pruebas
python3 pruebas/bateria.py lapiz relleno webkit   # solo algunos grupos
```

`bench.py` compara con la versión 1, que debe servirse en el puerto 8767.
