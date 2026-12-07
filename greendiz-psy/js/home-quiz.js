(function () {
  'use strict';
  const root = document.getElementById('greendiz-design-study');
  const dialog = root?.querySelector('#gz-quiz');
  if (!dialog || !window.GdpsyQuiz) return;
  window.GdpsyQuiz.create({
    root,
    dialog,
    actions: (quiz) => [
      quiz.action('Изменить ответы', 'gz-inline-button gz-text-action', quiz.edit),
    ],
  });
  if (window.location.hash === '#gz-quiz') {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    root.dispatchEvent(new CustomEvent('gz:open-dialog', { detail: { id: 'gz-quiz', opener: document.activeElement } }));
  }
})();
