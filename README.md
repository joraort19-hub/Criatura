# Criatura Studio

App de dibujo para crear personajes caricaturescos desde cero en el iPad con Apple Pencil: boceto con guías de construcción, tinta con puntas afiladas, relleno inteligente que respeta la línea, sombras cel automáticas y piezas de cara listas para colocar.

App instalable: https://joraort19-hub.github.io/Criatura/

## Instalar en el iPad
1. Abre la dirección anterior en Safari.
2. Toca Compartir y luego Agregar a pantalla de inicio.

Funciona sin conexión. Los personajes se guardan en el propio iPad; para respaldarlos usa Proyecto, Guardar copia del proyecto.

## Estructura
- En la raíz está la app lista: `index.html`, `manifest.webmanifest`, `sw.js` e iconos.
- El código está en `fuente/src`. Para reconstruir: `cd fuente && python3 build.py pwa`, que genera `dist-app/`; copia su contenido a la raíz.
