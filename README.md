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

Si ya la tenías instalada, ábrela con conexión a internet y se actualizará sola. En Proyecto, al final del menú, debe decir «versión 3.0».

## Novedades de la versión 3.0
Cincuenta mejoras sobre la versión 2.0. Las principales:

- **Tu trabajo está más protegido.**
  - Diario de recuperación: cada trazo se guarda medio segundo después de terminarlo.
  - Respaldo de toda la galería en un solo archivo, y restauración sin reemplazar nada.
  - Versiones anteriores de cada personaje, que se restauran como copia.
- **Lápiz.** Calibración de presión con tu mano, estabilizador según la velocidad, mano apoyada que aprende de qué lado cae y grabación de 10 segundos para diagnosticar.
- **Pinceles.** Pinceles propios, grosor uniforme, pintar detrás, inclinación en más pinceles y suavizado del último trazo.
- **Formas rápidas.** Rectángulo, triángulo y curva, y asas para ajustar la forma después de dibujarla.
- **Relleno.** Relleno arrastrando por varias zonas, base automática y una marca donde la línea está abierta.
- **Selección y capas.** Lazo por puntos, sumar y restar, distorsionar, copiar y pegar entre personajes, candado de capa y capas que se reordenan arrastrando.
- **Color.** Paletas propias, armonías, vista en grises, variantes de color y reemplazo de un solo color.
- **Más.** Piezas propias, guías ajustables, simetría horizontal, de cuatro lados y radial, referencia flotante y exportación en PSD con capas.
- **Controles.** Modo zurdo, tamaño de interfaz, gestos configurables, atajos editables e historial de pasos.
- **Mantenimiento.** Autoprueba en el equipo, aviso de versión nueva y registro de errores.

Los personajes hechos con versiones anteriores se abren igual.

## Pruebas
La versión 3.0 pasó **942 de 942 pruebas automáticas** en Chrome y en WebKit, el motor de Safari: las 680 de la versión 2.0 y 262 nuevas. El informe, con sus límites, está en `fuente/pruebas/INFORME.md`.

## Estructura
- En la raíz está la app lista: `index.html`, `manifest.webmanifest`, `sw.js` e iconos.
- El código está en `fuente/src`. Para reconstruir:
  1. Ejecuta `cd fuente && python3 build.py pwa`, que genera `dist-app/`.
  2. Copia el contenido de `dist-app/` a la raíz.
- Las pruebas están en `fuente/pruebas`.
