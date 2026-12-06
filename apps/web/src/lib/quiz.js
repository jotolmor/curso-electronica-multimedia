// Cuestionario al final de una lección
import { t } from './i18n.js';

function element(tag, className, text = '') {
  const e = document.createElement(tag);
  if (className) e.className = className;
  e.textContent = text;
  return e;
}

/* questions: [pregunta, respuestas, índice de la correcta, explicación] */
export function addQuiz(section, questions) {
  const box = element('div', 'quiz');
  box.append(element('h3', '', t('Cuestionario')));
  for (const [question, answers, correct, why] of questions) {
    const explanation = element('div', 'ex');
    const buttons = answers.map((answer, i) => {
      const b = element('button', '', answer);
      b.type = 'button';
      b.onclick = () => {
        buttons.forEach(x => { x.className = ''; });
        b.className = i === correct ? 'good' : 'bad';
        explanation.textContent = i === correct ? t('Correcto.') + ' ' + why : t('No es correcto. Inténtalo de nuevo.');
      };
      return b;
    });
    const q = element('div', 'q');
    q.append(element('p', '', question), ...buttons, explanation);
    box.append(q);
  }
  section.append(box);
}
