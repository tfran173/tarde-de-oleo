# Tarde de Óleo 🎨

Una app web para pintar al óleo sin apuro. Funciona en PC y en Android con Chrome, sin instalar nada.
Hecha para mí y mis amigos. El plan completo está en [PLAN.md](PLAN.md).

> Estado: **Etapa 6 de 7 + rediseño + pulido + capas + spray y esponja + cinta de pintor, pincel seco, alisador y tamaño ajustable** — arriba solo el lienzo; la mesa de trabajo (paleta, pinceles, capas, ayuda de trazo, guardar, deshacer y sonido) sube desde abajo con la barra espaciadora (PC), o con la pestañita en el celular. Incluye paleta de madera de 10 colores con mezcla como pintura real (incluye negro y gris), herramientas (pincel fino, redondo, plano y grande, pincel seco que rasca, espátula de pintura gruesa, alisador de metal que aplana el relieve, esponja que da textura, spray de nubes suaves, borrador, un secador que mezcla colores y suaviza el relieve, un gotero que toma colores del lienzo y cinta de pintor para bordes rectos; las que no son variantes de tamaño de otra tienen deslizador de tamaño, y el puntero muestra la forma y la medida reales de cada una), hasta 5 capas, sonidos, pantalla de bienvenida, deshacer y rehacer (también a un toque en el celular), guardar como PNG y guardado automático en el navegador, con el historial de deshacer incluido. Una gata dormilona (cinco pelajes) vive junto a la pestaña: si la tocas se estira y, de vez en cuando, se levanta a pasear por el borde de abajo. **Novedades:** teclas (barra espaciadora, una letra por herramienta, rueda para el tamaño), zoom y mover el lienzo, transparencia de cada capa y unir capas, lienzos cuadrado, vertical y panorámico, y tres telas a elegir (lino fino, tela gruesa y tabla de madera).

## Pulido: mezcla con sonido, familias y guía

- **Mezclar suena:** al arrastrar una herramienta por la madera de la paleta se oye un roce espeso de pintura. Sobre madera pelada casi no suena; con más pintura debajo se vuelve más grave y húmedo, y más rápido suena más fuerte. Usa el volumen «Pintura» y respeta el silencio.
- **Herramientas por familias:** Pinceles (fino, redondo, plano, grande, seco), Espátulas (espátula, alisador), Efectos (esponja, spray, secador) y Utilidades (borrador, gotero, cinta). Se ve una familia a la vez, con herramientas más grandes y cómodas de tocar en el celular. Un puntito marca la pestaña de la herramienta que llevas en la mano.
- **Guía de la primera vez:** 5 pasos cortos, se puede saltar. Se vuelve a ver con «Ver la guía de la mesa» al final de la mesa.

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
- **Transparencia por capa:** el control «Transparencia» (debajo de la lista) cambia la capa elegida, de 0 % (tapa del todo) a 100 % (no se ve). Deja ver lo de abajo, con su color y también su relieve. La capa muestra cuánto es transparente. Mover el control es **un solo paso** de deshacer.
- **Unir abajo:** junta la capa elegida con la que tiene debajo en una sola (la de abajo, con su nombre). El cuadro se ve exactamente igual: las transparencias de las dos quedan «horneadas» en los píxeles y la capa unida es opaca. Las dos tienen que estar visibles (si no, avisa). Se puede deshacer y rehacer.
- Deshacer y rehacer, el guardado automático y Guardar PNG funcionan con las capas (el PNG sale con lo que se ve).

## Espátula y gotero

- **Espátula:** deja una capa gruesa y plana de pintura, con rebordes a los costados, como un cuchillo de pintor. Usa el color cargado y tiene un sonido suave propio.
- **Gotero:** toca (o arrastra) sobre el lienzo para cargar el pincel con ese color. Al soltar vuelve a la herramienta de antes.

## Spray y esponja

- **Spray:** mantén apretado y sale una nubecita de color suave, sin bordes, que se va acumulando (aunque no muevas la mano). Sirve para el halo de la luna, el brillo bajito de una estrella (en un par de segundos) o nubes lejanas. Casi no deja relieve, no gasta la pintura del pincel y **mezcla con lo que ya hay** como pintura de verdad (amarillo sobre azul da verde). Si lo pasas rápido deja poco; si lo dejas quieto, se acumula. Tiene un siseo suave.
- **Esponja:** toca el lienzo (o arrástrala) y deja un patrón poroso e irregular del color elegido, con relieve. Cada toque es distinto, así que no se ve repetido: va bien para pasto, follaje o detalles rápidos. Con menos pintura, deja más agujeros.
- Las dos están en la bandeja de la mesa, junto a las demás, y funcionan con capas, deshacer y rehacer, el guardado automático y Guardar PNG. En la zona de mezcla de la paleta actúan como un pincel.

## Cinta de pintor

Para pintar encima sin pasarte, con bordes rectos (un horizonte, un marco).

- Elige la **Cinta** (el rollo, al final de la bandeja) y **arrastra una línea** sobre el lienzo: la cinta cruza todo el lienzo y **tapa el lado derecho de ir de donde empezaste a donde soltaste**. De izquierda a derecha tapa lo de abajo; de derecha a izquierda, lo de arriba. El lado tapado se ve con rayitas.
- Una línea casi horizontal o vertical (a menos de 3 grados) se endereza sola: un horizonte sale derecho sin esfuerzo.
- Lo tapado **no se pinta, no se borra, no se mezcla, no se alisa y no recibe spray**. La pintura se corta en una línea recta limpia, justo en el borde de la cinta, también en diagonal y en cualquier capa.
- Hasta **6 cintas**. Con 4 se arma una ventana: solo se pinta lo que queda dentro.
- **Quitarla:** con la herramienta, toca la cinta; o usa los botones de abajo (**Quitar cinta** saca la última, **Quitar todas** aparece cuando hay 2 o más; **Cambiar lado** invierte cuál lado tapa la última). Lo ya pintado queda como estaba.
- Poner y quitar cintas se **deshace y se rehace** como cualquier trazo, se guarda con el cuadro (y su historial) en este navegador, y no sale en el PNG. "Lienzo nuevo" las quita (y se puede deshacer).
- Suena suave: un roce de papel al tenderla, un golpecito al pegarla y un despegue al quitarla.

## Pincel seco y alisador

- **Pincel seco:** casi sin pintura, rasca. Solo se pega en las cimas de los hilos de la tela, así que se ve el lino entre los pelos y quedan rayitas a lo largo del trazo. Va bien para madera, rocas o un cielo raspado. La pintura es delgada (casi sin relieve).
- **Alisador:** una espátula de metal que **aplana la pintura** para que se noten menos las líneas de los trazos. **No mueve ni quita color**: solo baja el relieve de las marcas, y siempre deja un poco de textura (por mucho que lo pases no queda lisa como plástico). Se pasa como la espátula, cruzado al avance. Con la cinta, no toca lo tapado.
- Los dos funcionan con capas, deshacer y rehacer, autoguardado y Guardar PNG, y tienen su propio sonido suave (el seco, un raspado fino; el alisador, un deslizar de metal).

## Teclado y rueda (PC)

| Tecla | Qué hace |
| --- | --- |
| **Espacio** | abre y cierra la mesa de trabajo (la rueda del mouse ya no la mueve) |
| **Rueda** | cambia el **tamaño de la herramienta**, también mientras pintas. En el fino, el redondo y el grande (que son el mismo pincel en tres medidas) pasa de uno a otro |
| **[** y **]** | lo mismo que la rueda, con el teclado |
| **Ctrl + rueda**, **+** y **-** | acercar y alejar |
| **0** | vista completa |
| **Ctrl+Z** · **Ctrl+Y** o **Ctrl+Mayús+Z** | deshacer · rehacer |
| **Ctrl+S** | guardar la imagen (PNG) |

Letras rápidas de las herramientas (se ven en la esquina de cada una, en la mesa, y están en la guía): **F** fino · **R** redondo · **P** plano · **G** grande · **D** seco · **E** espátula · **A** alisador · **O** esponja · **S** spray · **B** borrador · **M** secador (mezcla) · **C** cuentagotas · **I** cinta.

Las teclas no actúan mientras está la bienvenida, la galería o un diálogo, ni si estás escribiendo en un campo. Sobre la mesa, la rueda desplaza la mesa como siempre.

## Zoom y mover el lienzo

- **Celular:** dos dedos. Pellizcas para acercar o alejar y los mueves para desplazar el lienzo. Si el primer dedo apenas había empezado a pintar (menos de 0,6 s), ese comienzo se descarta y no deja mancha ni paso en el historial; si ya llevaba un trazo largo, el segundo dedo se ignora para no estropearlo.
- **PC:** Ctrl + rueda (o pellizcar en el panel táctil) acerca hacia donde está el puntero; **+** y **-**; los botones de la mesa (sección «Vista»). Para mover, arrastra con el **botón del medio** (la ruedita apretada) o el **derecho**.
- **Volver a ver el cuadro entero:** el botón **Vista completa** (sale arriba a la derecha cuando hay zoom y también está en la mesa), la tecla **0**, o alejar del todo. No se puede alejar más que la vista completa; el zoom llega hasta 6 veces.
- El zoom no cambia la pintura: el puntero crece con el zoom, el pincel pinta justo donde tocas y las cintas se mueven con el lienzo. Con mucho zoom la imagen se ve más granulada (el cuadro tiene los píxeles que tiene).
- Si cambias el tamaño de la ventana o giras el celular, el cuadro conserva su tamaño y se vuelve a acomodar entero y centrado. Si estabas mirando un detalle con zoom, te quedas mirando lo mismo.

## Lienzo nuevo: forma y tela

«Lienzo nuevo» (en la mesa) pregunta dos cosas, y recuerda lo último que elegiste:

- **Forma:** *Pantalla* (llena el área, como siempre), *Cuadrado* (1:1), *Vertical* (3:4) o *Panorámico* (2:1). Siempre cabe entero en la pantalla de ese momento y se ve **centrado**.
- **Tela:** *Lino fino* (la de siempre), *Tela gruesa* (hilos grandes, mucho relieve, de un crudo algo más oscuro) o *Tabla de madera* (pino con vetas y poros que cruzan las fibras). Cambia el color, la textura y el relieve de la trama (la luz de la ventana también le da sombra a los hilos y al grano), y el pincel seco solo se pega en las cimas de **esa** trama.
- Lo que había se guarda en el historial: **Deshacer** devuelve el cuadro anterior con su forma y su tela. La forma y la tela viajan con el cuadro: autoguardado, galería, el PNG y el speedpaint (el video sale con la forma del lienzo).
- Un cuadro de la galería (o el guardado automático) se abre con su propia forma y su tela, aunque la pantalla sea de otro tamaño: se ve entero y centrado, ya no «pegado arriba a la izquierda». Los cuadros salvados antes de esta versión se abren igual (son de forma «pantalla» y lino fino).

## Tamaño y puntero

- **Deslizador de tamaño** en la mesa, debajo de la bandeja, para las herramientas que no son variantes de tamaño de otra: plano, seco, espátula, alisador, esponja, spray, borrador y secador. El fino, el redondo y el grande ya son el mismo pincel en tres tamaños, así que no lo llevan (ni el gotero ni la cinta). Cada herramienta guarda su tamaño, que se recuerda al recargar. Al mover la barra se ve un momento el puntero con ese tamaño en el lienzo.
- **Puntero** con la forma y el tamaño reales: círculo (pinceles redondos, seco, borrador, secador), círculo de trazo cortado (esponja y spray, que no tienen borde firme), el rectángulo inclinado del pincel plano, y una franja cruzada al avance para la espátula y el alisador (gira sola hacia donde mueves la mano). Con mouse o lápiz sigue a la mano; con el dedo aparece mientras tocas.

## La gata

- **Tócala** (clic o toque) y se estira. Solo ella recibe el toque: el resto del lienzo sigue pintando.
- **De vez en cuando pasea** por el borde de abajo y vuelve a su cojín. Si estás pintando, espera; y si empiezas en pleno paseo, se queda quieta y casi transparente.
- El pelaje (calicó, esmoquin, naranja, gris o negra) se elige en la mesa, en la sección "Gata".
- Para ver el paseo sin esperar, con `npm run dev` abre la consola del navegador y escribe `__gata.pasear()`.

## Galería y speedpaint

- En la mesa, abajo, hay dos botones: **Salvar en la galería** y **Ver la galería** (también está en la pantalla de bienvenida). Solo se guardan los cuadros que tú salvas: al tocar el botón te pide un **título**.
- La galería es una pared tranquila: cada cuadro cuelga en un **marco de madera** con su **placa** (el título) debajo. Toca uno para abrirlo:
  - **Seguir pintando** lo pone en el lienzo con sus capas (el historial de deshacer empieza de cero). Si lo que hay en el lienzo no está salvado, antes te avisa.
  - **Cambiar título**, **Borrar** (pide confirmación), **Bajar imagen** (PNG a tamaño completo) y **Bajar todos** (un solo `.zip` con todas las imágenes).
  - Si salvas un cuadro que ya está en la galería, puedes **actualizarlo** o **guardar una copia** aparte.
- Los cuadros viven en **IndexedDB**, solo en este navegador: si borras los datos del navegador, se pierden. La galería lo avisa y ofrece bajar una copia.
- **Speedpaint:** mientras pintas, la app saca fotos chicas del cuadro (600 px de lado, JPEG): una cada 3 cambios (trazos, deshacer, capas…) y siempre con la mano quieta, nunca en medio de un trazo. No guarda fotos repetidas y, si llegan a 90, tira las alternas (el video queda parejo, solo más corto). Con capas y deshacer funciona igual, porque cada foto es el cuadro como se ve en ese momento. Al salvar, el proceso se guarda con el cuadro; también sobrevive a recargar la página.
- En la galería, **Ver cómo se pintó** muestra el cuadro pintándose solo en cámara rápida (de 2 a 14 segundos, con pausa y barra para adelantar) y **Bajar video** lo graba con `MediaRecorder` (WebM en Chrome; dura lo mismo que la cámara rápida más un momento con el cuadro terminado).

## Deshacer

- **PC:** Ctrl+Z deshace; Ctrl+Y o Ctrl+Mayús+Z rehacen (también los botones de la mesa).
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
node pruebas/galeria.mjs            # galería y speedpaint: salvar, abrir, título, borrar, imagen, video, .zip, recargar
node pruebas/galeria.mjs --movil
node pruebas/espatula-gotero.mjs    # la espátula (gruesa y plana) y el gotero
node pruebas/spray-esponja.mjs      # el spray (nube que se acumula y mezcla) y la esponja (porosa, con relieve)
node pruebas/spray-esponja.mjs --movil
node pruebas/cinta.mjs              # la cinta de pintor: borde recto, quitar, deshacer, capas, recargar y gestos
node pruebas/cinta.mjs --movil
node pruebas/herramientas-nuevas.mjs   # pincel seco, alisador, deslizador de tamaño, puntero y sonidos
node pruebas/sonido.mjs               # una voz por herramienta, tres volúmenes, ambientes, ronroneo
node pruebas/herramientas-nuevas.mjs --movil
node pruebas/mesa-pantallas.mjs     # la mesa con 13 herramientas en 7 tamaños de pantalla (celulares, tablets, PC)
node pruebas/teclas-vista-lienzos.mjs  # teclas, rueda, zoom y mover, transparencia y unir capas, formas de lienzo y telas (PC)
node pruebas/vista-celular.mjs      # dos dedos (acercar y mover), girar el celular y lienzos nuevos en un celular emulado
node pruebas/galeria-formatos.mjs   # un cuadro vertical con capas transparentes: recargar, galería, speedpaint y otra pantalla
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
