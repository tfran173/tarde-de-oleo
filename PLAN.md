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
| 3 | Pinceles | ✅ Hecha |
| 4 | Paleta de madera | ✅ Hecha |
| 5 | Sonidos | ⬜ Pendiente |
| 6 | Interfaz calmada | ⬜ Pendiente |
| 7 | Android y publicación | ⬜ Pendiente |

### 1. Base del proyecto ✅
Proyecto con Vite, lienzo a pantalla completa con textura de tela y un pincel simple que pinta un color con mouse o dedo.
**Prueba:** pintar líneas de un color en el PC.

### 2. Relieve de óleo ✅
Capa de altura y shader de luz (normal mapping).
**Prueba:** trazos gruesos con brillo y sombra.

### 3. Pinceles ✅
Pincel redondo, plano y espátula; carga de pintura que se gasta; presión del lápiz.
Un selector sencillo de pincel en pantalla (la paleta llega en la etapa 4).
**Añadido pedido por Tomas:** "poder dar una asistencia de dibujo para mejorar el trazo". Es un estabilizador de trazo
que suaviza el temblor de la mano, con un control de tres opciones (apagado, suave, fuerte) y que funciona con mouse, dedo y lápiz.
**Prueba:** pintar con los tres pinceles, arrastrar pintura con la espátula y comparar una línea temblorosa con la ayuda apagada y en fuerte.

### 4. Paleta de madera ✅
8 colores base: blanco titanio, amarillo cadmio, ocre, rojo cadmio, carmín, azul ultramar, verde vejiga, tierra sombra tostada.
Zona de mezcla con spectral.js; el pincel se carga tocando una mezcla.
**Añadido pedido por Tomas:** que los pinceles se vean como objetos al lado de la paleta (como en slowbrush.app), en vez de botones abajo, con diseño propio y la ayuda de trazo (apagado, suave, fuerte) todavía cómoda de usar.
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
- spectral.js aún no está instalado; se añade en la etapa 4 (hecho).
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

## Registro de la etapa 3

**Hecho**
- Tres pinceles (`PINCELES` en `src/pintura.js`):
  - **Redondo**: el de las etapas anteriores.
  - **Plano**: huella rectangular con un giro fijo y más cerdas; hace una cinta ancha al moverlo de lado y una línea fina al moverlo a lo largo del filo.
  - **Espátula**: no echa pintura, arrastra la que ya está en el lienzo y la alisa; deja un pequeño reborde en los costados de la hoja. Se calcula en la GPU, una pasada por estampa, leyendo una copia de la zona.
- Carga de pintura que se gasta: cada pincel arranca cargado y se va secando con lo que recorre (el plano dura menos que el redondo). Provisional: hasta la etapa 4 cada trazo nuevo parte con el pincel lleno.
- Presión del lápiz: más presión = trazo más ancho y más cargado. Mouse y dedo usan presión fija (tamaño completo).
- **Ayuda de trazo** (`src/estabilizador.js`): filtro "One Euro". Suaviza fuerte cuando la mano va despacio, que es donde más se nota el temblor, y menos cuando va rápido. Solo mira posición y tiempo, así que sirve igual con mouse, dedo y lápiz.
  - Tres niveles: apagado, suave (por defecto) y fuerte.
  - Si la mano se detiene sin soltar, el pincel alcanza al puntero con suavidad; al soltar, el trazo termina justo donde soltaste.
  - Medido con una línea recta a 400 px/s con temblor de 2 px a 9 Hz: el temblor baja de 1,4 px a 0,7 px (suave) y 0,3 px (fuerte). A cambio el pincel va unos 11 px (suave) o 32 px (fuerte) detrás del puntero mientras se mueve rápido.
- Selector de pincel y de ayuda abajo en el centro: botones grandes (44 px o más), funcionan con el dedo y ocupan dos filas en pantallas angostas. Lo último elegido se recuerda en el navegador.
- Probado en Chrome (headless): PC con mouse real y celular emulado (Pixel 7) con dedo y lápiz con presión; los tres pinceles, la espátula sobre trazos gruesos, toque suelto con cada pincel; consola sin errores.

**Pendiente / a tener en cuenta**
- No probado en un Android real (etapa 7). Falta medir la fluidez de la espátula en un aparato de gama media (hace un par de copias pequeñas de textura por pasada).
- La espátula arrastra y aplana, pero no carga pintura propia: si empieza sobre el lienzo vacío, al cruzar un trazo lo corre y lo aclara en vez de llevarse mucho color.
- El pincel plano tiene un giro fijo (no sigue la dirección del trazo), como un pincel de verdad.
- No hay control de tamaño: cada pincel tiene el suyo. Se puede sumar en la etapa 6.
- El color sigue fijo (terracota) hasta la paleta de la etapa 4.
- Sin sonido, deshacer ni guardado todavía.

## Registro de la etapa 4

**Hecho**
- spectral.js 3.0 (MIT) instalado (`npm install spectral.js`). Mezcla por Kubelka-Munk: azul ultramar + amarillo cadmio da verde (`#60833C` en la prueba), no gris.
- **Paleta de madera** (`src/paleta.js`): dibujada en un canvas 2D (arce `#C9A57B` con vetas, canto, hueco del pulgar y brillo de barniz). Los 8 colores base son bolitas de pintura con brillo: blanco titanio, amarillo cadmio, ocre, rojo cadmio, carmín, azul ultramar, verde vejiga y tierra sombra tostada (`COLORES` en `src/mezcla.js`).
- **Zona de mezcla** (`src/mezcla.js`): cuadrícula de 160 x 104 celdas; cada una guarda un color (de spectral.js) y cuánta pintura tiene. Al arrastrar el pincel deja pintura y se lleva un poco de lo que había, así que mezclar es repetir pasadas. Se ve con relieve y sombra suave. La espátula junta y reparte la mezcla sin cargarse. Botón **Limpiar** para vaciarla.
- **Cargar el pincel**: tocar una bolita lo carga limpio con ese color; pasar arrastrando desde otro lado lo tiñe un poco; pasar por una mezcla se la lleva. El color va al lienzo (`cargarPincel` en `src/pintura.js`; el color ahora viaja en cada estampa, así que dos dedos pueden pintar con colores distintos).
- **La carga pasa de un trazo al siguiente**: el pincel se va secando mientras pintas (la punta del pincel dibujado se aclara) y se recarga en la paleta. Nunca queda en cero: sigue dejando un trazo seco.
- **Pinceles como objetos** (en `index.html` y `src/style.css`): mango de madera con barniz y punta terracota, virola de metal con surcos, cerdas (redondo en punta, plano cuadrado) y espátula de acero con cuello curvo. Están en una bandeja de madera junto a la paleta. El elegido sube y brilla; la punta toma el color cargado. Diseño propio, no copia el arte de Slowbrush.
- **Ayuda de trazo** (Apagado, Suave, Fuerte): sigue con botones de 44 px o más, en una fila bajo la paleta.
- **Pestaña "Paleta"** para esconder la mesa y pintar con toda la pantalla (se recuerda en el navegador). Con el celular en vertical la mesa ocupa el ancho de abajo; acostado se compacta.
- Teclado y lectores de pantalla: cada bolita tiene un botón invisible ("Cargar el pincel con ...").
- Probado en Chrome (headless): PC con mouse, celular emulado (390 x 844 y 844 x 390) con dedo y lápiz con presión; azul + amarillo = verde, cargar cada color, pintar con el color cargado, secado de la carga, los tres pinceles sobre la mezcla, esconder la mesa, teclado; consola sin errores.

**Pendiente / a tener en cuenta**
- No probado en un Android real (etapa 7). Falta medir la fluidez de la mezcla en un aparato de gama media (cada paso mezcla unas 130 celdas con spectral.js, medido en ~3 µs por mezcla en el PC).
- La mezcla vive solo en la pantalla: al recargar la página la paleta vuelve a estar limpia (el guardado automático llega en la etapa 6).
- Mezclar colores muy distintos en poca cantidad se tarda varias pasadas; es a propósito, como con pintura de verdad.
- Los bordes de la mezcla se ven un poco escalonados si se mira de muy cerca.
- Sin sonido, deshacer ni guardado todavía.
