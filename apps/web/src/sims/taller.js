// Taller de averías: medir en un montaje y acertar el diagnóstico
import { $ } from '../lib/page.js';
import { lang, t } from '../lib/i18n.js';
import BOARDS_EN from './taller-montajes.en.js';
import BOARDS_ES from './taller-montajes.js';

const BOARDS = lang === 'en' ? BOARDS_EN : BOARDS_ES;

export default function taller() {
  let board = BOARDS[0], fault, measures, solved, hits = 0, tries = 0;

  function log(text) {
    const li = document.createElement('li');
    li.textContent = text;
    $('tlLog').append(li);
    $('tlLog').scrollTop = 1e5;
    measures++;
  }
  function result(text, kind) {
    $('tlRes').textContent = text;
    $('tlRes').className = 'msg' + (kind ? ' ' + kind : '');
  }

  function drawing() {
    const blocks = board.b.map(([x, y, a, b]) => `<rect class="b" x="${x}" y="${y}" width="80" height="44"/><text x="${x + 6}" y="${y + (b ? 19 : 27)}">${a}</text>`
      + (b ? `<text x="${x + 6}" y="${y + 36}">${b}</text>` : ''));
    const points = board.tp.map(([name, x, y], i) => `<g class="tp" data-i="${i}" tabindex="0" role="button" aria-label="${t('Punto de prueba {n}:', { n: i + 1 })} ${name}"><circle cx="${x}" cy="${y}" r="12"/><text x="${x}" y="${y + 5}">${i + 1}</text></g>`);
    return `<path class="w" d="${board.wr}"/>` + blocks.join('') + points.join('');
  }

  function start() {
    fault = board.f[Math.floor(Math.random() * board.f.length)];
    measures = 0;
    solved = false;
    $('tlLog').replaceChildren();
    result('');
    $('tlSym').textContent = t('Síntoma:') + ' ' + fault.s;
    $('tlSvg').setAttribute('viewBox', `0 0 ${board.w} ${board.h}`);
    $('tlSvg').setAttribute('width', board.w);
    $('tlSvg').innerHTML = drawing();
    $('tlU').replaceChildren(...board.off.map(([name, normal], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = name;
      b.onclick = () => log(`${t('Sin alimentación')} · ${name}: ${fault.o[i] ?? normal}`);
      return b;
    }));
    $('tlD').innerHTML = '<option value="">' + t('Elige una avería') + '</option>';
    $('tlD').append(...board.f.map(f => f.n).sort().map(n => new Option(n)));
  }

  function measure(e) {
    const point = e.target.closest?.('.tp');
    if (!point || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    const i = +point.dataset.i, [name, , , normal] = board.tp[i];
    log(`${t('Punto {n}', { n: i + 1 })} · ${name}: ${fault.t[i] ?? normal}`);
  }

  function check() {
    const answer = $('tlD').value;
    if (!answer) {
      result(t('Elige primero un diagnóstico.'), 'ko');
      return;
    }
    if (solved) return;
    tries++;
    if (answer === fault.n) {
      hits++;
      solved = true;
      result(t('Correcto con {n} medidas.', { n: measures }) + ` ${fault.e} ` + t('Pulsa «Nueva avería» para seguir.'), 'ok');
    } else result(t('No es esa avería. Revisa tus lecturas, compáralas con los valores normales y sigue midiendo.'), 'ko');
    $('tlScore').innerHTML = t('Aciertos: <span>{hits}</span> de <span>{tries}</span> diagnósticos', { hits, tries });
  }

  $('tlSvg').addEventListener('click', measure);
  $('tlSvg').addEventListener('keydown', measure);
  $('tlS').append(...BOARDS.map((s, i) => new Option(s.n, i)));
  $('tlS').onchange = () => { board = BOARDS[$('tlS').value]; start(); };
  $('tlN').onclick = start;
  $('tlC').onclick = check;
  start();
}
