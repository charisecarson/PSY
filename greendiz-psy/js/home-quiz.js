(function () {
  'use strict';
  const root = document.getElementById('greendiz-design-study');
  const dialog = root?.querySelector('#gz-quiz');
  if (!dialog || !window.GdpsyQuiz) return;
  window.GdpsyQuiz.create({
    root,
    dialog,
    variant: 'home',
    texts: { intro: 'Отметила подходящее по вашим ответам. Снимите лишнее — стоимость пересчитается. Это предварительная оценка состава.' },
    link: (quiz, opener) => quiz.discuss('Здравствуйте, Анастасия! Хочу рассказать, какие возможности нужны моей программе: группам, курсам или интенсивам.', opener),
    actions: (quiz) => [
      quiz.action('Обсудить такой сайт', 'gz-primary gz-button', (event) => quiz.discuss(quiz.message(), event.currentTarget)),
      quiz.action('Изменить ответы', 'gz-inline-button gz-text-action', quiz.edit),
    ],
  });
})();
