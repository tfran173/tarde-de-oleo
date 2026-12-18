# Tarde de Óleo 🎨

Una app web para pintar al óleo sin apuro. Funciona en PC y en Android con Chrome, sin instalar nada.
Hecha para mí y mis amigos. El plan completo está en [PLAN.md](PLAN.md).

> Estado: **Etapa 6 de 7 + rediseño + pulido + capas + spray y esponja** — arriba solo el lienzo; la mesa de trabajo (paleta, pinceles, capas, ayuda de trazo, guardar, deshacer y sonido) sube desde abajo con la rueda del mouse, o con la pestañita en el celular. Incluye paleta de madera de 10 colores con mezcla como pintura real (incluye negro y gris), herramientas (pincel fino, redondo, plano y grande, espátula de pintura gruesa, esponja que da textura, spray de nubes suaves, borrador, un secador que mezcla colores y suaviza el relieve, y un gotero que toma colores del lienzo), hasta 5 capas, sonidos, pantalla de bienvenida, deshacer y rehacer (también a un toque en el celular), guardar como PNG y guardado automático en el navegador, con el historial de deshacer incluido. Una gata dormilona (cinco pelajes) vive junto a la pestaña: si la tocas se estira y, de vez en cuando, se levanta a pasear por el borde de abajo.

## Cómo abrirla en tu PC

Necesitas tener [Node.js](https://nodejs.org) instalado (versión 18 o más).

```bash
npm install     # solo la primera vez: descarga lo necesario
npm run dev     # abre la app
```

Abre en Chrome la dirección que aparece en la terminal (normalmente http://localhost:5173/tarde-de-oleo/) y pinta con el mouse.

## Capas

- En la mesa, junto a los pinceles, hay hasta **5 capas**. La de arriba tapa a las de abajo.
- Se pinta **solo en la capa elegida** (la marcada con el borde terracota). Toca el nombre de otra capa para pintar en ella.
- El **ojito** la oculta o la muestra; **subir** y **bajar** cambian el orden; **Capa nueva** pone una vacía encima de la elegida y **Borrar capa** quita la elegida (se puede deshacer).
- Los pinceles, la espátula, el borrador y el secador trabajan en la capa elegida; el relieve, el brillo y la sombra se ven entre capas.
- Deshacer y rehacer, el guardado automático y Guardar PNG funcionan con las capas (el PNG sale con lo que se ve).

## Espátula y gotero

- **Espátula:** deja una capa gruesa y plana de pintura, con rebordes a los costados, como un cuchillo de pintor. Usa el color cargado y tiene un sonido suave propio.
- **Gotero:** toca (o arrastra) sobre el lienzo para cargar el pincel con ese color. Al soltar vuelve a la herramienta de antes.

## Spray y esponja

- **Spray:** mantén apretado y sale una nubecita de color suave, sin bordes, que se va acumulando (aunque no muevas la mano). Sirve para el halo de la luna, el brillo bajito de una estrella (en un par de segundos) o nubes lejanas. Casi no deja relieve, no gasta la pintura del pincel y **mezcla con lo que ya hay** como pintura de verdad (amarillo sobre azul da verde). Si lo pasas rápido deja poco; si lo dejas quieto, se acumula. Tiene un siseo suave.
- **Esponja:** toca el lienzo (o arrástrala) y deja un patrón poroso e irregular del color elegido, con relieve. Cada toque es distinto, así que no se ve repetido: va bien para pasto, follaje o detalles rápidos. Con menos pintura, deja más agujeros.
- Las dos están en la bandeja de la mesa, junto a las demás, y funcionan con capas, deshacer y rehacer, el guardado automático y Guardar PNG. En la zona de mezcla de la paleta actúan como un pincel.

## La gata

- **Tócala** (clic o toque) y se estira. Solo ella recibe el toque: el resto del lienzo sigue pintando.
- **De vez en cuando pasea** por el borde de abajo y vuelve a su cojín. Si estás pintando, espera; y si empiezas en pleno paseo, se queda quieta y casi transparente.
- El pelaje (calicó, esmoquin, naranja, gris o negra) se elige en la mesa, en la sección "Gata".
- Para ver el paseo sin esperar, con `npm run dev` abre la consola del navegador y escribe `__gata.pasear()`.

## Deshacer

- **PC:** Ctrl+Z, Ctrl+Mayús+Z (o Ctrl+Y) y los botones de la mesa.
- **Celular:** un botoncito redondo arriba a la izquierda (deshacer, y rehacer cuando sirve), sin abrir la mesa.
- Los últimos 10 pasos se guardan junto con el cuadro: si recargas la página, puedes seguir deshaciendo.

## Probarla en el celular (misma red wifi)

Con `npm run dev` corriendo, la terminal también muestra una dirección tipo `http://192.168.x.x:5173/tarde-de-oleo/`.
Ábrela en Chrome de tu Android y pinta con el dedo.

## Pruebas en el navegador

Los scripts de `pruebas/` abren la app en Chrome (con [Playwright](https://playwright.dev), que hay que tener instalado: `npm i -D playwright && npx playwright install chromium`) y comprueban lo que se ve. Con `npm run dev` corriendo en otra terminal:

```bash
node pruebas/secador-borde.mjs      # el secador no oscurece la orilla de la pintura
node pruebas/capas.mjs              # capas: ver, ocultar, ordenar, deshacer, guardar y recargar
node pruebas/capas.mjs --movil      # lo mismo en un celular emulado
node pruebas/espatula-gotero.mjs    # la espátula (gruesa y plana) y el gotero
node pruebas/spray-esponja.mjs      # el spray (nube que se acumula y mezcla) y la esponja (porosa, con relieve)
node pruebas/spray-esponja.mjs --movil
node pruebas/fluidez.mjs            # mide la fluidez al pintar con la CPU frenada (PC; también con --movil)
```

Si la app no está en `http://127.0.0.1:5173/tarde-de-oleo/`, indica la dirección con `PRUEBA_URL`.

## Otros comandos

- `npm run build` — genera la versión final en la carpeta `dist/`.
- `npm run preview` — prueba esa versión final.

## Publicar en GitHub Pages

La app se publica sola en https://tfran173.github.io/tarde-de-oleo/ cada vez que hay un cambio en `main`.
Solo hay que activarlo una vez:

1. Abre el repo en GitHub y entra en **Settings** (Configuración).
2. En el menú de la izquierda, pulsa **Pages**.
3. En **Source** (Origen), elige **GitHub Actions**.
4. Haz el merge del pull request a `main` (o, si ya está en `main`, entra en la pestaña **Actions**, abre "Publicar en GitHub Pages" y pulsa **Run workflow**).
5. Espera 1 o 2 minutos a que el workflow termine con la marca verde y abre la dirección de arriba.
