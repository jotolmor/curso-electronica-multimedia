import { startAccount } from './lib/account.js';
import { lang } from './lib/i18n.js';
import { $ } from './lib/page.js';
import { startNavigation } from './lib/navigation.js';
import { startOffline } from './lib/pwa.js';
import { addQuiz } from './lib/quiz.js';
import { animate, showSimulators } from './lib/simulators.js';
import QUIZZES_EN from './lessons/en/cuestionarios.js';
import QUIZZES_ES from './lessons/es/cuestionarios.js';

const QUIZZES = lang === 'en' ? QUIZZES_EN : QUIZZES_ES;
for (const id in QUIZZES) addQuiz($(id), QUIZZES[id]);
startNavigation(showSimulators);
animate();
startAccount();
startOffline();
