/* Dirección «El cielo que se abre» · textos propios */
import type { Lang } from '../lib/paths';

export const cieloCopy = {
  es: {
    line1: 'Las ideas empiezan en el aire.',
    line2: 'Yo las aterrizo en marcas.',
    lede: 'Felipe Vesga, diseñador de marca e interfaces en Bogotá.',
    cue: 'Desciende',
    altitude: 'Altitud',
    workTitle: 'Proyectos',
    workLede: 'Ocho proyectos entre identidad, interfaz y 3D. Cada uno con su estado real: cliente, académico o personal.',
    open: 'Ver proyecto',
    aboutTitle: 'En tierra',
    contactTitle: '¿Tienes una marca por aterrizar?',
    credits: 'Nubes: fotografías de Thomas Bresson y AmanovDmitry (Wikimedia Commons, CC BY 3.0 y 4.0), recortadas y modificadas.',
    creditsLink: 'Licencia',
  },
  en: {
    line1: 'Ideas start in the air.',
    line2: 'I land them as brands.',
    lede: 'Felipe Vesga, brand and interface designer in Bogotá.',
    cue: 'Descend',
    altitude: 'Altitude',
    workTitle: 'Work',
    workLede: 'Eight projects across identity, interface and 3D, each labelled as it is: client, academic or personal.',
    open: 'View project',
    aboutTitle: 'On the ground',
    contactTitle: 'Got a brand that needs landing?',
    credits: 'Clouds: photographs by Thomas Bresson and AmanovDmitry (Wikimedia Commons, CC BY 3.0 and 4.0), cut out and modified.',
    creditsLink: 'License',
  },
} satisfies Record<Lang, Record<string, string>>;

export const creditsHref = 'https://creativecommons.org/licenses/by/3.0/';
