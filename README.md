# Tarde de Óleo 🎨

Una app web para pintar al óleo sin apuro. Funciona en PC y en Android con Chrome, sin instalar nada.
Hecha para mí y mis amigos. El plan completo está en [PLAN.md](PLAN.md).

> Estado: **Etapa 1 de 7** — lienzo de tela y un pincel simple.

## Cómo abrirla en tu PC

Necesitas tener [Node.js](https://nodejs.org) instalado (versión 18 o más).

```bash
npm install     # solo la primera vez: descarga lo necesario
npm run dev     # abre la app
```

Abre en Chrome la dirección que aparece en la terminal (normalmente http://localhost:5173) y pinta con el mouse.

## Probarla en el celular (misma red wifi)

Con `npm run dev` corriendo, la terminal también muestra una dirección tipo `http://192.168.x.x:5173`.
Ábrela en Chrome de tu Android y pinta con el dedo.

## Otros comandos

- `npm run build` — genera la versión final en la carpeta `dist/`.
- `npm run preview` — prueba esa versión final.
