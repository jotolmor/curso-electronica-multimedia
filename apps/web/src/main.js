import { $ } from './lib/page.js';
import { startNavigation } from './lib/navigation.js';
import { addQuiz } from './lib/quiz.js';
import { animate, showSimulators } from './lib/simulators.js';
import QUIZZES from './lessons/es/cuestionarios.js';

for (const id in QUIZZES) addQuiz($(id), QUIZZES[id]);
startNavigation(showSimulators);
animate();
