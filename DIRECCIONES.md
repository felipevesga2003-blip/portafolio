# Tres direcciones para el portafolio (22-dic-2026)

Felipe aprobó las tres para desarrollarlas **una por una, totalmente pulidas**, y elegir al final.
Las tres comparten el mismo contenido (`PRODUCT.md`, `src/data/`) y la misma estructura de páginas;
lo que cambia es el mundo visual y las interacciones. Cada una se publica como vista previa
independiente para compararlas en vivo antes de decidir.

Bocetos de primera pantalla: `.impeccable/mocks/decision2/` (cielo, assigned = señalética, manual).
Requisitos fijados por Felipe para las tres: moderno y profesional, creativo, fondo animado,
algo que reaccione al mouse, nada parecido a Apple ni al estilo CRT anterior.

---

## A · El cielo que se abre — idea de Felipe

- **Tesis:** entras volando sobre un mar de nubes reales; al bajar, las nubes se abren y aparece el trabajo. Del concepto en el aire al sistema concreto.
- **Frase de entrada (boceto):** «Las ideas empiezan en el aire. Yo las aterrizo en marcas.»
- **Mundo:** cielo de hora dorada, cúmulos volumétricos (WebGL, raymarching con dispersión múltiple), casos sobre papel claro.
- **Paleta del boceto:** #1F4FA8 · #B5CCE8 · #F7F6F2 · #8A9BB8 · #FFC98A
- **Tipos del boceto:** Funnel Display (titulares) + Host Grotesk (texto).
- **Interacción firma:** scroll = vuelo; un pasillo se abre entre las nubes hacia el primer proyecto. El cursor desplaza levemente la cámara/luz.
- **Motor:** `_lab/clouds.html` (prototipo). Cuadros de referencia: `_lab/cielo-frame-0.png`, `-1.png`.
- **Riesgos / trabajo pendiente:** realismo fotográfico (más detalle de bordes, acumulación temporal), rendimiento (hoy 200–600 ms por cuadro → objetivo < 16 ms a resolución reducida), video pre-renderizado en móviles modestos.
- Recibe del retador «multiplano» la idea de viajar moviendo la cámara entre capas.

## B · El sistema de señalética — propuesta libre (sorteo Impeccable, re-roll 1)

- **Tesis:** el portafolio es un edificio señalizado: directorio en el vestíbulo; cada proyecto es una zona con su color, su pictograma y su ruta.
- **Mundo:** paneles de señalética grafito, plano arquitectónico, pictogramas propios por proyecto; colores de cada marca solo en su zona.
- **Paleta del boceto:** #E9E8E4 · #1C1F22 · #F4F4F1 · colores de marca por zona.
- **Tipo del boceto:** Overpass (derivada de la señalización vial Highway Gothic).
- **Interacción firma:** al pasar por el directorio la ruta se ilumina en el plano desde «Usted está aquí» (sigue al cursor); recorrer el sitio es bajar por niveles (Nivel 1 Branding, Nivel 2 Interfaces y 3D).
- **Elevaciones de los retadores:** imagen decisiva primero (Fletcher) · recuerda el último proyecto visto (mesa de corte) · proyectos de canto que giran de frente (exhibidor pulp) · disciplina de una tinta (Ikeda) · navegar = bajar niveles (multiplano) · datos fijos en columnas: tipo y cliente real/académico (forja).
- **Riesgos:** frío o corporativo si los pictogramas y el plano no tienen oficio.

## C · El manual de marca — la que más le gustó en la ronda 1

- **Tesis:** el sitio es el propio manual de marca de Felipe; cada proyecto es un capítulo con su construcción, su color y sus aplicaciones.
- **Mundo:** papel de manual con retícula de construcción, el color del capítulo activo inunda media pantalla, pestañas de índice en el canto.
- **Paleta del boceto:** #F7F7F4 · #111111 · color de cada marca (MamaCuchi #E8C979, medido) · #CFCFCA
- **Tipos del boceto:** Schibsted Grotesk + Geist Mono (códigos en minúscula).
- **Interacción firma:** la construcción del logo (círculos, guías, área de respeto) se dibuja y las guías se acoplan al cursor; las muestras de color se abren y copian su código.
- **Riesgos:** es lo más esperable en un diseñador de marca; necesita construcciones reales de los logos (pedirlas a Felipe o redibujarlas con su aprobación).

---

## Orden de desarrollo y estado

| Orden | Dirección | Estado |
|---|---|---|
| 1 | C · El manual de marca | **terminada** (fases 0–7, rama `dir-manual`, vista previa /portafolio/v/manual/, sistema en `DESIGN.md`) · pendiente de Felipe: confirmar los 6 logotipos, la línea de Reliê y el H1 |
| 3 | B · El sistema de señalética | pendiente |
| 2 | A · El cielo que se abre | **ELEGIDA (23-dic-2026): es la web principal (rama main)**; antes: en curso (rama `dir-cielo`, vista previa /portafolio/v/cielo/): portada prototipo lista (descenso entre nubes fotográficas reales + cielo plano); faltan capítulos, interfaces/3D, logotipos y QA |
