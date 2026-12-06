// Idioma de la página (el lang de <html>) y textos de la interfaz. Las traducciones están en src/i18n/en.json, con el
// texto español como clave: si el español cambia, la prueba de traducciones avisa de que falta el inglés.
import EN from '../i18n/en.json';

export const lang = document.documentElement.lang === 'en' ? 'en' : 'es';
export const LOCALE = lang === 'en' ? 'en-US' : 'es-ES';

/* t('Texto en español') o, con valores, t('{n} de {total}', { n, total }). Siempre con el texto escrito tal cual:
   la prueba busca así los textos que hay que traducir. */
export function t(text, values) {
  const s = lang === 'en' ? EN[text] ?? text : text;
  return values ? s.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m)) : s;
}

/* Idioma elegido, guardado junto al progreso */
const KEY = 'curso-elec-idioma';
export function chooseLanguage(target) {
  try { localStorage.setItem(KEY, target); } catch { /* sin almacenamiento, vale para esta visita */ }
}
