export type Lang = 'es' | 'en';
export const LANGS: Lang[] = ['es', 'en'];

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Ruta interna con el `base` de GitHub Pages y barra final. */
export function href(path = '/'): string {
  let p = path.startsWith('/') ? path : `/${path}`;
  if (!p.endsWith('/') && !p.includes('#') && !/\.[a-z0-9]+$/i.test(p)) p += '/';
  return BASE + p;
}

export const homeHref = (lang: Lang) => href(`/${lang}/`);
export const channelHref = (lang: Lang, slug: string) => href(`/${lang}/ch/${slug}/`);
