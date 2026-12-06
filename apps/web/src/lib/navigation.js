// Navegación por #hash, pie de cada lección y barra de progreso
import { chooseLanguage, t } from './i18n.js';
import { $ } from './page.js';
import { isDone, toggleDone } from './progress.js';

const ids = [...document.querySelectorAll('section.mod')].map(s => s.id);
const links = [...document.querySelectorAll('nav a[href^="#"]')];
const target = a => a.getAttribute('href').slice(1);

function showProgress() {
  links.forEach(a => a.classList.toggle('done', isDone(target(a))));
  const total = ids.length - 1, n = links.filter(a => isDone(target(a))).length; // la portada no cuenta
  $('pbar').style.width = n / total * 100 + '%';
  $('ptxt').textContent = t('{n} de {total} lecciones completadas', { n, total });
}

function addFooter(id, next) {
  const foot = document.createElement('div');
  foot.className = 'foot';
  const button = document.createElement('button');
  button.type = 'button';
  const label = () => {
    button.textContent = isDone(id) ? t('Lección completada ✓') : t('Marcar como completada');
    button.className = isDone(id) ? 'ghost' : '';
  };
  button.onclick = () => {
    toggleDone(id);
    label();
    showProgress();
  };
  label();
  foot.append(button);
  if (next) {
    const a = document.createElement('a');
    a.href = '#' + next;
    a.textContent = t('Siguiente lección →');
    foot.append(a);
  }
  $(id).append(foot);
}

/* onShow(lección) se llama cada vez que se muestra una */
export function startNavigation(onShow) {
  ids.forEach((id, i) => { if (id !== 'inicio') addFooter(id, ids[i + 1]); });
  function route() {
    const hash = location.hash.slice(1), current = ids.includes(hash) ? hash : 'inicio';
    ids.forEach(id => $(id).classList.toggle('show', id === current));
    links.forEach(a => a.classList.toggle('on', target(a) === current));
    window.scrollTo(0, 0);
    onShow(current);
  }
  // Cambio de idioma: recuerda la elección y abre la misma lección en el otro idioma
  document.querySelectorAll('a[data-lang]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    chooseLanguage(a.dataset.lang);
    location.href = a.getAttribute('href') + location.hash;
  }));
  document.body.classList.add('js');
  window.addEventListener('hashchange', route);
  showProgress();
  route();
}
