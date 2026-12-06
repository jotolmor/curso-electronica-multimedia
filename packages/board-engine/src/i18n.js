// Textos propios del motor en el idioma del laboratorio. Las traducciones están en en.json, con el texto español como
// clave: si el español cambia, la prueba de traducciones avisa de que falta el inglés.
import EN from './en.json';

/* translator('en') devuelve t: t('Texto en español') o t('… {v} …', { v }). t.lang es el idioma ('es' o 'en') y
   t.num(texto) pone la coma decimal en español (en todos los números si se pide all). Siempre con el texto escrito tal cual: la prueba busca así lo que
   hay que traducir. */
export function translator(lang) {
  const en = lang === 'en';
  const t = (text, values) => {
    const s = en ? EN[text] ?? text : text;
    return values ? s.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m)) : s;
  };
  t.lang = en ? 'en' : 'es';
  t.num = (s, all) => (en ? s : all ? s.replace(/\./g, ',') : s.replace('.', ','));
  return t;
}
