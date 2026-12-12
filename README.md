# Criatura Studio

App de dibujo para crear personajes caricaturescos desde cero en el iPad con Apple Pencil. Incluye:

- boceto con guías de construcción
- tinta con puntas afiladas
- relleno inteligente que respeta la línea
- sombras cel automáticas
- piezas de cara listas para colocar

App instalable: https://joraort19-hub.github.io/Criatura/

## Instalar en el iPad
1. Abre la dirección anterior en Safari.
2. Toca Compartir y luego Agregar a pantalla de inicio.

Funciona sin conexión. Los personajes se guardan en el propio iPad. Para respaldarlos usa Proyecto → Guardar copia del proyecto.

Si ya la tenías instalada, ábrela con conexión a internet y se actualizará sola. En Proyecto, al final del menú, debe decir «versión 2.0».

## Novedades de la versión 2.0
- **El Apple Pencil responde de forma inmediata y estable.**
  - El dibujo ya no se redibuja completo en cada movimiento.
  - Levantar el lápiz ya no congela la app.
  - El guardado automático trabaja en segundo plano.
  - En el motor de Safari, el tiempo por cuadro bajó de 27 a 3 ms y levantar el lápiz, de 242 a 51 ms.
- **La tinta aparece al tocar** y llega hasta la punta del lápiz gracias a la punta predicha. El estabilizador es más ligero.
- **Inclinación del lápiz** en el lápiz de boceto y el crayón, y un ajuste de **fuerza mínima**.
- **La mano apoyada se ignora:** ya no mueve el lienzo ni deshace trazos.
- **Formas rápidas más precisas:** los círculos y elipses quedan donde los dibujaste, y los arcos pasan por el inicio y el final del trazo.
- **Colores exactos** en el aerógrafo y las puntas suaves.
- **Transformar** permite mover y estirar selecciones pequeñas con precisión.
- **Guardado sin pérdida y más rápido**, que también funciona en la navegación privada de Safari.
  - Los personajes de la versión anterior se abren igual y pasan solos al formato nuevo.
  - Ya no se pierden los últimos cambios si vuelves a la galería durante un guardado.
- Panel **Diagnóstico del lápiz** en Proyecto, para ver lo que la app recibe del Pencil.

## Pruebas
La versión 2.0 pasó **680 de 680 pruebas automáticas** en Chrome y en WebKit, el motor de Safari. El informe está en `fuente/pruebas/INFORME.md`.

## Estructura
- En la raíz está la app lista: `index.html`, `manifest.webmanifest`, `sw.js` e iconos.
- El código está en `fuente/src`. Para reconstruir:
  1. Ejecuta `cd fuente && python3 build.py pwa`, que genera `dist-app/`.
  2. Copia el contenido de `dist-app/` a la raíz.
- Las pruebas están en `fuente/pruebas`.
