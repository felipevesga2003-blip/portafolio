---
name: Felipe Vesga — El manual de marca
description: Portafolio de diseño de marca construido como un manual de identidad que se puede hojear.
colors:
  paper: "#f3f3f2"
  paper-2: "#e7e7e5"
  ink: "#141414"
  ink-2: "#434343"
  ink-3: "#626262"
  rule: "#d4d4d2"
  three-band: "#161616"
typography:
  display:
    fontFamily: "Schibsted Grotesk Variable, system-ui, sans-serif"
    fontSize: "clamp(2.6rem, 4.9vw, 5.4rem)"
    fontWeight: 800
    lineHeight: 0.97
    letterSpacing: "-0.035em"
  chapter-title:
    fontFamily: "Schibsted Grotesk Variable, system-ui, sans-serif"
    fontSize: "clamp(3rem, 6.2vw, 6rem)"
    fontWeight: 800
    lineHeight: 0.94
    letterSpacing: "-0.04em"
  section:
    fontFamily: "Schibsted Grotesk Variable, system-ui, sans-serif"
    fontSize: "clamp(1.4rem, 1.8vw, 1.9rem)"
    fontWeight: 750
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  lead:
    fontFamily: "Schibsted Grotesk Variable, system-ui, sans-serif"
    fontSize: "clamp(1.35rem, 1.1rem + 1vw, 2.1rem)"
    fontWeight: 650
    lineHeight: 1.22
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Schibsted Grotesk Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  code:
    fontFamily: "Fragment Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  plate: "4px"
  image: "3px"
  chip: "2px"
  pill: "999px"
spacing:
  gutter: "clamp(16px, 3.4vw, 48px)"
  section: "clamp(3.5rem, 8vw, 7rem)"
components:
  swatch-chip:
    rounded: "{rounded.plate}"
    padding: "14px"
  button-pill:
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.7em 1.1em"
  contact-band:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  three-band:
    backgroundColor: "{colors.three-band}"
    textColor: "{colors.paper}"
---

# Design System: El manual de marca

## Overview

**North Star: «El manual de identidad que se hojea».** El sitio entero es un manual de marca: papel neutro con su retícula de medida, un índice de capítulos y, a la derecha, la lámina del capítulo en el color de cada cliente. Cada proyecto es un capítulo con portada, concepto, construcción, color y aplicaciones, igual que el documento que un diseñador entrega a su cliente.

El papel es neutro a propósito: el color pertenece a las marcas, nunca al sitio. La voz es la de un documento técnico bien hecho: precisa, sobria y medida. El juego está en los instrumentos del manual (medidas que se dibujan, una guía en cruz que lee coordenadas, muestras que se copian), no en efectos decorativos.

Anti-referencias confirmadas: la estética CRT/TV del sitio anterior, cualquier parecido con Apple, la UI genérica «de IA» (tarjetas con degradado, etiquetas sobre los títulos, números de sección 01/02).

## Colors

El sitio tiene una sola paleta neutra; los colores de marca viven en `src/manual/chapters.ts` (`chapterTheme`: `bg`, `fg`, `ac` por capítulo) y en la paleta de cada proyecto (`src/data/projects.ts`).

- **Papel** `#f3f3f2`: fondo de todo lo que no es lámina. Gris neutro, no crema (el crema se detectó como cliché).
- **Papel 2** `#e7e7e5`: fondo de imágenes mientras cargan.
- **Tinta** `#141414`, **Tinta 2** `#434343`, **Tinta 3** `#626262`: texto principal, secundario y metadatos. Todas pasan 4,5:1 sobre el papel.
- **Regla** `#d4d4d2`: filetes de 1 px entre secciones, filas del índice y celdas.
- **Retícula** `rgb(21 21 21 / .055)`: las 6 columnas (4 en móvil) dibujadas sobre el papel de la portada.
- **Banda 3D** `#161616`: la única sección oscura de la portada, como las páginas de fotografía de un manual.
- **Color de capítulo**: cada lámina y portada de capítulo se inunda con el `bg` de su marca; el texto usa su `fg` y los instrumentos su `ac`.
- **Texto sobre muestras**: se calcula por contraste WCAG entre tinta y papel; si ninguna llega a 4,5:1, blanco o negro puros.

## Typography

- **Schibsted Grotesk** (variable, 400–900) para todo el texto. Grotesca editorial con carácter de periódico, elegida en la prueba tipográfica frente a otras dos opciones.
- **Fragment Mono** solo para datos: HEX, RGB, coordenadas de la guía, años, metadatos del índice. Nunca para títulos ni párrafos.
- Display entre 800 y 750 de peso, interletrado entre −0,04 em y −0,02 em, nunca por debajo de −0,04 em; tamaño máximo 6 rem.
- `text-wrap: balance` en titulares; `text-wrap: pretty` en párrafos, listas, `dd` y pies de imagen.
- Comillas tipográficas: «» en español, “” en inglés.

## Layout

- **Retícula de 12 columnas implícitas**: las secciones de libro (`.sec`) ponen la etiqueta en 4 columnas y el contenido en 8. La retícula visible del papel tiene 6 columnas.
- **Pliego de portada**: papel 48 / láminas 52 / pestañas del canto 22 px. Debajo de 900 px se apila: papel, lámina, secciones.
- **Margen** `--gutter: clamp(16px, 3.4vw, 48px)`; ritmo vertical de sección `clamp(3.5rem, 8vw, 7rem)`.
- **Puntos de quiebre**: 1280 px (el pie de la lámina se apila) y 900 px (una columna).
- Las imágenes de aplicaciones se reparten en filas por su proporción real (flex por ratio), nunca recortadas a una caja arbitraria en el capítulo.

## Elevation & Depth

Plano. La profundidad la dan el color de la lámina y los filetes. Las únicas sombras: el botón «Escríbeme» sobre la lámina (`0 6px 18px -8px rgb(0 0 0 / .35)`) y el filete interior de 1 px en muestras y chips (`inset 0 0 0 1px rgb(0 0 0 / .1)`).

## Shapes

Radios mínimos: 4 px en láminas, muestras y tarjetas; 3 px en imágenes; 2 px en los chips de color del índice; píldora (999 px) solo en botones de acción (Abrir capítulo, Behance, Copiar correo, flechas de la galería).

## Components

- **Lámina** (`Plate.astro`): página del capítulo en miniatura; logo con sus medidas, guía del cursor, paleta copiable y «Abrir capítulo». Solo la lámina activa es visible y enfocable; las demás quedan `visibility: hidden` y fuera del orden de tabulación.
- **Logo con medidas** (`LogoMeasure.astro`): caja, ejes y proporción (1 × r) tomadas del vector final. Se rotula como «Medidas del logo», nunca como construcción original.
- **Construcción original**: solo cuando existe en el archivo de marca (serava en SVG, The Hub Dev en imagen sobre su negro original).
- **Guía del cursor**: cruz de 1 px en el color de acento con lectura en mono relativa al ancho del logo; imán de 8 px a ejes y bordes de la caja.
- **Muestra de color**: botón que copia el HEX; nombre, HEX y RGB.
- **Sección de libro** (`.sec`): etiqueta 4 / contenido 8, filete superior.
- **Galería de aplicaciones**: tira horizontal con arrastre e inercia (ratón), scroll nativo en táctil y flechas que alinean al siguiente elemento.
- **Hoja de logotipos**: celdas 3:2 separadas por filetes de 1 px; logos en gris que recuperan su color al pasar el cursor.
- **Banda de contacto**: el reverso del manual, en tinta.

## Do's and Don'ts

### Do:
- **Do** dejar que el color venga de las marcas (`chapterTheme`) y mantener el papel en `#f3f3f2`.
- **Do** rotular cada proyecto con su estado real: Cliente real, Académico o Personal.
- **Do** marcar como «análisis» o «medidas» todo lo que se construyó para el sitio, y como «original» solo lo que viene del archivo de marca.
- **Do** usar Fragment Mono únicamente para códigos y datos.
- **Do** mantener las animaciones de interfaz por debajo de 300 ms con `cubic-bezier(0.23, 1, 0.32, 1)` y respetar `prefers-reduced-motion`.
- **Do** dar 44 px de área de toque a los enlaces de texto en pantallas táctiles.

### Don't:
- **Don't** poner etiquetas o «kickers» sobre los títulos ni numerar secciones 01/02.
- **Don't** usar texto en degradado, fondos crema ni efectos CRT.
- **Don't** inventar años, métricas, citas o premios que no estén en PRODUCT.md.
- **Don't** recortar ni recolorear un logo de cliente fuera de su paleta, salvo la hoja de logotipos (gris hasta el hover).
- **Don't** usar `ease-in` en movimiento de interfaz ni animar la entrada del texto más de 10 px.
