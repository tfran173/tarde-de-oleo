# Plan — Tarde de Óleo

## Qué es

Una app web para pintar al óleo sin apuro. Funciona en PC y en Android con Chrome, sin instalar nada.
Tiene pintura con relieve (brillo y sombra), pinceles, una paleta de madera para mezclar colores y
sonidos relajantes del pincel. Es solo para mí y mis amigos.

Está inspirada en Slowbrush, pero con nombre, personaje y diseño propios (no se copia nada de Slowbrush).
El personaje (una gata dormilona) queda para la v2.

## Tecnología

- Vite + JavaScript
- WebGL 2 (dibujo y relieve)
- Pointer Events (mouse, dedo y lápiz con presión)
- [spectral.js](https://github.com/rvanwijnen/spectral.js) (MIT) para mezclar colores como pintura real
- Web Audio para el roce del pincel, generado en vivo

## Colores de la interfaz

| Uso | Color |
| --- | --- |
| Fondo alrededor del lienzo | `#2E2A26` |
| Lienzo (lino crudo) | `#EFE8DC` |
| Paleta (madera de arce) | `#C9A57B` |
| Botones y textos (crema) | `#F5EFE6` |
| Acento (terracota suave) | `#C47A5A` |

## Etapas

Una etapa por conversación.

| # | Etapa | Estado |
| --- | --- | --- |
| 1 | Base del proyecto | ✅ Hecha |
| 2 | Relieve de óleo | ✅ Hecha |
| 3 | Pinceles | ⬜ Pendiente |
| 4 | Paleta de madera | ⬜ Pendiente |
| 5 | Sonidos | ⬜ Pendiente |
| 6 | Interfaz calmada | ⬜ Pendiente |
| 7 | Android y publicación | ⬜ Pendiente |

### 1. Base del proyecto ✅
Proyecto con Vite, lienzo a pantalla completa con textura de tela y un pincel simple que pinta un color con mouse o dedo.
**Prueba:** pintar líneas de un color en el PC.

### 2. Relieve de óleo ✅
Capa de altura y shader de luz (normal mapping).
**Prueba:** trazos gruesos con brillo y sombra.

### 3. Pinceles
Pincel redondo, plano y espátula; carga de pintura que se gasta; presión del lápiz.

### 4. Paleta de madera
8 colores base: blanco titanio, amarillo cadmio, ocre, rojo cadmio, carmín, azul ultramar, verde vejiga, tierra sombra tostada.
Zona de mezcla con spectral.js; el pincel se carga tocando una mezcla.
**Prueba:** azul + amarillo = verde.

### 5. Sonidos
Roce generado que sigue la velocidad del trazo, ambiente de fondo opcional, volumen.

### 6. Interfaz calmada
Pantalla de bienvenida con botón "Empezar a pintar", menús suaves, deshacer/rehacer, guardar PNG,
guardado automático en el navegador.

### 7. Android y publicación
Prueba en Android y publicación en GitHub Pages.

## Registro de la etapa 1

**Hecho**
- Proyecto Vite + JavaScript (`npm run dev`, `npm run build`).
- Lienzo WebGL 2 a pantalla completa, con marco `#2E2A26` alrededor.
- Tela de lino procedural en un shader (hilos cruzados, irregulares).
- La pintura vive en una textura aparte (`src/pintura.js`), lista para sumarle la capa de altura en la etapa 2.
- Pincel redondo suave con Pointer Events: mouse, dedo y lápiz (el lápiz ya cambia el ancho según la presión).
- Al cambiar el tamaño de la ventana, lo pintado se conserva.
- Probado en Chrome (headless) en PC: líneas continuas, sin errores en consola.

**Pendiente / a tener en cuenta**
- Aún no probado en un Android real (etapa 7). Por ahora el dedo debería funcionar igual.
- Color fijo (terracota `#C47A5A`) y tamaño fijo: se elegirán con la paleta (etapa 4) y los pinceles (etapa 3).
- Sin relieve, sonido, deshacer ni guardado todavía.
- spectral.js aún no está instalado; se añade en la etapa 4.
- Si se cambia el tamaño de la ventana a algo más pequeño, la pintura que queda fuera se recorta (no se recupera al agrandar).

## Registro de la etapa 2

**Hecho**
- Capa de altura (`texAltura`, 16 bits): cuánta pintura hay en cada punto. Cada estampa del pincel escribe color y altura a la vez.
- Un trazo cargado sube la altura; los costados dejan un reborde y entre cerdas quedan surcos (cada cerda tiene su propia altura y su borde irregular).
- La carga baja suave al avanzar: el trazo empieza grueso y termina más seco (con cerdas que dejan de pintar). Es provisional; la carga real llega en la etapa 3.
- Las cerdas siguen la dirección del trazo (se suaviza para que un temblor no las gire).
- Shader de luz con normal mapping: la normal sale de la altura de los vecinos. Luz desde arriba a la izquierda, brillo húmedo (más fuerte donde hay más pintura) y sombra proyectada corta.
- Fluidez: la luz se recalcula solo en la zona recién pintada (con scissor) y se guarda en una textura (`texLuz`) que se copia a la pantalla. En la prueba, un trazo iluminó cerca de 0,6 % de la pantalla por cuadro.
- Al cambiar el tamaño de la ventana se conservan color y altura.
- Pincel de prueba un poco más grande (26 px) para que se aprecie el relieve.
- Probado en Chrome (headless, PC): trazos con relieve, brillo y sombra; cruces de trazos; toque suelto; redimensionar; consola sin errores.

**Pendiente / a tener en cuenta**
- No probado en un Android real (etapa 7). La fluidez en gama media está pensada pero sin medir en un aparato real.
- Si el celular no admite texturas de 16 bits (`EXT_color_buffer_float`), la altura baja a 8 bits y el relieve se ve menos fino.
- Pinturas gruesas sobre otras no se mezclan ni se arrastran (la espátula y la mezcla llegan en las etapas 3 y 4).
- Pequeñas ondas finas a lo largo del trazo (por el paso entre estampas); se puede pulir con el pincel real de la etapa 3.
- Sin sonido, deshacer ni guardado todavía.
