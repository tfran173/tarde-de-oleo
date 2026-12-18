# Tarde de Óleo 🎨

Una app web para pintar al óleo sin apuro. Funciona en PC y en Android con Chrome, sin instalar nada.
Hecha para mí y mis amigos. El plan completo está en [PLAN.md](PLAN.md).

> Estado: **Etapa 6 de 7 + rediseño** — arriba solo el lienzo; la mesa de trabajo (paleta, pinceles, ayuda de trazo, guardar, deshacer y sonido) sube desde abajo con la rueda del mouse, o con la pestañita en el celular. Incluye paleta de madera de 10 colores con mezcla como pintura real (incluye negro y gris), herramientas (pincel fino, redondo, plano y grande, espátula, borrador y un secador que mezcla colores y suaviza el relieve), sonidos, pantalla de bienvenida, deshacer y rehacer, guardar como PNG y guardado automático en el navegador.

## Cómo abrirla en tu PC

Necesitas tener [Node.js](https://nodejs.org) instalado (versión 18 o más).

```bash
npm install     # solo la primera vez: descarga lo necesario
npm run dev     # abre la app
```

Abre en Chrome la dirección que aparece en la terminal (normalmente http://localhost:5173/tarde-de-oleo/) y pinta con el mouse.

## Probarla en el celular (misma red wifi)

Con `npm run dev` corriendo, la terminal también muestra una dirección tipo `http://192.168.x.x:5173/tarde-de-oleo/`.
Ábrela en Chrome de tu Android y pinta con el dedo.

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
