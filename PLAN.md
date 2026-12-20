# Plan — Tarde de Óleo

## Qué es

Una app web para pintar al óleo sin apuro. Funciona en PC y en Android con Chrome, sin instalar nada.
Tiene pintura con relieve (brillo y sombra), pinceles, una paleta de madera para mezclar colores y
sonidos relajantes del pincel. Es solo para mí y mis amigos.

Está inspirada en Slowbrush, pero con nombre, personaje y diseño propios (no se copia nada de Slowbrush).
El personaje (una gata dormilona) llegó en la v2 (etapa 6d).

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
| 5 | Sonidos | ✅ Hecha |
| 6 | Interfaz calmada | ✅ Hecha |
| 6b | Rediseño: la mesa de trabajo sube desde abajo | ✅ Hecha |
| 6c | Herramientas nuevas: pincel fino, pincel grande, borrador y secador | ✅ Hecha (en revisión, pull request abierto) |
| 6d | v2: la gata dormilona | ✅ Hecha (en revisión, pull request abierto) |
| 6e | Pulir detalles: la gata reacciona y pasea, deshacer a un toque, rueda menos sensible, historial que sobrevive | ✅ Hecha (en revisión, pull request abierto) |
| 6f | Capas, espátula nueva, gotero y arreglo del secador | ✅ Hecha (en revisión, pull request abierto) |
| 6g | Spray (aerógrafo) y esponja | ✅ Hecha (en revisión, pull request abierto) |
| 6h | Cinta de pintor, pincel seco, alisador, tamaño ajustable y puntero real | ✅ Hecha (en revisión, pull request abierto) |
| 6i | Pulir los sonidos: una voz por herramienta, ambientes nuevos que no se cortan, ronroneo audible y tres volúmenes | ✅ Hecha (en revisión, pull request abierto) |
| 6j | Pulido: sonido al mezclar en la paleta, herramientas en familias, retoques de dibujo y guía de la primera vez | ✅ Hecha (en revisión, pull request abierto) |
| 6k | Teclas y rueda, zoom y mover, transparencia y unir capas, lienzos de otras formas y tres telas | ✅ Hecha (en revisión, pull request abierto) |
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
8 colores base: blanco titanio, amarillo cadmio, ocre, rojo cadmio, carmín, azul ultramar, verde vejiga, tierra sombra tostada
(en la etapa 6 se sumaron negro marfil y gris de Payne, ver abajo).
Zona de mezcla con spectral.js; el pincel se carga tocando una mezcla.
**Añadido pedido por Tomas:** que los pinceles se vean como objetos al lado de la paleta (como en slowbrush.app), en vez de botones abajo, con diseño propio y la ayuda de trazo (apagado, suave, fuerte) todavía cómoda de usar.
**Prueba:** azul + amarillo = verde.

### 5. Sonidos ✅
Roce generado que sigue la velocidad del trazo, ambiente de fondo, botón de silencio y volumen.
**Prueba:** pintar con los tres pinceles a distinta velocidad y oír cómo cambia; silenciar y subir/bajar el volumen; en Android, el audio arranca con el primer toque.

### 6. Interfaz calmada ✅
Pantalla de bienvenida con botón "Empezar a pintar" (que también arranca el audio), deshacer/rehacer, guardar PNG,
guardado automático en el navegador.
**Añadido pedido por Tomas:** "algunos colores difíciles, como el negro y gris" en la paleta de madera (negro marfil y gris de Payne).
**Prueba:** abrir, tocar "Empezar a pintar" y pintar con negro y con gris; deshacer y rehacer; guardar el PNG; recargar la página y ver que el cuadro sigue ahí.

### 6b. Rediseño de pantalla: la mesa de trabajo ✅
**Idea de Tomas:** "que en vez de interfaces para los ajustes, exportacion dentro del lienzo, al scrolear con la ruedita o bajar con una pequeña interfaz en celular, bajemos a bajo y esten las cosas (exportacion, paleta de colores, los pinceles, el estabilizador ect)".
Arriba solo el lienzo, sin botones encima. Al bajar aparece la **mesa de trabajo** con todo lo demás.
**Prueba:** en PC, bajar y subir con la rueda; en el celular, tocar y arrastrar la pestaña; pintar en la franja de lienzo con la mesa abierta.

### 6c. Herramientas nuevas ✅
**Pedido de Tomas:** "un pincel mas fino, un gran pincel circular para rellenar un fondo, ect, y un difuminador avanzado (no se si se pueda hacer como quiero, ya que muchas veces los difuminadores hacen que un color termine llenando el lugar en vez de crear la transicion y degradado de los colores) y tal vez un borrador, tal vez una idea divertida sea que el difuminador sea un secador, y tenga un sonido relajante de secador".
Pincel fino, pincel grande redondo, borrador y un difuminador con forma de secador de pelo, todos en la bandeja de la mesa con dibujo propio.
**Prueba:** en PC y en celular, pintar con el fino y con el grande; pintar azul junto a amarillo, pasar el secador por el límite y ver el degradado verde; borrar con el borrador y comprobar que se ve la tela; oír el secador (sube al mover, calla al soltar).

### 6d. La gata dormilona (v2) ✅
**Pedido de Tomas:** "la gata dormilona, tal vez customizable (como calico, tuxedo, ect)".
Una gata con dibujo propio duerme sobre un cojín junto a la pestaña de la mesa. Respira, mueve la oreja o la cola y se estira de vez en cuando. Se elige el pelaje en la mesa (calicó, esmoquin, naranja, gris, negra) y hay un ronroneo opcional.
**Prueba:** cambiar de pelaje y recargar; encender el ronroneo, silenciar y bajar el volumen; pintar y ver que la gata se queda quieta.

### 6e. Pulir detalles ✅
**Pedido de Tomas:** que la gata reaccione. Un clic o toque la hace estirarse y volver a acostarse; de vez en cuando, tranquila, se levanta, camina por el borde de abajo y vuelve a su cojín a dormir. Se ve bien con los cinco pelajes.
Además, los detalles que habían quedado pendientes: deshacer a un toque en el celular, rueda de la mesa menos sensible y que el historial de deshacer sobreviva al recargar.
**Prueba:** tocar a la gata (no pinta ni abre la mesa); esperar su paseo o provocarlo en desarrollo con `__gata.pasear()`; en el celular, pintar y tocar la flechita de arriba a la izquierda; en PC, rozar la rueda (no abre) y dar una vuelta (abre); pintar varios trazos, recargar y deshacer.

### 6f. Capas, espátula nueva, gotero y arreglo del secador ✅
**Pedidos de Tomas:** pintar en capas separadas ("para pintar más fácil"); una espátula que deje pintura gruesa y plana, con mucho relieve, como un cuchillo de pintor; un cuentagotas para recoger un color del lienzo; y arreglar el error del secador: al secar donde hay pintura cerca del borde aparecía una mancha negra en la orilla.
- **Capas:** hasta 5, desde la mesa (ver, ocultar, ordenar y elegir en cuál pintar). Respetan el relieve, el secador, el borrador, deshacer y rehacer, el autoguardado y guardar PNG.
- **Espátula:** ahora lleva pintura y la deja en una capa gruesa y plana, con rebordes marcados a los costados. Antes arrastraba la que ya estaba.
- **Gotero:** toca un color del lienzo y el pincel se carga con él.
- **Secador:** ya no oscurece la orilla de la pintura.
**Prueba:** pintar un parche rojo sobre tela vacía y secar sobre su borde (sin mancha oscura); pintar con la espátula y ver la franja plana con rebordes; tocar un color del cuadro con el gotero y pintar con él; agregar capas, ocultar una, subirla y bajarla, pintar en otra, deshacer, recargar la página.

### 6g. Spray y esponja ✅
**Pedidos de Tomas:**
- **Spray / aerógrafo:** "mientras mantienes apretado, sale una nubecita de color suave, sin bordes, que se va acumulando". Para el halo de la luna, el brillo bajito de las estrellas (en un par de segundos) y nubes a lo lejos en un mar de día, sin pintar con pincel fino y difuminar con el secador. Casi nada de relieve, mezcla natural de colores (spectral.js) y un sonido suave de spray.
- **Esponja:** no es para pintar lisito, es para dar textura: toca el lienzo con un patrón poroso e irregular del color elegido (pasto, follaje, detalles rápidos), distinto en cada toque, con algo de relieve.
- **Spray:** una nube suave que sale todo el rato que mantienes apretado (aunque no muevas la mano) y se acumula; mezcla con lo que ya hay con la misma mezcla espectral del secador (amarillo sobre azul da verde); casi sin relieve; no gasta la pintura del pincel; siseo suave.
- **Esponja:** un parche de contorno irregular con poros, que gira, cambia de tamaño y de reparto de poros en cada toque; deja relieve; con menos pintura tiene más agujeros; sonido sordo y esponjoso.
- Las dos están en la bandeja de la mesa (ahora son 10 herramientas) y funcionan con capas, deshacer y rehacer, autoguardado y guardar PNG.
**Prueba:** en PC y en celular, mantener el spray sobre azul oscuro con blanco (halo que crece en 2 segundos), pasar amarillo sobre azul (verde en el borde de la nube), dar varios toques de esponja y arrastrarla; deshacer, rehacer, recargar y guardar PNG.

### 6h. Cinta de pintor, pincel seco, alisador, tamaño ajustable y puntero real ✅
**Pedidos de Tomas:**
1. **Cinta de pintor:** marcar una zona para pintar encima sin pasarse, para bordes rectos como un horizonte; poder quitar la cinta.
2. **Pincel seco:** pinta "raspado", dejando ver la tela entre los pelos, para madera o rocas.
3. **Espátula de alisado (de metal):** aplana la pintura para que no se noten tanto las líneas de los trazos, sin quitar toda la textura ni la sensación de óleo; no mueve ni quita color, solo baja un poco el relieve de las marcas.
4. **Ajuste de tamaño (deslizador)** solo para las herramientas que no son variantes de tamaño (esponja, secador, spray, espátulas, borrador, pincel seco y similares); no para el fino ni el grande.
5. **Puntero** que muestre el tamaño y la forma reales de la herramienta elegida (círculo, franja de espátula, etc.).
Todo con capas, deshacer, autoguardado y bien en Android Chrome; cada herramienta nueva con su sonido suave.
- **Cinta:** se arrastra una línea; cruza todo el lienzo y tapa el lado derecho del sentido en que se tendió (izquierda a derecha tapa lo de abajo). Hasta 6; con 4 se arma una ventana. Se quita tocándola, con "Quitar cinta" o "Quitar todas"; "Cambiar lado" invierte la última. Una línea casi recta (3 grados) se endereza sola.
- **Pincel seco:** solo se pega en las cimas de los hilos de la tela, con rayas a lo largo del trazo y pintura delgada.
- **Alisador:** baja el relieve de lo que pasa, con un "piso" de textura, sin tocar el color.
- **Deslizador de tamaño** para plano, seco, espátula, alisador, esponja, spray, borrador y secador; cada uno recuerda su tamaño.
- **Puntero** con la forma y el tamaño reales (la espátula y el alisador giran con la mano).
- La bandeja pasa a **13 herramientas**: en pantallas angostas (celular, tablet) va en **dos estantes**.
**Prueba:** tender un horizonte con la cinta y pintar el cielo pasando por encima (borde recto), quitarla y deshacer; rascar con el pincel seco sobre madera o roca; alisar un empaste y ver que los surcos bajan pero la textura sigue; mover el deslizador de la esponja o el spray y ver el puntero cambiar; recargar la página.

### 6j. Galería de cuadros y speedpaint ✅
**Pedido de Tomas:**
1. **Galería:** botón "Salvar en la galería" en la mesa; solo se guardan los cuadros que él salva, con un título. La galería muestra cada cuadro en un marco de madera con su placa, sobre una pared tranquila. Desde ahí: abrir para seguir pintando, cambiar el título, borrar (con confirmación) y bajar como imagen. IndexedDB con miniatura; avisar que si se borran los datos del navegador se pierden y ofrecer bajar.
2. **Speedpaint:** la app graba el proceso mientras pinta (fotos del lienzo cada pocos trazos, liviano), se guarda con el cuadro, y desde la galería se ve el cuadro pintándose solo en cámara rápida y se baja el video (WebM con MediaRecorder). Con capas y deshacer. Sin frenar el pincel, en PC y Android Chrome.
- Archivos nuevos: `src/proceso.js` (grabador, reproductor y video), `src/galeria.js` (la pantalla), `src/galeria-bd.js` (datos), `src/descarga.js`, `src/zip.js`, `pruebas/galeria.mjs`. `src/guardado.js` pasa a la base de datos versión 2 (seis tiendas; la de antes no se toca).
- `pintura.capturarFoto(lado)`: la GPU achica el cuadro ya iluminado (un `blitFramebuffer`) y solo se leen los píxeles chicos.
**Prueba:** pintar con capas, deshacer, salvar con título, ver el cuadro colgado, abrirlo, verlo pintarse y bajar imagen y video.

### 6k. Teclas, zoom, capas con transparencia, lienzos de otras formas y telas ✅
**Pedido de Tomas:**
1. **Teclas:** la barra espaciadora abre y cierra la mesa (la ruedita ya no); la ruedita cambia el tamaño de la herramienta mientras pinta; una letra por herramienta (a la vista en la mesa y en la guía); Ctrl+Z deshacer y Ctrl+Y / Ctrl+Mayús+Z rehacer.
2. **Zoom y mover** el lienzo (PC y dos dedos en el celular), con una forma fácil de volver a la vista completa.
3. **Capas:** transparencia por capa y unir una capa con la de abajo.
4. **Lienzos** cuadrado, vertical y panorámico al crear uno nuevo, centrados en pantalla (también al girar el celular o abrir un cuadro de la galería hecho en otra pantalla).
5. **Tela a elegir** al crear un lienzo: lino fino, tela gruesa y tabla de madera (cambia la textura y el relieve).
Todo con deshacer, autoguardado, galería y speedpaint.
- Archivos nuevos: `src/vista.js` (zoom y desplazamiento), `pruebas/teclas-vista-lienzos.mjs`, `pruebas/vista-celular.mjs`, `pruebas/galeria-formatos.mjs`.
**Prueba:** barra espaciadora, rueda y letras; Ctrl + rueda y botón del medio; pellizcar con dos dedos; unir dos capas con una transparente y deshacerlo; crear un lienzo vertical con tabla, recargar, salvarlo en la galería, girar la pantalla y abrirlo.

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
  - **Espátula**: ~~no echa pintura, arrastra la que ya está en el lienzo y la alisa~~ → cambió en la etapa 6f: ahora deja pintura gruesa y plana (ver "Registro de la etapa 6f").
- Carga de pintura que se gasta: cada pincel arranca cargado y se va secando con lo que recorre (el plano dura menos que el redondo). Provisional: hasta la etapa 4 cada trazo nuevo parte con el pincel lleno.
- Presión del lápiz: más presión = trazo más ancho y más cargado. Mouse y dedo usan presión fija (tamaño completo).
- **Ayuda de trazo** (`src/estabilizador.js`): filtro "One Euro". Suaviza fuerte cuando la mano va despacio, que es donde más se nota el temblor, y menos cuando va rápido. Solo mira posición y tiempo, así que sirve igual con mouse, dedo y lápiz.
  - Tres niveles: apagado, suave (por defecto) y fuerte.
  - Si la mano se detiene sin soltar, el pincel alcanza al puntero con suavidad; al soltar, el trazo termina justo donde soltaste.
  - Medido con una línea recta a 400 px/s con temblor de 2 px a 9 Hz: el temblor baja de 1,4 px a 0,7 px (suave) y 0,3 px (fuerte). A cambio el pincel va unos 11 px (suave) o 32 px (fuerte) detrás del puntero mientras se mueve rápido.
- Selector de pincel y de ayuda abajo en el centro: botones grandes (44 px o más), funcionan con el dedo y ocupan dos filas en pantallas angostas. Lo último elegido se recuerda en el navegador.
- Probado en Chrome (headless): PC con mouse real y celular emulado (Pixel 7) con dedo y lápiz con presión; los tres pinceles, la espátula sobre trazos gruesos, toque suelto con cada pincel; consola sin errores.

**Pendiente / a tener en cuenta**
- No probado en un Android real (etapa 7). ~~Falta medir la fluidez de la espátula~~ (la espátula cambió en la etapa 6f y ya no copia texturas).
- ~~La espátula arrastra y aplana, pero no carga pintura propia~~ → en la etapa 6f la espátula lleva pintura propia y deja una capa plana.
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

## Registro de la etapa 5

**Hecho**
- Todo el sonido se genera en vivo con Web Audio en `src/sonido.js`. No hay archivos de audio (ver "Decisión" abajo).
- **Roce del pincel**: ruido rosa que pasa por filtros. Cambia con:
  - **Velocidad del trazo**: mano lenta = susurro grave, mano rápida = más fuerte y más claro. Se mide sobre el pincel real (ya con la ayuda de trazo), no sobre la mano. Si la mano se detiene, el sonido baja y calla en unas décimas de segundo.
  - **Carga de pintura**: pincel cargado = sonido más redondo y blando; pincel seco = más raspado, más agudo y con más "granos" (el temblor de las cerdas).
  - **Pincel**: redondo (cálido y suave), plano (más ancho, un susurro de brocha), espátula (raspado más agudo y granulado, sin depender de la carga porque no lleva pintura).
  - **Presión del lápiz**: más presión, un poco más de volumen.
  - Un toque suelto (sin arrastrar) deja un golpecito blando. La espátula sola no suena al tocar, como no deja marca.
  - Con dos dedos a la vez suena el trazo más rápido (una sola voz, para que no se acumule).
- **Ambiente**: colchón de 4 notas que cambia de acorde cada 20 a 30 segundos con un deslizamiento suave, soplo de aire que sube y baja, y notas sueltas tipo caja de música (escala pentatónica de Re, no chocan con los acordes), con un eco largo y oscuro. Sube despacio al empezar. Como se genera sin parar y nunca se repite, no existe un punto de corte del loop.
- **Silencio y volumen** (arriba a la derecha): botón de silencio y barra de volumen, ambos de 44 px de alto para el dedo. El volumen sigue una curva (la mitad de la barra suena a la mitad). Si se baja el volumen a 0 el icono muestra silencio; mover la barra hacia arriba quita el silencio. Ambos se recuerdan en el navegador. En silencio el motor de audio se pausa (no gasta batería). Hay un compresor suave al final para cuidar los oídos.
- **Arranque con el primer toque** (pensado para Android Chrome): el contexto de audio se crea y se reanuda con el primer gesto que Chrome acepta (soltar el dedo, clic, tecla; con mouse desde que aprietas). Se reanuda de nuevo si el sistema lo pausa, y se pausa al esconder la pestaña.
- Probado en Chrome (headless): PC con mouse y celular emulado (Pixel 7) con dedo. El contexto arranca con el primer toque; el roce sube con la velocidad y se aclara (redondo: de unos 1000 Hz lento a 1600 Hz rápido; plano: 1700 a 2600 Hz; espátula: 2600 a 3300 Hz); calla al soltar; el silencio pausa el motor y el volumen cambia la ganancia; lo guardado se recupera al recargar; ambiente 30 segundos seguidos sin errores (pasa por un cambio de acorde y notas sueltas); consola sin errores. Nivel medido antes del volumen maestro: ambiente cerca de -29 dB, roce de -39 dB (lento) a -23 dB (rápido).

**Decisión: audio generado en vez de Pixabay o Freesound**
- Esta sesión no tiene salida a pixabay.com ni freesound.org (red restringida), y Freesound además pide cuenta para descargar. Un archivo CC0 sí se puede sumar a mano después (se pondría en `public/` y se cargaría con `fetch` + `decodeAudioData`).
- El audio generado pesa 0 bytes extra, no tiene licencia que cuidar y no tiene corte de loop.

**Pendiente / a tener en cuenta**
- **No lo he escuchado con oídos**: no hay salida de audio en esta sesión. Medí nivel y brillo con analizadores, pero el gusto (si el roce es lo bastante suave, si el ambiente relaja) hay que juzgarlo en un aparato real. Los números para ajustar están al principio de `src/sonido.js` (`SONIDO_PINCEL`, `ACORDES`, y las ganancias del ambiente).
- No probado en un Android real (etapa 7). En Chrome de Android, con el dedo, el primer sonido sale al **levantar** el dedo (el navegador no cuenta apoyar el dedo como gesto), así que el primer trazo de la sesión puede ir sin roce. En la etapa 6, el botón "Empezar a pintar" de la bienvenida arrancará el audio antes del primer trazo.
- El roce se oye solo mientras se mueve el pincel; no hay sonido de cambiar de pincel ni de cargar la paleta.
- La espátula suena igual esté sobre pintura o sobre lienzo vacío.
- Sin deshacer ni guardado todavía.

## Registro de la etapa 6

**Hecho**
- **Colores difíciles** (pedido de Tomas): la paleta pasa de 8 a 10 colores, sin quitar ninguno (`COLORES` en `src/mezcla.js`).
  - **Negro marfil** `#1B1A19` y **gris de Payne** `#5D6670` (un gris azulado, el de los tubos de óleo). Ninguno es negro ni gris puro: así spectral.js los mezcla como pintura de verdad.
  - Probado con spectral.js: negro + amarillo da verde oliva (`#988F2B` al 50 %), negro + blanco da gris (`#A4A29F`), gris de Payne + blanco da un azul grisáceo claro, gris de Payne + amarillo da un verde apagado. El negro tiñe fuerte (poco negro ya oscurece mucho), como en el tubo real.
  - Las bolitas nuevas van en el borde de abajo a la derecha, después de la tierra sombra (`POSICIONES` en `src/paleta.js`).
- **Paleta sin apretar en el celular**: con el celular en vertical, la paleta usa casi todo el ancho (hasta 300 px; antes 170 px) y las bolitas quedan del tamaño de un dedo (unos 28 px de ancho en vez de 16 px). Los pinceles y la ayuda de trazo bajan a sus propias filas; en pantallas bajitas la paleta se achica un poco (`44dvh`) para dejar lienzo a la vista. Acostado, la paleta crece un poco (hasta 240 px). La pestaña "Paleta" sigue escondiendo toda la mesa.
- **Bienvenida** (`#bienvenida`): título, frase y el botón **Empezar a pintar**. Ese clic enciende el audio (`sonido.despertar()`), así que en Android el primer trazo ya suena con roce. Mientras está abierta tapa el lienzo y el teclado no llega a lo de atrás. Si hay un cuadro guardado, avisa que sigue ahí. El botón espera unos instantes a que se recupere el cuadro, para no pisarlo.
- **Barra del cuadro** (arriba a la izquierda, botones de 44 px): deshacer, rehacer, guardar imagen y lienzo nuevo. Atajos de PC: Ctrl+Z, Ctrl+Mayús+Z (o Ctrl+Y) y Ctrl+S.
- **Deshacer y rehacer** (`src/pintura.js`): antes de cada trazo se guarda una copia del cuadro (color y altura) en la GPU; varios dedos a la vez cuentan como un solo paso. Pintar de nuevo borra lo que se podía rehacer. El número de pasos depende del tamaño de la pantalla (de 6 a 30, con unos 120 MB de GPU como tope). Si cambia el tamaño de la ventana, las copias se acomodan igual que el cuadro. **Lienzo nuevo** también se puede deshacer, por eso no pregunta "¿seguro?". Deshacer no toca la mezcla de la paleta.
- **Guardar PNG**: baja la imagen del cuadro tal como se ve (con relieve y luz, sin botones) y con el tamaño real del lienzo. Nombre: `tarde-de-oleo-AAAAMMDD-HHMM.png`.
- **Guardado automático** (`src/guardado.js`): 2 segundos después del último cambio (y al esconder la pestaña o cerrar) se guardan en IndexedDB el color y la altura del cuadro, la mezcla de la paleta y el pincel cargado. Los bytes van comprimidos con gzip. Todo queda en este navegador; no sale del aparato. Los ajustes (pincel, ayuda, volumen, silencio, mesa) ya se guardaban aparte. Se pide al navegador que no borre los datos si falta espacio.
- **Avisos suaves**: un cartelito arriba ("Imagen guardada", "Lienzo nuevo. Puedes deshacerlo", "Cuadro guardado en este navegador", este último como mucho cada 30 segundos).
- Probado en Chrome (headless): PC (1280 x 800, mouse) y celular emulado (Pixel 7, dedo), 64 comprobaciones: la bienvenida tapa el lienzo y el clic enciende el audio (`running`); las bolitas de negro y gris cargan su color y pintan; deshacer y rehacer devuelven el cuadro **idéntico píxel a píxel** (con teclado y con botones); la descarga es un PNG del tamaño del lienzo; tras recargar, el cuadro, la mezcla y el color cargado vuelven iguales; lienzo nuevo se deshace; deshacer funciona después de cambiar el tamaño de la ventana; consola sin errores. También se revisó el diseño a 360 x 640, 412 x 915 (Pixel 7) y 844 x 390.

**Pendiente / a tener en cuenta**
- No probado en un Android real (etapa 7): sobre todo el primer sonido con el botón, la descarga del PNG (Chrome de Android la manda a "Descargas") y el tamaño de las bolitas con el dedo de verdad.
- Si se abre el cuadro en una pantalla más chica que donde se guardó, lo que queda fuera se recorta (pasa lo mismo al achicar la ventana). Si es más grande, queda pegado arriba a la izquierda.
- ~~El historial vive solo mientras la página está abierta~~ → resuelto en la etapa 6e: los últimos 10 pasos sobreviven a recargar.
- Un guardado puede perderse si el sistema cierra el navegador sin avisar justo en los 2 segundos siguientes al último trazo.
- Un toque con la espátula sobre el lienzo vacío (que no cambia nada) igual cuenta como un paso de deshacer.
- Con la paleta en vertical ocupa más pantalla que antes (la ventaja es poder tocar bien los 10 colores); la pestaña "Paleta" la esconde.

## Registro del rediseño (mesa de trabajo)

**Hecho**
- **Lienzo limpio**: arriba ya no hay barra, sonido ni paleta flotando. Lo único que se ve sobre el lienzo es una pestañita abajo en el centro ("Mesa", con una gota del color cargado, para saber con qué color pintas sin abrir nada).
- **La mesa** (`src/mesa.js`, `#mesa` en `index.html`) sube desde abajo y guarda todo: paleta de madera y "Limpiar mezcla", los tres pinceles, ayuda de trazo, deshacer, rehacer, guardar PNG, lienzo nuevo, silencio y volumen. Los botones de cuadro ahora llevan texto debajo del icono, para no tener que adivinar.
- **PC**: la rueda del mouse (o el panel táctil) baja y sube la mesa. La mesa sigue a la rueda y, al parar, se acomoda arriba o abajo: una sola vuelta de rueda basta. Si la mesa tiene más cosas de las que caben (pantalla baja), la rueda primero la recorre por dentro.
- **Celular**: el dedo pinta, así que la mesa se abre con la pestañita. Se toca (abre o cierra) o se arrastra: el panel sigue al dedo y, al soltar, decide por la velocidad (un gesto rápido) o por dónde quedó (uno lento). La zona de toque es más grande que lo que se ve.
- **Franja de lienzo**: con la mesa abierta, la mesa nunca pasa del 82 % de la pantalla; arriba queda lienzo para comparar el color, y **se puede pintar ahí** sin cerrar la mesa. Medido: 44 % de la pantalla libre en un Pixel 7 vertical, 40 % en 390 x 844, 30 % en 360 x 640.
- **El lienzo no se mueve ni cambia de tamaño**: la mesa lo tapa desde abajo. Así lo pintado no se recorta.
- No se abre la mesa mientras pintas ni con la bienvenida abierta. Escape la cierra; la pestaña es un botón (Enter o espacio). Cerrada, lo que hay dentro no recibe teclado (`inert`).
- Siempre arranca cerrada (antes se recordaba si la paleta estaba abierta). Los ajustes de pincel, ayuda, volumen y silencio se siguen recordando.
- La ayuda del principio cambia según el aparato: "Baja con la rueda del mouse..." en PC y "Toca la pestaña de abajo..." en celular táctil.
- Diseño: tres columnas en PC y celular acostado (paleta, pinceles, ajustes); una sola columna en celular vertical. Mismo estilo calmado, mismos colores y mismos pinceles de antes.
- Probado en Chrome (headless): PC 1280 x 800 con mouse real (rueda abre y cierra, rueda corta vuelve a cerrar, Escape, teclado, clic en la pestaña, la rueda no abre mientras se pinta ni con la bienvenida, cargar color, pinceles, ayuda, deshacer y rehacer, PNG, silencio y volumen, recargar) y celular emulado Pixel 7 en 412 x 915, 390 x 844 y 360 x 640, además de acostado en 640 x 360, 844 x 390 y 915 x 412 (tocar y arrastrar la pestaña, pintar en la franja, botones de al menos 44 px, sin scroll horizontal, girar con la mesa abierta); consola sin errores.

**Pendiente / a tener en cuenta**
- No probado en un Android real (etapa 7): sobre todo cómo se siente arrastrar la pestaña con el dedo y la altura de la mesa en tu pantalla.
- ~~En el celular, deshacer ya no está a un toque~~ → resuelto en la etapa 6e (botoncito arriba a la izquierda). En PC siguen Ctrl+Z, Ctrl+Mayús+Z y Ctrl+S con la mesa cerrada.
- ~~En PC con rueda libre o panel táctil muy sensible, un roce suelto puede abrir la mesa~~ → resuelto en la etapa 6e. Los números para ajustar están al principio de `src/mesa.js`.
- Con la mesa a medio camino (mientras se arrastra) se ve un poco del lienzo recortado por la mesa: es normal, no se pierde nada.

## Registro de las herramientas nuevas (6c)

**Hecho**
- La bandeja de la mesa pasa de 3 a 7 herramientas, con dibujo propio cada una (mismo estilo de madera, metal y cerdas): **Fino, Redondo, Plano, Grande, Espátula, Borrador, Secador**. Las nuevas se agregaron sin quitar nada. La última elegida se recuerda (`pincel` en el navegador, ahora acepta los siete nombres).
- **Pincel fino** (`fino` en `PINCELES`, `src/pintura.js`): 9 px, cerdas finas, la carga dura mucho. Con lápiz el trazo va de ~3 a 9 px según la presión.
- **Pincel grande** (`grande`): 130 px, 24 cerdas, relieve más suave (`surco` 0,55: las cerdas dejan surcos menos marcados que en el redondo) y una estampa cada 8 % del tamaño. Para rellenar un fondo en pocas pasadas. Un atributo nuevo por estampa (`aSurco`) lleva ese valor al shader.
- **Borrador** (`borrador`): 46 px, borde suave. En la GPU no pone nada: deja pasar solo `1 - alfa` de lo que había, así que el **color y la altura bajan juntos**. Donde borra del todo queda la tela a la vista; en el borde la pintura se adelgaza de a poco y el relieve adelgaza igual (se ve un reborde fino, sin cortes bruscos). Un toque suelto también borra. Es un pase distinto del pincel (otra mezcla de la GPU), y las estampas pendientes se envían antes de cambiar de uno al otro.
- **Secador** (`secador`, `src/secador.js` y `src/espectro.js`): 100 px. En cada pasada, cada píxel mira 12 puntos alrededor (a ~18 px), **promedia sus colores con la mezcla de spectral.js** y se acerca a ese promedio; la altura se promedia igual, un poco más fuerte (por eso el empaste se alisa). Como es un promedio y no un arrastre, **ningún color llena el lugar del otro**: azul junto a amarillo termina en una franja que pasa por verde y los dos siguen en sus lados; una zona de un solo color no cambia por muchas pasadas que reciba.
  - La mezcla corre en la GPU con el mismo método de spectral.js 3.0 (7 curvas base, Kubelka-Munk, tabla de color), pero con **13 bandas en vez de 38** (spectral.js corre en el procesador y aquí hay que mezclar miles de píxeles por trazo). Verificado contra la librería: azul ultramar + amarillo cadmio da `114,143,64` (spectral.js: `113,143,56`); un amarillo puro se aclara un poco al ir y volver por el espectro y el shader lo descuenta, para que no se acumule.
  - **Diferencia con spectral.js a propósito:** los puntos pesan por cercanía y cantidad de pintura, no por luminosidad. spectral.js, por defecto, hace que un color claro pese mucho más que uno oscuro; en un degradado eso deja que el amarillo se coma al azul, justo lo que pidió Tomas evitar.
  - Si lo dejas apoyado sin mover, sigue soplando (más suave, cada ~90 ms).
  - Sobre la paleta de madera: el borrador limpia la mezcla y el secador suaviza los límites entre colores de la zona de mezcla (celdas con pintura, sin llevarla a celdas vacías). Ninguno carga color de las bolitas.
- **Sonido** (`src/sonido.js`):
  - Roce propio para fino (más agudo y fino), grande (más grave y ancho) y borrador (goma suave). El borrador y la espátula no dependen de la carga.
  - **Secador:** dos partes generadas con Web Audio: un zumbido de motor (tres tonos senoidales graves de 92, 184 y 276 Hz con una variación lenta mínima) y un soplo de aire (ruido en banda baja, ~520 Hz). Apoyado suena bajito; con el movimiento sube de nivel y se aclara un poco; al soltar baja de tono y se apaga en menos de medio segundo. Medido en Chrome (antes del volumen maestro): quieto -35 dB, lento -32 dB, rápido -21 dB (el roce de los pinceles va de -39 a -23 dB); 0,15 s después de soltar baja a -27 dB y a 1,15 s ya es silencio. Centro del sonido: ~225 Hz quieto, ~630 Hz rápido; la nota más fuerte es el zumbido de 86-97 Hz.
- Deshacer y rehacer funcionan con las cuatro herramientas (probado: el cuadro vuelve idéntico byte a byte tras deshacer fino, borrador y secador).
- Probado en Chrome (headless): PC 1280 x 800 (mouse real) y 1024 x 700; celular emulado Pixel 7 (dedo con eventos táctiles) en 412 x 915, 390 x 844, 360 x 640, y acostado 844 x 390 y 640 x 360. La bandeja no tiene scroll horizontal en ninguno y los botones miden al menos 40 px de ancho; consola sin errores.

**Pendiente / a tener en cuenta**
- **El sonido del secador no lo he oído con oídos** (no hay salida de audio en esta sesión): medí nivel y color con un analizador. Si suena demasiado grave, fuerte o "de máquina", los números para ajustar están en `SONIDO_SECADOR` al principio de `src/sonido.js`.
- **No probado en un Android real.** El secador hace por estampa una copia chica de la zona y una pasada con 12 lecturas por píxel; en esta sesión solo corrió con la GPU por software (lenta). En un celular de gama media puede ir más pesado que la espátula: si se nota, se baja `TOMAS` en `src/secador.js` o se sube `paso` del secador en `PINCELES`.
- Los números del secador (`soplo`, `fuerza`, `relieve`, `paso`) están en `PINCELES` y se ajustan a gusto: más `soplo` = degradado más ancho por pasada; más `fuerza` = mezcla más rápido.
- Una sola pasada del secador da un degradado de unos 40 a 60 px; para uno más ancho se repite. El efecto se concentra en el centro de la huella (se apaga hacia el borde).
- El secador también suaviza un poco el borde de la pintura sobre la tela (la pintura se corre unos píxeles), pero no se come el cuadro.
- Con 7 herramientas, en celular acostado y vertical los botones quedan algo más angostos (40 a 50 px): se tocan bien, pero con dedos grandes conviene probarlo.
- El dibujo del secador (y del borrador) es propio, sin copiar ninguno existente.

## Registro de la gata dormilona (6d)

**Hecho**
- **Dibujo** (`#gata` en `index.html`, SVG propio): gata acurrucada con la cabeza sobre las patas, cola enroscada y cojín terracota con hilvanes. Vive dentro de `#mesa`, justo a la derecha de la pestaña, así que sube y baja con ella; cerrada, queda sentada en el borde de abajo. No recibe toques (el dedo la atraviesa) y mide 96-128 px de ancho (84 px en celular acostado).
- **Pelajes** (variables CSS en `style.css`, atributo `data-pelaje`): calicó, esmoquin, naranja (atigrada), gris (atigrada) y negra. Se eligen con cinco muestras redondas en la mesa, sección "Gata". Se guarda en `pelaje` del navegador (por defecto calicó). Las negras llevan un contorno claro para que se vean sobre la madera oscura.
- **Movimiento** (`src/gata.js` + animaciones CSS, solo `transform` y `opacity`): respira (4,6 s) y salen "z" suaves. Cada 7-17 s hace una cosa distinta a la anterior: mueve la oreja, agita la punta de la cola o se estira (3,8 s). Con `prefers-reduced-motion` queda quieta.
- **No molesta al pincel:** mientras hay un trazo, la gata se pausa (clase `quieta`: animaciones en pausa, no se programa nada) y se aclara al 30 % para no tapar lo que pintas; al soltar vuelve. Tiene capa propia (`will-change`, `contain`), así que no repinta la mesa.
- **Ronroneo** (`src/sonido.js`, `ronronear()`): opcional y apagado al principio (botón de la patita; se guarda en `ronroneo`). Es un tren de pulsos de 24,5 Hz con sus armónicos hasta ~380 Hz más un soplo de aire al mismo ritmo, bajo una respiración lenta de 0,23 Hz. Pasa por la ganancia maestra: **el botón de silencio y el volumen lo controlan** igual que al resto. Apagado se desarma por completo (no gasta CPU). Si estaba encendido al recargar, empieza con el primer toque (Empezar a pintar), como todo el audio. Si lo enciendes con el sonido en silencio, avisa.

**Probado** (Chrome headless, PC 1280 x 800 con mouse y Pixel 7 emulado en 412 x 915, 844 x 390 y 360 x 640, con toque)
- Los cinco pelajes se ven bien sobre el lienzo y sobre la mesa; el elegido y el ronroneo sobreviven a recargar.
- Ronroneo: sonando (nivel RMS ~0,02 con volumen 60 %, antes de subirlo un poco), silencio lo deja en 0 y suspende el audio, volumen 0 lo deja en ~0, apagarlo lo desarma.
- Acciones de oreja, cola y estirarse corren y terminan solas; al pintar la gata pasa a `quieta` y al soltar se reanuda.
- Fluidez con la CPU frenada 4x (como un celular de gama media), 120 puntos de trazo: mediana 16,7 ms por cuadro y p95 33 ms, igual con la gata, sin ella o sin pausarla. Consola sin errores.

**Pendiente / a tener en cuenta**
- No probado en un Android real (etapa 7): cómo suena el ronroneo en el parlante del celular (las frecuencias graves casi no salen en parlantes chicos) y cuánto tapa la gata la esquina de abajo.
- Con la mesa cerrada la gata cubre una esquinita del lienzo abajo a la derecha (~100 x 70 px) mientras no pintas.

## Registro de pulir detalles (6e)

**Hecho**

*La gata reacciona* (`src/gata.js`, `index.html`, `src/style.css`)
- **Un clic o un toque sobre la gata** la hace estirarse (la misma animación de siempre, 3,8 s) y volver a acostarse. Solo recibe el toque su dibujo (cuerpo, patas, cola, orejas y cojín), no el cuadro transparente que lo rodea: el resto del lienzo, incluso la esquina vacía junto a ella, sigue pintando igual. Un toque sobre la gata no pinta, no abre la mesa y no crea un paso de deshacer. Un trazo que empieza en el lienzo y pasa por encima de ella sigue pintando. Mientras pintas (clase `quieta`) o mientras ella pasea, el dedo la atraviesa.
- **Paseo por el borde de abajo.** Muy de vez en cuando se levanta (la dormida se desvanece y el cojín queda vacío), camina hacia un lado de la pantalla (elige el lado donde hay más sitio), se queda parada un momento, da la vuelta y vuelve a su cojín, donde se echa. Dura unos 15 a 25 segundos según el ancho de la pantalla. Dibujo propio: gata de lado con patas que se mueven por pares, cola que se mece, cabeza con ojos abiertos (amarillos, para que se vean también en la gata negra y en la esmoquin) y una sombrita en el suelo. Es un elemento aparte (`#paseo`) pegado al borde de abajo; solo existe (`display: none` el resto del tiempo) mientras pasea y se mueve solo con `transform`.
- **Cuándo pasea:** el primero entre 50 y 110 segundos después de abrir la app, y después uno cada 150 a 330 segundos. Solo si no estás pintando ni pintaste en los últimos 6 segundos, la mesa está cerrada del todo, la bienvenida cerrada, la pestaña a la vista y no hay `prefers-reduced-motion`. Si no es buen momento, vuelve a mirar cada 7 segundos sin molestar.
- **Si empiezas a pintar en pleno paseo**, se queda quieta (animaciones en pausa) y se aclara al 30 %, como la dormida; al soltar sigue por donde iba. Si abres la mesa o cambias el tamaño de la ventana, el paseo se cancela y la gata vuelve a dormir en su cojín. El paseo no recibe toques.
- **Todos los pelajes:** la dormida y la que pasea comparten las mismas variables CSS (`.gata-pelo`), así que calicó, esmoquin, naranja, gris y negra se ven igual en las dos y el cambio de pelaje vale para ambas. Revisado con los cinco sobre el lienzo y sobre el borde oscuro.

*Deshacer a un toque en el celular* (`#atajos`)
- Dos botoncitos redondos de 46 px arriba a la izquierda (deshacer y rehacer), **solo en pantallas táctiles** (`pointer: coarse`); en PC no aparecen. Cada uno aparece solo cuando sirve: el de deshacer si hay algo que deshacer y el de rehacer después de deshacer. Mientras pintas se aclaran al 25 % y el dedo los atraviesa; con la mesa abierta se esconden (ya están los de la mesa). Siguen mostrando el aviso "Deshecho" / "Rehecho".

*Rueda de la mesa menos sensible* (`src/mesa.js`)
- Antes un roce de 30 px ya abría la mesa. Ahora hay que recorrer un cuarto de la mesa (90 px de rueda; un "clic" de rueda son ~100 px) para abrir o cerrar; menos que eso, vuelve a donde estaba. Se recorre más despacio (360 px para la mesa entera, antes 240), un hormigueo de menos de 4 px no cuenta y lo que sigue girando solo después del gesto (inercia del panel táctil) se ignora 350 ms si va en el mismo sentido. Los números están al principio de `src/mesa.js` (`DISTANCIA_RUEDA`, `UMBRAL_RUEDA`, `RUIDO_RUEDA`, `ENFRIAR_RUEDA`).
- Medido en Chrome con la rueda real: roce de 30 px, dos roces de 40 px y 20 hormigueos de 2 px ya no abren (antes abrían); un clic de rueda de 100 o 120 px, y un deslizamiento de panel táctil, abren y cierran igual.

*El historial de deshacer sobrevive al recargar* (`src/pintura.js`, `src/guardado.js`)
- Se guardan los **últimos 10 pasos**. Para no hacer pesada la app, **no se copia el cuadro entero por paso**: cada paso recuerda qué rectángulo cambió su trazo (se suma al marcar la zona de luz, sin costo extra) y solo se guarda ese rectángulo con lo que había antes, comprimido con gzip. Un paso ya guardado no se vuelve a leer ni a comprimir (caché por id). Lienzo nuevo es la excepción: cambia todo, así que su paso guarda el cuadro entero (unos 0,5 a 0,8 MB).
- Se guarda junto con el cuadro, en el mismo registro de IndexedDB, así que siempre cuadran. Al recuperar, se parte del cuadro guardado y se va "pegando" hacia atrás el rectángulo de cada paso.
- Si cambió el tamaño de la ventana, los pasos de antes del cambio no se guardan (sus coordenadas ya no valen); los de después, sí. Si al volver la pantalla tiene otro tamaño, el cuadro vuelve pero sin historial. Rehacer no se guarda: tras recargar solo se puede deshacer.
- Medido (Chrome, GPU por software, 10 trazos del pincel grande de lado a lado, el peor caso): el guardado normal tarda ~80 ms (PC) y ~110 ms (celular emulado) y ahora suma ~25 ms por trazo nuevo (leer su rectángulo y comprimirlo); con los pasos ya en caché, ~4 ms más. Los 10 pasos pesan ~2,5 MB (unos 250 KB por trazo ancho; un trazo corto, menos de 1 KB a 100 KB). Recuperarlos al abrir: 10 a 30 ms.

**Probado** (Chrome headless con Playwright, PC 1280 x 800 con mouse y Pixel 7 emulado con toque)
- Tocar a la gata: se estira, no pinta, no abre la mesa, no deja paso de deshacer; también con la mesa abierta (sin cerrarla). La esquina vacía de su cuadro deja pasar el toque al lienzo.
- Paseo completo (a 6 veces la velocidad): pasa por todas las fases, se aleja y vuelve a su cojín, la dormida reaparece y el paseo se oculta. Pintando se detiene y queda al 30 %; al soltar sigue. Abrir la mesa lo cancela. Con reloj simulado: no sale con la mesa abierta, no sale pintando, espera 6 s después de soltar, sale sola cuando está tranquilo y el siguiente llega a más de 150 s.
- Historial: 10 trazos con las 7 herramientas (más lienzo nuevo), recargar y deshacer 10 veces: cada paso devuelve el cuadro **idéntico** (color byte a byte) en PC y en celular; rehacer también. Recargar dos veces seguidas con trazos nuevos en el medio, deshacer y rehacer antes de guardar, recargar tras redimensionar y recargar con otro tamaño de pantalla: todo correcto.
- Deshacer a un toque en el celular: aparece al pintar, un toque deshace, aparece rehacer, se aparta al pintar y con la mesa abierta, mide 46 px, en PC no se ve.
- Fluidez al pintar con la CPU frenada 4x (como un celular de gama media), 120 puntos de trazo con redondo, grande y espátula: mediana de 16,7 ms por cuadro y p95 de 33 ms, igual que antes de los cambios (medido lado a lado con la versión anterior, varias veces, en PC y en celular emulado; algún trazo suelto llega a 50 ms en las dos versiones).
- Consola sin errores ni avisos (salvo el aviso de rendimiento de Chrome por leer píxeles, que ya existía).

**Pendiente / a tener en cuenta**
- No probado en un Android real (etapa 7): cómo se siente el toque a la gata con el dedo de verdad, el paseo en un celular de gama media y la posición del botoncito de deshacer según el borde de la pantalla.
- Las pruebas de tiempos del guardado se hicieron con la GPU por software; en un celular real las lecturas de la GPU pueden tardar distinto.
- La altura del cuadro puede cambiar unas milésimas al recargar (el guardado redondea decimales de 16 bits, como antes); el color vuelve idéntico. No se nota a simple vista.
- Para probar el paseo sin esperar, en desarrollo (`npm run dev`) se puede escribir `__gata.pasear()` en la consola del navegador (o `__gata.pasear({ escala: 4 })` para verlo cuatro veces más rápido).
- Los números del paseo (cuándo sale, velocidad, distancia) están en `PASEO` al principio de `src/gata.js`.
- Cuando la gata pasea cubre una franja de ~85 px del lienzo abajo por unos 20 segundos, pero no recibe toques y se pone casi transparente si pintas. Con "reducir movimiento" activado en el sistema no pasea.

## Registro de capas, espátula, gotero y secador (6f)

**Hecho**

*Arreglo del secador* (`src/secador.js`)
- **Qué pasaba:** el cuadro guarda el color ya multiplicado por el alfa, en 8 bits. En la orilla de la pintura, donde casi no hay pintura (alfa de 2 a 10 sobre 255), dividir por el alfa daba un color desfigurado: un rojo pasaba a un rojo más oscuro y más puro. El secador mezclaba esos colores con los buenos, y como en cada pasada leía lo que había dejado la anterior, el error crecía hasta una mancha oscura. Medido en el shader solo, con un parche rojo de borde suave y 40 pasadas: la luminancia de la orilla bajaba de 84 (el rojo) a 48.
- **Arreglo:** el secador solo cree en el color de un píxel cuando tiene pintura de verdad (alfa desde ~0,08, con subida suave hasta 0,30). Donde casi no hay pintura, el color sale del promedio de los vecinos que sí la tienen, y donde no hay ninguno cerca no toca nada. El alfa y la altura se siguen suavizando, así que el degradado hacia la tela sigue igual (lo vacío es tela, no negro). Además la altura nunca queda más alta que la pintura que hay, para que no se corra un relieve fantasma a la tela vacía.
- **Medido tras el arreglo:** misma prueba, la luminancia más baja de la orilla es 82 (el rojo es 84) y ningún píxel visible se oscurece; en la app, tras 30 pasadas sobre el borde del parche, ningún píxel con pintura visible pasa de r=150. Azul + amarillo sigue dando verde.
- **Prueba guardada:** `pruebas/secador-borde.mjs`.

*Espátula* (`src/pintura.js`, `src/sonido.js`)
- Ahora es una estampa más del pincel (la misma cola de estampas que los demás): una hoja rectangular de 76 px x 15 px que va **cruzada al avance** y gira con la dirección del trazo. Deja una capa **gruesa y plana** (sin surcos de cerdas; solo unas marcas finas del filo a lo largo del trazo) y, en los dos extremos de la hoja, un **reborde alto** (la pintura que empuja el cuchillo). Los bordes de la hoja son casi cortes (de 2 a 3 px). Lleva el color cargado y se va quedando sin pintura despacio (se afina un poco); un toque suelto deja una marca rectangular.
- Medido (altura de 0 a 1): centro de la franja 0,85 (el pincel redondo 0,97 con variación de 0,026 contra 0,007 de la espátula), rebordes de 1,0.
- **Sonido propio y suave:** grave y ancho, sin granos, como untar mantequilla en la tela (`espatula` en `SONIDO_PINCEL`, `src/sonido.js`: 330 a 820 Hz, banda ancha, casi sin temblor; antes era agudo y granulado). No depende de la carga. Un toque suelto suena como los demás pinceles.
- **Decisión:** se reemplazó lo que hacía antes (arrastrar y alisar la pintura de abajo) en vez de tener dos espátulas, para no sumar otro botón a la bandeja. Para mezclar colores ya están el secador y la zona de mezcla de la paleta. Si hace falta, la espátula de arrastre puede volver como una herramienta aparte. El shader de arrastre ya no está en el código.
- **Probado:** `pruebas/espatula-gotero.mjs`.

*Gotero* (`src/pintura.js`, `src/main.js`, `src/paleta.js`)
- Nueva herramienta en la bandeja (se llama **Gotero** abajo del dibujo, por el ancho de los botones; el lector de pantalla dice "Cuentagotas"). Tocar o arrastrar sobre el lienzo carga el pincel con el color que se ve ahí: el promedio de un cuadradito de 5 x 5 px, sin luz ni sombra, para que el grano de las cerdas no cambie el color, mirando todas las capas que se ven (no las ocultas). Al soltar, **vuelve solo a la herramienta de antes**, lista para pintar con ese color. Si ahí casi no hay pintura (es tela), avisa y se queda elegido.
- No pinta, no crea pasos de deshacer, no suena y no se recuerda al recargar (se abriría con una herramienta que no pinta).
- Sobre la paleta de madera también sirve: toca una bolita o una mezcla.

*Capas* (`src/pintura.js`, `src/guardado.js`, `src/main.js`, `#capas` en `index.html`)
- **Hasta 5 capas.** Cada una es un par de texturas (color y altura) del tamaño de la pantalla. Se pinta siempre en la **capa elegida**; las demás no se tocan. Los pinceles, la espátula, el borrador y el secador trabajan **solo en la capa elegida** (el secador no mezcla con las de abajo).
- **En la mesa**, junto a los pinceles: la lista va de arriba hacia abajo (la de arriba tapa a las demás). Cada fila tiene el **ojito** (ver u ocultar), el **nombre** (se toca para elegir en cuál pintar) y **subir** / **bajar**. Abajo, **Capa nueva** (se pone encima de la elegida y queda elegida) y **Borrar capa**. En el celular los botones miden 44 px. Con una capa oculta elegida, pintar no hace nada y avisa.
- **Relieve:** las capas se juntan de abajo hacia arriba con la misma mezcla "encima" que usa el pincel, tanto para el color como para la altura (que se guarda multiplicada por el alfa). El shader de luz lee el resultado, así que el brillo y la sombra cruzan las capas (una capa gruesa proyecta sombra sobre la de abajo).
- **Fluidez:** se pinta en la capa elegida igual que antes. Para ver las capas juntas se "componen" solo en la zona recién pintada y solo si se ven 2 o más; con una sola capa visible la luz la lee directo, sin ningún paso extra (el caso de siempre cuesta lo mismo que antes). Con 5 capas es una sola pasada (liviana) que lee hasta 5 capas sobre la zona pintada.
- **Deshacer y rehacer:** cada trazo guarda una copia de **su capa** (no del cuadro entero). Agregar capa, borrar capa y Lienzo nuevo también se deshacen y se rehacen (no copian pixeles: guardan las capas, que se quedan en la GPU hasta que el paso sale del historial). Ocultar, ordenar y elegir la capa **no** entran en el historial (son cambios de vista y se deshacen con el mismo botón de la mesa). Cada capa extra cuesta lo que un paso de historial: con más capas, menos pasos (nunca menos de 6).
- **Lienzo nuevo** deja una sola capa vacía (las de antes se recuperan al deshacer).
- **Guardar PNG:** sale lo que se ve (solo las capas visibles, con relieve y luz).
- **Guardado automático** (`src/guardado.js`, versión 2 del registro; el formato de antes se sigue leyendo y pasa a ser la capa 1): se guardan todas las capas (orden, nombre, visibilidad y cuál estaba elegida). Una capa que no cambió desde el último guardado **no se vuelve a leer ni a comprimir** (caché por capa y versión): guardar con 5 capas cuesta casi lo mismo que con una, porque casi siempre se pinta en una. Los pasos de deshacer que sobreviven a recargar siguen siendo los últimos 10, cada uno con su capa; "agregar capa" también sobrevive (no lleva pixeles). Borrar capa y Lienzo nuevo cortan lo que se guarda del historial: tras recargar se puede deshacer hasta ese momento, pero no más atrás.
- **Decisiones simples** (para que no pase de grande): sin opacidad ni modos de mezcla por capa, sin unir capas, sin cambiar el nombre; miniaturas no (leer pixeles de la GPU en cada cambio sería caro); capas nuevas siempre vacías (no se duplican).

**Probado** (Chrome headless con Playwright: PC 1280 x 800 con mouse y Pixel 7 emulado 412 x 915 con toque)
- Los scripts quedan en `pruebas/` (ver el README): `secador-borde.mjs`, `capas.mjs` (también con `--movil`) y `espatula-gotero.mjs`.
- Capas: agregar, ocultar, subir y bajar, elegir, tope de 5 (el botón se desactiva), borrar y deshacer el borrado, pintar en capa oculta (avisa), recargar (capas, orden, visibilidad, capa elegida y pixeles **idénticos**), el historial sobrevive y llega hasta el principio, guardar PNG, sin scroll de lado y botones de 44 px en el celular.
- Secador, borrador y espátula afectan solo a la capa elegida (huella de color y altura de las demás sin cambios); deshacer y rehacer devuelven cada capa **idéntica** (también Lienzo nuevo).
- **Fluidez al pintar** (Chrome con la CPU frenada 4x, como un celular de gama media, GPU por software; 120 puntos de trazo, 6 vueltas, y la herramienta pasando sobre pintura de verdad; se mira qué porcentaje de cuadros tarda más de 20 ms): en todas las pruebas la **mediana es 16,7 ms** (un cuadro por vuelta de pantalla), antes y después.
  - PC, pincel grande: antes 1,0 %, ahora con 1 capa 0,9 % y con 5 capas 1,3 %. Pincel redondo en PC y celular emulado: sin cambio apreciable.
  - Celular emulado, pincel grande: antes 3 a 5 %, ahora con 1 capa 4,6 % y con 5 capas 7,1 % (antes de juntar las capas en una sola pasada eran 10 %). Con 5 capas se nota un poco más, solo en el emulador con GPU por software; en una GPU de verdad sumar 5 capas sobre la zona pintada es muy poco.
  - Secador (con pintura debajo): igual con 1 capa, con 5 y antes (es la herramienta más pesada de siempre; ver más abajo).
  - Espátula: la de antes 0,8 %, la nueva 5,6 % con 1 capa y 6,3 % con 5. No es la espátula en sí: la vieja no gastaba carga, así que no actualizaba la interfaz de la mesa a cada trazo; la nueva gasta la carga como el redondo y el grande (que dan 2 a 5 % en la misma prueba).
  - Guardado automático tras un trazo: 78 a 89 ms con 1 capa y 82 a 96 ms con 5 (las capas que no cambiaron no se vuelven a leer).
- Sin fugas de memoria de GPU: tras 12 vueltas de agregar, pintar, borrar, deshacer y Lienzo nuevo, y llenar el historial dos veces, el número de texturas vivas es el mismo (68 y 68).
- Consola sin errores ni avisos (salvo el aviso de rendimiento de Chrome por leer píxeles, que ya existía).

**Pendiente / a tener en cuenta**
- No probado en un Android real (etapa 7): cuántas capas aguanta un celular de gama media (la memoria de GPU de cada capa es 6 bytes por píxel: unos 9 MB en una pantalla de 824 x 1830) y cómo se siente la lista de capas con el dedo.
- **El sonido de la espátula no lo he oído con oídos** (no hay salida de audio en esta sesión). Los números para ajustarlo están en `espatula` dentro de `SONIDO_PINCEL` al principio de `src/sonido.js`.
- Cada capa extra gasta un paso de historial (ver arriba) y la mesa crece con cada capa: con 5 capas en un celular vertical la mesa se recorre hacia abajo (la franja de lienzo de arriba sigue siendo del 18 %). Con 8 herramientas los botones de la bandeja miden 41 a 44 px de ancho en celular vertical y 38 px acostado (antes 40 a 50 px).
- **El secador sigue siendo pesado** donde hay pintura debajo (cada punto de la zona mezcla 12 muestras por 13 bandas de color). No cambió con las capas ni con el arreglo. Si se nota en un Android real, bajar `TOMAS` en `src/secador.js`.
- Al recargar, el historial se corta en el último "Borrar capa" o "Lienzo nuevo".
- Todas las herramientas trabajan solo en la capa elegida: para mezclar con el secador una capa con otra hay que pintar las dos en la misma capa.

## Registro de spray y esponja (6g)

**Hecho**

*Spray* (`src/spray.js`, `src/pintura.js`, `src/sonido.js`)
- **Cómo sale la pintura:** mientras se mantiene apretado, cada ~25 ms (unas 40 veces por segundo) se suelta la dosis que toca por el tiempo que pasó, repartida a lo largo del camino que hizo la boquilla desde la vez anterior (`pulverizar` en `pintura.js`). Quieto, el mismo punto se repite y se acumula; moviéndose, la misma dosis se reparte y deja una nube más tenue. Como depende del tiempo y no de los cuadros, se ve igual a 30 o a 60 cuadros por segundo. Cada puff es una campana que llega a cero en el contorno (sin borde). Tamaño 110 px (con lápiz, la presión lo achica hasta el 35 %). `flujo` (0,055) manda cuánta pintura sale en el centro por cuadro de 1/60 s: el centro llega a casi todo en ~1 segundo (en `PINCELES.spray`).
- **Mezcla espectral sobre el lienzo:** es una pasada propia de GPU (no usa estampas como los pinceles): lee la capa elegida, mezcla lo que cae con lo que ya había con la misma mezcla espectral del secador (`src/espectro.js`) y escribe el resultado. Amarillo sobre azul da verde (medido: borde de la nube `(50, 140, 63)`) y no un gris apagado. Lo que es igual para todos los píxeles (el espectro del color del spray) se calcula una vez en JavaScript (`curvaKS`, `linealDeKS` en `espectro.js`) y no en cada píxel.
- **Los 8 bits:** un puff aporta menos de un nivel de color en la orilla de la nube. Si el resultado se redondeara siempre al más cercano, la orilla no subiría nunca (quedaba un anillo con borde marcado y teñido: con amarillo salía rosado). Por eso el redondeo es al azar, con una semilla nueva en cada pasada: en promedio suma lo justo y el granito no se ve.
- **Casi sin relieve:** sobre tela vacía la altura sube como mucho a 0,07 (la pintura espesa llega a 1; medido 0,070) y sobre pintura gruesa no toca la altura que ya había: el spray conserva el relieve de lo que cubre (se ven las huellas del pincel debajo del halo).
- **No gasta la pintura del pincel** (`sinGasto`): es pintura pulverizada y la nube no se "seca".
- **Sonido propio** (`SONIDO_SPRAY`, `crearSpray` en `src/sonido.js`): un siseo alto y suave (ruido filtrado en 3600 Hz, ancho) que suena todo el rato que está apretado, aunque la mano esté quieta; sube un poco al moverlo y se apaga al soltar. Un toque rápido no suma el golpecito de los pinceles (el siseo ya suena).
- **Un toque rapidísimo** deja al menos 60 ms de soplo: siempre se ve una marca.

*Esponja* (`src/pintura.js`, `src/sonido.js`)
- Es una estampa más del pincel (mismo motor, nueva rama en el shader): un parche de **contorno irregular** (el radio cambia con el ángulo según un ruido) lleno de **poros** (ruido de tres tamaños con umbral). Cada toque trae su propia semilla, giro (cualquiera), tamaño (±12 %) y escala de poros (±15 %): no se repite (medido: 30 % de los puntos cambian entre dos toques). Con menos pintura en la esponja, el umbral sube y hay más agujeros. Se toca (un parche) o se arrastra (un toque cada 0,7 de su tamaño, así hay huecos entre toques: pasto y follaje).
- **Relieve:** donde hay pintura, grueso (altura media 0,5 de 1) con lomos entre los poros (máxima 0,75); en los poros se asoma la tela.
- **Sonido propio** (`esponja` en `SONIDO_PINCEL`): grave y sordo (240 a 700 Hz) con granitos rápidos; el toque suelto es más apagado.

*Mesa y paleta*
- Dos botones nuevos en la bandeja, con dibujo propio: la esponja (cuerpo amarillo con poros, la punta se tiñe con el color cargado, mango de madera) y el spray (una lata con etiqueta del color cargado y gotitas de ese color arriba). Se recuerdan al recargar como las demás.
- En la zona de mezcla de la paleta, la esponja y el spray actúan como un pincel (`RADIO_MEZCLA` en `src/paleta.js`): dejan y mezclan pintura con spectral.js al moverlos. El spray **no** sigue saliendo mientras se mantiene quieto sobre la paleta (eso solo pasa en el lienzo).

**Probado** (Chrome headless con Playwright, GPU por software: PC 1280 x 800 con mouse y Pixel 7 emulado 412 x 915; en el celular el spray se mantiene con un dedo de verdad por el protocolo de Chrome)
- `pruebas/spray-esponja.mjs` (también con `--movil`), todo en verde en PC y en celular emulado: botones de la bandeja (10 herramientas, 48 px de ancho en PC y 38 px en celular, sin scroll de lado) y herramienta recordada al recargar; spray: un toque corto deja nube (alfa del centro 0,55 a 0,62), mantenerlo la lleva a 1,00 en 2 segundos, el alfa baja suave hasta 0,00 sin borde, altura máxima 0,070, no gasta la pintura del pincel, un toque rapidísimo deja marca, amarillo sobre azul da verde y con unos segundos más el centro queda amarillo; esponja: parche poroso (cubre 31 a 34 % de su huella, 30 % de huecos adentro), con relieve, distinto en cada toque, casi no gasta pintura, arrastrada cubre el largo del trazo; las dos pintan solo en la capa elegida, deshacer y rehacer dejan todo **idéntico**, en una capa oculta avisan y no pintan, tras recargar el color de cada capa vuelve idéntico, el historial sobrevive (4 pasos), Guardar PNG funciona.
- Las pruebas de antes siguen en verde: `capas.mjs` (PC y celular), `espatula-gotero.mjs`, `secador-borde.mjs`.
- Consola sin errores ni avisos, en las dos pruebas.
- **Fluidez** (`pruebas/fluidez.mjs`: CPU frenada 4x, GPU por software, 6 trazos de 40 puntos por herramienta; se mira la mediana y el % de cuadros que tardan más de 20 ms). **Los números de este emulador suben y bajan mucho de una vez a otra** (el mismo pincel dio entre 8 y 17 % por la mañana y entre 21 y 36 % más tarde, sin tocar nada), así que se compara siempre alternando el código de antes y el nuevo en la misma ventana de tiempo:
  - **Los pinceles de siempre no empeoran.** Código original contra el nuevo, alternados dos veces: PC, fino 28 y 31 % contra 29 y 27 %; redondo 18 y 23 % contra 25 y 22 %; grande 27 y 32 % contra 31 y 30 %; espátula 28 y 28 % contra 32 y 27 %. Celular emulado: redondo 51 y 65 % contra 66 y 47 %; grande 52 y 52 % contra 57 y 43 %. Las diferencias son menores que la que hay entre dos repeticiones del mismo código. La mediana es siempre 16,7 ms (un cuadro por vuelta de pantalla) en PC.
  - **Esponja:** igual que un pincel (PC 26 %, mismas condiciones en que el pincel redondo daba 21 a 24 %).
  - **Spray:** en PC 14 y 15 %, entre los pinceles (18 a 36 % en esa tanda); en celular emulado 53 % contra 50 a 59 % de los pinceles en esa tanda. El secador, la herramienta más pesada, sigue en 55 a 57 % con mediana de 50 ms. **Esto costó trabajo:** la primera versión (una pasada en cada cuadro de pantalla, con tres conversiones a espectro por píxel) daba 60 a 80 % de cuadros lentos y mediana de 33 a 50 ms. Lo que lo arregló: (1) calcular una vez en JavaScript el espectro del color del spray, (2) soltar la nube cada ~25 ms y **redibujar la pantalla solo cuando hubo pasada** (antes se pedía un redibujo completo por cada cuadro de pantalla, que en este emulador cuesta por sí solo 27 a 34 % de cuadros lentos). Con eso, spray apretado y quieto o moviéndose despacio sobre pintura: 4 a 7 % de cuadros lentos, mediana de 16,7 ms.

**Pendiente / a tener en cuenta**
- No probado en un Android real (etapa 7): cómo se siente el spray con el dedo (la nube se renueva unas 40 veces por segundo) y cuánto cuesta la mezcla espectral en una GPU de celular de gama media. Si pesa, bajar `INTERVALO_SPRAY` a un valor más alto en `pintura.js` (menos pasadas por segundo) o el `tamano` del spray.
- **Los sonidos nuevos no los he oído con oídos** (no hay salida de audio en esta sesión): `SONIDO_SPRAY` y `esponja` en `SONIDO_PINCEL`, al principio de `src/sonido.js`, tienen los números para ajustarlos.
- **El spray no tiene control de tamaño** (110 px fijos; la presión del lápiz lo achica). Para un halo más grande, se pasa en círculos. Si hace falta, un control de tamaño sería una etapa aparte.
- **El blanco aclara despacio sobre colores oscuros:** es cómo funciona la mezcla espectral (el azul oscuro absorbe mucho y pesa más que el blanco al mezclarse). Un halo blanco sobre azul oscuro tarda ~1 a 2 segundos en verse claro; el azul de abajo se va tapando poco a poco (después de ~3 segundos el centro es del color del spray).
- **La esponja no mezcla con espectro sobre el lienzo:** pone color encima, como los pinceles (la mezcla espectral de la esponja ocurre en la paleta). Sus bordes y poros son de corte limpio, por diseño.
- El spray mezcla solo con lo que hay en la capa elegida (como todas las herramientas): no mezcla con la pintura de otras capas.
- Con 10 herramientas, los botones de la bandeja miden 38 px de ancho en celular (vertical y acostado; antes 41 a 44 px con 8) y el rótulo bajó a 0,56 rem para que "Borrador" y "Secador" no se pisen. Siguen siendo tan altos como la bandeja (más de 90 px), así que el área de toque es amplia.
- `pruebas/fluidez.mjs` queda guardado para repetir la medición.

## Registro de cinta, pincel seco, alisador, tamaño y puntero (6h)

**Hecho**

*Cinta de pintor* (`src/pintura.js`, `src/cintas.js`, `src/main.js`, `src/guardado.js`)
- **Cómo se guarda:** cada cinta es una recta `{ x, y, nx, ny }` en píxeles CSS del lienzo (un punto y hacia dónde queda lo tapado). Hasta 6 (`MAX_CINTAS`). Se tiende arrastrando: tapa el lado **derecho** de ir del punto de partida al de llegada (de izquierda a derecha tapa lo de abajo). La recta cruza todo el lienzo: así lo libre es la intersección de los lados libres y 4 cintas arman una ventana.
- **Cómo corta la pintura:** una textura de un solo canal (`R8`, "máscara": 1 = tapado) se dibuja en una pasada de pantalla completa cada vez que cambian las cintas o el tamaño de la ventana (`FS_MASCARA`, borde de 1 píxel para que las diagonales no tengan escalones). Todas las herramientas la leen en la unidad de textura 10: el shader de los pinceles (un `main` nuevo que multiplica color y altura por lo libre, así también frena al borrador), el secador (no se mueve ni se mezcla nada tapado, y los píxeles tapados no aportan su color al promedio), el spray y el alisador. Sin cintas, `uHayCinta` vale 0 y no se lee la textura.
- **Historial y autoguardado:** poner, quitar y cambiar el lado son pasos del historial (tipo `'capas'` con `cinta: true`; no llevan pixeles, solo cómo estaban y cómo quedaron las cintas) y sobreviven a recargar como el paso de "capa agregada" (`{ tipo: 'cinta', antes, despues }` en `guardado.js`). Las cintas se guardan junto con el cuadro (`cintas`, sin cambiar `VERSION`: un cuadro sin ese campo no tiene cintas). "Lienzo nuevo" las quita y deshacerlo las devuelve.
- **Dibujo y gestos** (`src/cintas.js`): un SVG encima del lienzo (no recibe toques ni sale en el PNG) con rayitas del lado tapado, la tira de cinta pegada a ese lado y una línea punteada en el borde libre; mientras arrastras se ve la cinta que se va a poner. Una línea a menos de 3 grados de horizontal o vertical se endereza. Un toque (sin arrastrar) sobre la tira quita esa cinta (14 px de holgura con el dedo, 6 con mouse). Botones: **Cambiar lado** y **Quitar cinta** (la última), y **Quitar todas** (solo con 2 o más). La primera vez que se elige la herramienta sale una pista.
- **Sonido:** mientras se tiende, la voz de siempre con un perfil `cinta` (crujido de papel que se despega); al soltarla, un roce corto y un golpecito sordo; al quitarla, un despegue (`sonidoCinta` en `src/sonido.js`).

*Pincel seco* (`FS_PINCEL` en `src/pintura.js`)
- Una rama más del shader del pincel. Solo se pega en las **cimas de los hilos** de la tela: `pesoTela` es una copia de la trama de `FS_LUZ` (si cambias una, cambia la otra), así lo que se ve entre los pelos es la tela que de verdad se ve. Encima, rayas largas (ruido estirado a lo largo del trazo), una cantidad de pintura propia por cerda y manchas suaves; con menos carga rasca más.
- **Fue necesario bajarle el relieve:** la primera versión tenía relieve de 0,2 a 0,5 y la pintura echaba sombra sobre la tela de los huecos (se veían grises: 155 en vez de 239). Ahora la altura es de 0,08 a 0,22, tan baja que no echa sombra, y los huecos muestran el lino limpio (color típico medido: 222, 216, 205).
- Tamaño 46 px, 14 cerdas, paso de 7 % del tamaño. Un toque suelto deja una marca.

*Alisador* (`src/alisador.js`, `alisar()` en `src/pintura.js`)
- Una pasada de GPU como la del secador (una por estampa, la hoja cruzada al avance) pero **solo escribe en la textura de altura** (`drawBuffers([NONE, COLOR_ATTACHMENT1])`): el color no se lee ni se escribe, así que no puede moverse ni quitarse.
- Cada píxel con pintura se acerca al **grosor** promedio de lo que tiene alrededor (altura dividida por el alfa, para que el borde del trazo no se hinche ni se coma la tela), mirando 14 puntos en 4 px. La fuerza (0,5 en el centro de la hoja) se multiplica por `smoothstep(0, 2 * piso, |diferencia|)`: lo que sobresale mucho se baja y lo que ya está parejo casi no se toca, por eso hay un **piso** de textura (0,03) y nunca queda lisa como plástico.
- Tamaño 84 px, hoja de 17 % de grueso. Su sonido es un deslizar de metal parejo, más claro que la espátula.

*Tamaño y puntero* (`src/pintura.js`, `src/puntero.js`, `src/main.js`, `index.html`)
- `tamanoMin` / `tamanoMax` en `PINCELES` marcan las herramientas con deslizador: plano (20 a 120 px), seco (14 a 120), espátula (30 a 180), alisador (30 a 180), esponja (24 a 150), spray (40 a 260), borrador (10 a 150) y secador (40 a 260). **El fino, el redondo y el grande no tienen** (son el mismo pincel en tres medidas), tampoco el gotero ni la cinta. Cada herramienta guarda su tamaño en `localStorage` (`tamanos`). `fijarTamano` también rehace el número de cerdas.
- La franja de opciones (debajo de la bandeja) tiene siempre el mismo alto, así la mesa no salta al cambiar de herramienta: en las que no tienen deslizador sale una nota. Mover el deslizador enseña un momento el puntero en el lienzo que queda sobre la mesa.
- El **puntero** (un `<div>` que sigue al mouse, al lápiz o al dedo) dibuja la forma con dos trazos (claro y oscuro, se ve sobre cualquier color) con la medida de la huella visible: `huella` en cada herramienta, o `(1 + nitidez) / 2` del tamaño (el borde se suaviza desde `nitidez` hasta 1). La espátula y el alisador giran con la mano con la misma suavidad que el motor (`giro`).

*Mesa y paleta*
- La bandeja pasa a 13 herramientas. Con 1230 px de ancho o menos (y en celulares) va en **dos estantes**, uno sobre otro; en tablets verticales (hasta 900 px) y celulares, la mesa va en una sola columna. Los botones de las herramientas miden 44 px de ancho o más (y más de 80 de alto).
- En la zona de mezcla de la paleta, el seco actúa como un pincel (radio de 16); el alisador y la cinta no hacen nada sobre la mezcla (no mueven color ni pintan).

**Probado** (Chrome headless con Playwright, GPU por software: PC 1280 x 800 con mouse y Pixel 7 emulado 412 x 915 con un dedo de verdad por el protocolo de Chrome)
- `pruebas/cinta.mjs` (47 comprobaciones en PC y en celular): la pintura se corta justo en la cinta (borde medido en el mismo píxel que la cinta, horizontal y en diagonal con 4 px de margen a cada lado), nada entra en lo tapado, quitarla deja pintar, deshacer y rehacer, capas, el borrador / secador / alisador / spray no tocan lo tapado (y sí lo libre), lienzo nuevo, **recargar** (la cinta sigue tapando y su paso se puede deshacer y rehacer), gestos de verdad (arrastrar, enderezar, tocar para quitar, tope de 6, "Quitar todas", ventana de cuatro cintas).
- `pruebas/herramientas-nuevas.mjs` (75 en PC, 64 en celular): seco (cobertura de 50 %, 49 % sin pintura, relieve 0,16 contra 0,97 del redondo, huecos con el lino a 222, 216, 205, rayas, capas, deshacer, rehacer, recargar); alisador (colores **idénticos byte por byte**, grosor general igual, una pasada deja 53 % de la rugosidad y muchas pasadas 33 %: nunca lisa; solo toca donde pasa, no inventa pintura sobre la tela, capas, deshacer y rehacer idénticos); deslizador (aparece en las 8 herramientas que toca y no en las 4 que no, cambia el tamaño, con mouse, dedo y teclado, se recuerda al recargar); tamaño real (el puntero mide lo mismo que lo pintado: 91 contra 96 px, 36 contra 39, 116 contra 118, 48 contra 50, 70 contra 68) y forma de cada puntero; sonidos (los tres suenan al pintar y se callan al soltar, el seco más agudo y entrecortado que el alisador, ninguno fuerte, la cinta suena al tenderla y al quitarla y no suena en silencio).
- `pruebas/mesa-pantallas.mjs`: 13 herramientas visibles, sin scroll de lado, de 36 x 44 px o más y sin pisarse en 7 tamaños de pantalla (360 x 640, 412 x 915, 915 x 412, 768 x 1024, 1024 x 768, 1280 x 800 y 1920 x 1080).
- Las pruebas de antes siguen en verde: `secador-borde`, `capas` (PC y celular), `espatula-gotero`, `spray-esponja` (PC y celular; solo se actualizó el conteo de la bandeja de 10 a 13), `spray-manchas`. Consola sin errores ni avisos en todas. `npm run build` compila.
- **Fluidez** (`pruebas/fluidez.mjs`, CPU frenada 4x, ver la advertencia de la etapa 6g sobre el ruido del emulador). Código de antes contra el nuevo, alternados 4 a 5 veces: redondo 18 contra 20 a 21 % de cuadros lentos y grande 27 contra 31 a 32 %, diferencias menores que la que hay entre repeticiones del mismo código (la última ronda dio 19,7 y 26,8 % en el nuevo contra 18,3 y 25,6 % del anterior); mediana de 16,7 ms. Herramientas nuevas: alisador 13 % (liviano: trabaja una zona chica y solo escribe la altura), seco 34 % (hace más cuentas por píxel que un pincel liso; está en el rango de la espátula y el grande), secador 54 % con mediana de 33 ms (como antes).

**Pendiente / a tener en cuenta**
- **Los sonidos nuevos no los he oído con oídos** (no hay salida de audio en esta sesión): se comprobó que suenan, que se callan al soltar y su tono relativo. Los números para ajustarlos están en `SONIDO_PINCEL` (`seco`, `alisador`, `cinta`) y en `sonidoCinta` de `src/sonido.js`.
- **No probado en un Android real** (etapa 7): cómo se siente arrastrar la cinta y mover el deslizador con el dedo, y si el seco (el shader del pincel que más cuentas hace) va fluido en una GPU de gama media; si pesa, bajar el número de ruidos de la rama del seco en `FS_PINCEL`.
- **La cinta es una recta que cruza todo el lienzo** (no un segmento ni una forma curva). Para zonas redondas o cóncavas no sirve; con cintas se arman rectángulos y otros polígonos convexos. Una máscara de selección dibujada a mano sería una etapa aparte.
- **La cinta no sale en el PNG** (ni las rayitas ni el puntero): son solo de pantalla; el PNG es el cuadro con relieve y luz.
- Con 13 herramientas, la mesa en el celular vertical es más alta que antes (dos estantes y la franja de tamaño): los botones de abajo (Deshacer, Guardar, volumen) quedan para bajar con el dedo dentro de la mesa. El deshacer rápido de arriba a la izquierda sigue ahí.
- El deslizador de tamaño no cambia el radio de la huella sobre la zona de mezcla de la paleta (que es fija por herramienta).
- El puntero de un lápiz con presión se achica con la presión solo mientras toca (como el trazo); al flotar se ve completo.

## Etapa 6i — Pulir los sonidos

**Pedido de Tomas:** varios sonidos se parecían y sonaban poco reales, el ambiente a veces no se oía y no se oía el ronroneo.

- **Una voz por herramienta** (`src/sonido.js`, tabla `SONIDO_PINCEL`): cada una mezcla cuatro capas (cuerpo, tics de cerdas o papel, grave que arrastra, metal) más golpecitos sueltos: burbujas de la esponja, chirrido de goma del borrador, clic del alisador al girar, empujón grave de la espátula, saltos del pincel seco. Spray = siseo agudo con granitos; secador = motor grave y aire medio (ya no se parecen). El cuentagotas suena (sorbe y avisa). Cada trazo nace con su propio tono, brillo y firmeza, deriva mientras dura, y sigue la velocidad, la presión y la pintura. Suena un poco hacia el lado donde pintas.
- **Ambiente que no se corta:** el vigilante revisa cada 2 s que el audio siga andando y lo reanuda (sin avisar, algunos Android lo dejan en "suspended"); también reanuda al volver a la pestaña, al enfocar la ventana y desde la memoria de "atrás". El ambiente antes sonaba 4 veces más bajo que el roce y casi todo en graves que un celular no reproduce: ahora está a nivel parejo y con una octava más arriba.
- **Ambientes:** música suave, tarde con pájaros (trinos, silbidos, piíos, paloma, brisa), lluvia, chimenea o ninguno. Se elige en la mesa y se guarda.
- **Ronroneo:** más fuerte, con tonos medios (más de la mitad de la energía pasa de 300 Hz). La patita lo enciende de verdad: si el sonido estaba silenciado o la gata en 0, lo corrige y avisa. Al tocar a la gata, ronronea más fuerte unos 4 s y ella respira más hondo (solo si ya estaba encendido).
- **Tres volúmenes:** pintura, ambiente y gata, guardados aparte. Quien tenía un solo volumen lo conserva (pasa a los tres).
- **Probado** con `node pruebas/sonido.mjs` (mide el audio en vivo). Los demás scripts de `pruebas/` siguen pasando.
- **No probado:** oído humano real, parlantes de celular reales y Android Chrome de verdad (solo Chromium emulado como Pixel 7). No se usaron grabaciones reales: en Archive.org no encontré clips de pincel, espátula ni esponja con licencia CC0 confiable (la etiqueta de licencia de muchos archivos es falsa) y no puedo oírlos para elegir bien; quedó todo generado.


## Registro de la galería y el speedpaint (6j)

**Cómo quedó**
- **Base de datos** (`tarde-de-oleo`, versión 2): `cuadro` (el guardado automático, como antes), `proceso` (las fotos del cuadro actual, una por clave más un índice, para escribir solo la foto nueva), y de la galería `galeria` (título, fecha, tamaño y miniatura: lo liviano que lee la pared), `galeria-datos` (las capas comprimidas con gzip, como el guardado automático), `galeria-imagen` (el PNG completo) y `galeria-proceso` (las fotos). Así abrir la galería no lee las capas. Un cuadro salvado no lleva el historial de deshacer.
- **Cuándo se saca una foto** (`crearGrabador`): al cambiar el cuadro (trazo, deshacer, rehacer, capas) se cuenta; con 3 cambios (o si no hay ninguna foto) se saca 250 ms después, y si no tocaba, 1,5 s después del último cambio para que el final siempre quede. Si hay un trazo en marcha se espera (400 ms y reintenta), así que nunca se lee la GPU en medio de un trazo. Una foto igual a la anterior (huella FNV de todos los píxeles) no se guarda: cambiar de capa elegida o ocultar una capa vacía no suma nada. Con más de 90 fotos se tiran las alternas y se duplica el intervalo.
- **Costo:** leer la GPU es un `blitFramebuffer` a 600 px de lado y un `readPixels` de ~0,9 MB (unos 3 ms con la GPU por software de la prueba); el JPEG lo codifica el navegador aparte. Cada foto pesa unos 20 a 60 KB.
- **Reproductor:** decodifica cada foto justo antes de mostrarla (`createImageBitmap`) y deja lista la siguiente: nunca hay decenas de imágenes grandes en memoria. Dura 110 ms por foto, entre 2 y 14 s.
- **Video:** un canvas con `captureStream(0)` y `requestFrame()` por foto, grabado con `MediaRecorder` en tiempo real (vp9 / vp8 / webm, o mp4 si es lo único). Se corta si la pestaña se esconde (el navegador frena los relojes y saldría roto).
- **Lienzo nuevo** empieza un proceso nuevo; si se deshace, vuelve el cuadro con su proceso (`alLienzoNuevo` en `pintura.js`).
- **Aviso antes de reemplazar:** se recuerda (en `localStorage`) si el lienzo tiene cambios que no están en la galería; solo entonces se pregunta al abrir otro cuadro.

**Probado** (`pruebas/galeria.mjs`, PC 1280 x 800 y Pixel 7 emulado; Chromium con GPU por software): primera foto enseguida; 6 trazos dan 2 fotos; capas, deshacer y no repetir fotos; título obligatorio; pared con placa y aviso de que se pierden los datos; detalle; ver el proceso hasta el final; PNG bajado (cabecera válida); video WebM bajado (cabecera EBML, vp9 600 x 370 en PC y 264 x 600 en celular, que `ffprobe` lee); cambiar título; seguir pintando (con la pregunta si no está salvado, capas y proceso de vuelta); actualizar o guardar copia; `.zip` válido (`unzip -t`); recargar y que el proceso siga; borrar con confirmación (arrepentirse no borra); pared vacía; consola sin errores. Las demás pruebas (`capas`, y `fluidez` sin cambios apreciables) siguen igual. `npm run build` compila.

**Pendiente / a tener en cuenta**
- **No probado en un Android real:** ni el pincel con la galería en una GPU de gama media, ni el video ahí (en Android Chrome `MediaRecorder` con WebM vp8/vp9 debería andar, pero no lo vi). Si el video sale con poca calidad o falla, ver `grabarVideo` en `src/proceso.js` (`videoBitsPerSecond`, los formatos).
- **El WebM de Chrome no trae la duración** en su cabecera (es normal con `MediaRecorder`): se reproduce bien, pero algunos reproductores no dejan adelantar.
- **El video se graba en tiempo real** (10 s de cámara rápida = 10 s de espera) y con la pestaña a la vista.
- Un cuadro salvado en una pantalla de otro tamaño (por ejemplo, al girar el celular) se abre pegado arriba a la izquierda, como ya pasaba con el guardado automático.
- La galería es de este navegador: no se comparte entre aparatos ni con otro navegador del mismo aparato. "Bajar todos" y "Bajar imagen" son la copia de seguridad; no hay un botón para volver a subir imágenes.
- Un cuadro con muchas capas y mucha pintura pesa varios megas (guarda cada capa completa con su relieve); el navegador pide almacenamiento persistente al empezar, pero puede negarlo.


## Registro de teclas, zoom, capas con transparencia, formas de lienzo y telas (6k)

**La decisión grande: el lienzo ya no es la ventana.** Antes las texturas del motor medían lo mismo que la ventana (y al girar el celular el cuadro se recortaba o se pegaba arriba a la izquierda). Ahora el lienzo tiene **su propio tamaño** (`cssAncho` × `cssAlto` en píxeles CSS y `escala` = píxeles de textura por píxel CSS, el `devicePixelRatio` de cuando se creó, hasta 2) y la ventana solo decide **cómo se ve**. Con eso salen casi gratis el zoom, el centrado y abrir un cuadro de otra pantalla.
- `src/vista.js`: guarda el punto del cuadro que está al centro del área visible y el zoom. Todo es un `transform` de CSS sobre `#escenario` (el `<canvas>` y el SVG de las cintas dentro del mismo contenedor): no se vuelve a pintar nada. La vista completa es `min(área / cuadro, 1)` (no se agranda más allá de su tamaño natural). Se recalcula sola al cambiar la ventana, salvo que estés mirando un detalle. Zoom máximo: 6.
- `main.js` pasa de escuchar el `<canvas>` a escuchar `#escena` (todo el espacio): `punto(e)` convierte pantalla → píxeles del cuadro con `vista.aCuadro`. Un toque fuera del cuadro no pinta. El puntero crece con el zoom (`puntero.fijarZoom`; el trazo del puntero no engorda: `vector-effect`).
- `pintura.js`: `ajustarTamano`/`ResizeObserver`/`redimensionar` y el shader `FS_COPIA` desaparecen. `montarTamano(w, h)` crea las texturas de trabajo (luz, copias, composición, máscara) y no toca las capas. `cargarEstado` toma el tamaño y la tela del cuadro guardado.
- **Lienzo nuevo con otra forma y deshacer:** cada capa y cada paso de pixeles guardan su propio tamaño (`w`, `h`) y no se redimensionan nunca. El paso «lienzo nuevo» guarda la medida de antes y la de después (con la tela): deshacer vuelve a poner el tamaño, la tela y las capas de antes; rehacer, las de después. Los pasos viejos que quedan debajo siguen siendo del tamaño de antes, así que son coherentes cuando se llega a ellos.

**Telas** (`GLSL_TELA` en `pintura.js`, una sola trama para la luz y el pincel seco, con `uTela` = 0 lino fino, 1 tela gruesa, 2 tabla de madera): el lino sigue **idéntico** al de antes. La tela gruesa tiene hilos de 6,4 px (el lino, 3,4), más irregulares, un crudo más oscuro, más contraste y relieve propio con la luz de la ventana (la normal sale de cuánto cambia el peso de la trama de un píxel al vecino). La tabla de madera tiene vetas que ondulan, fibras largas y poros, color de pino claro con bandas, y el mismo relieve. Para el relieve de la tela se evalúa la trama 3 veces por píxel (tela gruesa y tabla); el lino, 1.

**Transparencia por capa:** `opacidad` (0 a 1) en cada capa; `FS_CAPAS` multiplica el color y la altura de la capa por su opacidad al juntar (color y altura ya van premultiplicados por el alfa, así que se compone igual que el pincel). Con una sola capa visible pero a media opacidad la luz ya no la lee directo, sino compuesta (`leerDirecto`). Mientras mueves el control solo se ve el cambio; al soltar entra **un** paso al historial (`pasoOpacidad`), que también se guarda con el historial del navegador (tipo `'opacidad'` en `guardado.js`, sin pixeles).

**Unir con la de abajo** (`unirAbajo`): una pasada de `FS_CAPAS` con las dos capas (y sus opacidades) hacia `texCopia*`, y de ahí a la capa de abajo, que queda opaca; la de arriba sale de la lista pero sigue viva mientras el paso esté en el historial. Costo en memoria: el paso guarda una copia de la capa de abajo (6 bytes por píxel), que se libera al salir del historial (`liberar()`).

**Teclado y rueda:** un solo `keydown` (Espacio, letras, `[` `]`, `+` `-` `0`, Ctrl+Z/Y/S) que se ignora con la bienvenida, la galería o un `<dialog>` abierto, o escribiendo en un campo (los `range` sí dejan pasar las teclas). El Espacio también se detiene al soltarlo (`keyup`) para no «tocar» el botón que tenga el foco. La rueda se escucha en `window` pero solo actúa sobre `#escena`: sobre la mesa se desplaza como siempre. `mesa.js` ya no tiene código de rueda. Un clic de rueda son ~100 px y hace 2 pasos de ~10 % (un panel táctil llega en trocitos y se acumula).

**Dos dedos** (`dedoTocaEscena` y compañía en `main.js`): el segundo dedo dentro de los primeros 600 ms descarta lo que hizo el primero (`pintura.cancelarTrazo` devuelve la capa a como estaba y saca el paso del historial) y arranca el pellizco (`vista.zoomYMover`: zoom alrededor del punto medio y desplazamiento del punto medio). Con un trazo largo en marcha, el segundo dedo se ignora. Al levantar un dedo del pellizco, el otro no pinta hasta que lo levantes.

**Guardado:** el registro agrega (sin subir la versión) `cssAncho`, `cssAlto`, `escala`, `tela` y, por capa, `opacidad`. Un cuadro de antes (sin esos campos) se abre como forma «pantalla» con la densidad de este aparato, lino fino y capas opacas.

**Probado** (Chromium con GPU por software, `node pruebas/…`): `teclas-vista-lienzos.mjs` (PC 1280 x 800: Espacio, rueda sin abrir la mesa, 13 letras, tamaño con la rueda también pintando, Ctrl+Z/Y/Mayús+Z, Ctrl + rueda hacia el puntero, pintar con zoom en el punto exacto, botón del medio y derecho, `+` `-` `0`, botón de vista completa, transparencia con deshacer y rehacer, unir con deshacer y rehacer y el cuadro idéntico, recargar con transparencia, cuadrado/vertical/panorámico centrados, deshacer y rehacer lienzos nuevos con otras formas y telas, recargar, ventana girada, fondos distintos por tela); `vista-celular.mjs` (Pixel 7 emulado con toques reales de CDP: un dedo pinta, pellizco que acerca sin dejar mancha ni paso, dos dedos que mueven, pintar con zoom, segundo dedo ignorado en trazo largo, vista completa, girar la pantalla); `galeria-formatos.mjs` (cuadro vertical con tabla y capa transparente: recargar, historial, galería, video con la forma del lienzo, abrir en una pantalla de otro tamaño y seguir pintando). Los scripts anteriores siguen pasando, salvo un chequeo de `sonido.mjs` («cada trazo nace con su propio tono») que ya fallaba antes de este cambio en este entorno.

**Pendiente / a tener en cuenta**
- **No probado en un Android real ni con dedos reales:** los toques son de Chromium emulado (Pixel 7). Falta ver la fluidez del pellizco, de la barra de transparencia (vuelve a componer e iluminar todo el cuadro en cada cuadro de pantalla) y de la tela gruesa o la tabla (la luz evalúa la trama 3 veces por píxel) en una GPU de gama media. Tampoco se probó en Safari ni en iPhone.
- **Pellizco del panel táctil de una laptop:** llega como Ctrl + rueda y se probó así (Ctrl apretado + rueda), no con un panel táctil real. En un Mac sin botón del medio, mover el lienzo se hace con el botón derecho (dos dedos apretando) o con zoom + dedos.
- **Letras rápidas:** se leen de `e.key`, pensadas para teclados latinos; con otro alfabeto no andarían (la guía y los botones siguen sirviendo).
- Con mucho zoom la imagen se ve granulada: el cuadro tiene los píxeles de su pantalla (hasta 2 por píxel CSS), el zoom no inventa detalle.
- **El historial guardado se corta** en un «lienzo nuevo» y en «unir capas» (como ya pasaba al borrar una capa): tras recargar no se puede deshacer más atrás de ellos. La transparencia, agregar capa y las cintas sí viajan.
- Si el segundo dedo cancela el primer trazo, lo que se podía **rehacer** ya se había borrado al empezar ese trazo y no vuelve.
- Un cuadro viejo guardado en un aparato de otra densidad de pantalla se abre con la densidad del aparato actual: se ve entero, pero los pinceles pueden parecer más grandes o más chicos que cuando se pintó.
- La forma «Pantalla» es la del área disponible *en ese momento*; al girar el celular el cuadro no cambia de forma (ese es el punto), así que en un celular vertical un lienzo «Pantalla» se verá chico si se abre acostado.
