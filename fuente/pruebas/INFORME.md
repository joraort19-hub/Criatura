# Criatura Studio 3.0: informe de pruebas

12 de diciembre de 2026

**Resultado: 942 de 942 pruebas correctas.**

- Batería original (`bateria.py`): 680 pruebas, las mismas de la versión 2.0, para comprobar que nada se rompió.
- Batería nueva (`bateria2.py`): 262 pruebas de las 50 mejoras: 138 en Chrome, 122 en WebKit (el motor de Safari) y 2 de consola sin errores.
- Prueba de actualización: un personaje creado con la versión 2.0 real se abre idéntico en la 3.0, en los dos motores.
- Versión instalable: el modo sin conexión y el aviso de versión se comprobaron en Chrome.

## Las 50 mejoras y cómo se probaron

| N.º | Mejora | Pruebas |
|---|---|---|
| 1 | Calibración de presión personal | 3 |
| 2 | Estabilizador según la velocidad | 1 |
| 3 | Punta predicha en lápiz de boceto y crayón | 2 |
| 4 | Mano apoyada que aprende de qué lado cae | 4 |
| 5 | Calidad adaptativa (modo ligero) | 2 |
| 6 | Grabación de 10 segundos del lápiz | 3 |
| 7 | Almacenamiento protegido | 1 |
| 8 | Diario de recuperación | 4 |
| 9 | Respaldo de toda la galería | 7 |
| 10 | Versiones anteriores de cada personaje | 4 |
| 11 | Guardar al salir | 2 |
| 12 | Indicador de espacio | 2 |
| 13 | Capas según la memoria | 1 |
| 14 | Historial comprimido | 2 |
| 15 | Guardado por zonas | 2 |
| 16 | Relleno en segundo plano | 2 |
| 17 | Lienzos de 3072 y 4096 px (experimental) | 4 |
| 18 | Autoprueba en el equipo | 4 |
| 19 | Aviso de actualización y novedades | 2 |
| 20 | Registro de errores | 1 |
| 21 | Modo zurdo | 1 |
| 22 | Gestos configurables | 4 |
| 23 | Tamaño de interfaz | 4 |
| 24 | Atajos de teclado editables | 3 |
| 25 | Historial de pasos | 3 |
| 26 | Pinceles propios | 3 |
| 27 | Inclinación en más pinceles | 1 |
| 28 | Grosor uniforme | 1 |
| 29 | Suavizar el último trazo | 3 |
| 30 | Pintar detrás | 1 |
| 31 | Rectángulo, triángulo y curva | 5 |
| 32 | Editar la forma con asas | 3 |
| 33 | Relleno arrastrando | 2 |
| 34 | Señalar el hueco de la línea | 1 |
| 35 | Base automática | 3 |
| 36 | Lazo por puntos, sumar y restar | 4 |
| 37 | Distorsionar por esquinas | 2 |
| 38 | Copiar y pegar | 3 |
| 39 | Reordenar capas arrastrando | 2 |
| 40 | Candado de capa | 3 |
| 41 | Paletas propias | 3 |
| 42 | Armonías | 2 |
| 43 | Vista en grises | 1 |
| 44 | Variantes de color | 3 |
| 45 | Reemplazar un solo color | 4 |
| 46 | Piezas propias | 2 |
| 47 | Guías ajustables | 3 |
| 48 | Simetría horizontal, de cuatro lados y radial | 4 |
| 49 | Referencia flotante | 2 |
| 50 | Exportar con tamaño, recorte, PSD y ZIP | 8 |

El número de pruebas es el de Chrome (137 en total, más una de la versión mostrada). La mayoría se repite en WebKit.

## Notas sobre algunas mejoras

- **8 y 15 comparten mecanismo.** El diario guarda la zona que cambió medio segundo después de cada trazo. Sirve a la vez para recuperar el trabajo y para que guardar cueste menos. El guardado completo llega al juntarse 12 zonas, al cambiar capas, tras 15 segundos sin dibujar o al salir.
- **11 ya existía en parte.** La versión 2.0 guardaba al pasar a segundo plano. Ahora guarda primero la zona pendiente, que es más rápido, y aplica antes una transformación a medias para no guardar la capa con un hueco.
- **10: las versiones se restauran como copia.** Nunca reemplazan al personaje actual.
- **44: las variantes guardan los colores, no la línea.** La capa de referencia se comparte. Al cambiar de variante se vacía el historial de deshacer.
- **50: el PSD se validó con un lector independiente** (psd-tools): capas, nombres, modos de fusión, opacidad, recorte, visibilidad y píxeles exactos.

## Errores encontrados y corregidos durante esta versión

| Zona | Qué pasaba | Corrección |
|---|---|---|
| Guardado | El guardado automático podía ocurrir con una selección flotante a medias y guardar la capa con un hueco. | El guardado espera a que termine la transformación; al salir de la app, la aplica primero. |
| Galería | Al repintar la galería dos veces seguidas, una miniatura podía quedarse sin cargar. | Las direcciones de las miniaturas se liberan una pasada después. |
| Atajos | El tamaño del pincel no cambiaba con las teclas cuando medía menos de 4 px. | Las teclas siempre suben o bajan al menos 1 px. |
| Pegar | Lo pegado podía quedar medio píxel desplazado y perder nitidez. | Se coloca en píxeles enteros. |
| Relleno arrastrando | Al cruzar el fondo se rellenaba todo el exterior. | Al arrastrar no se rellenan zonas que tocan el borde del lienzo. |
| Distorsionar | Quedaban costuras tenues entre los triángulos de la malla. | Los triángulos se solapan lo suficiente para cubrirlas. |
| Pintura mágica | Con «Solo un color», la ventana tapaba casi todo el dibujo. | La ventana se encoge hasta que eliges el color. |

## Límites

- **Lienzos de 4096 px.** En Chrome el trazo va fluido (menos de 6 ms por paso). En el WebKit de Linux tarda unos 49 ms por paso, que es demasiado lento. Ese motor dibuja por software y no representa al iPad, pero por eso el tamaño está marcado como experimental. La autoprueba indica si el equipo puede reservarlo.
- **Pintado de pantalla.** Las pruebas de rendimiento miden el trabajo de la app en cada cuadro, no el tiempo que tarda el navegador en pintar la pantalla. En el WebKit de Linux ese pintado añade unos 35 ms por cuadro con un lienzo de 2048 px. En el iPad lo hace la GPU y debería ser mucho menor, pero solo se puede confirmar en el equipo, con «Grabar 10 segundos del lápiz».
- **Apple Pencil y dedos simulados.** Los gestos táctiles y los eventos de lápiz con presión se probaron solo en Chrome.
- **Doble toque del Apple Pencil.** Safari no lo entrega a las apps web, así que no se puede configurar.
- **Almacenamiento protegido.** La app lo pide; concederlo depende de iPadOS.

## Cómo repetir las pruebas

```
cd fuente
python3 build.py
(cd dist && python3 -m http.server 8765) &
python3 pruebas/bateria.py            # 680 pruebas de la versión 2.0
python3 pruebas/bateria2.py           # 262 pruebas de las 50 mejoras
python3 pruebas/bateria2.py color extra chromium   # solo algunos grupos o un motor
```

La prueba del PSD necesita `pip install psd-tools`.
