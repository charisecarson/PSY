(function () {
  'use strict';
  const formatter = new Intl.NumberFormat('ru-RU');
  const money = (value) => (value > 0 ? formatter.format(value) + ' ₽' : '');
  const estimate = (value, minimum) => (value > 0 ? (minimum ? 'от ' : '') + money(value) : '');
  const baseLabels = { scratch: 'Лендинг под ключ', concept: 'Лендинг на основе концепта' };
  const courseWhy = 'Модуль продажи курсов и доступа к урокам пока не разработан. [Напишите], какие возможности нужны вашей программе: изучаю спрос и собираю пожелания.';
  const questions = [
    {
      q: 'Что для вас важнее?',
      short: 'Приоритет',
      answers: [
        { text: 'Чтобы сайт был собран под меня с нуля', summary: 'сайт с нуля, под меня', base: 'scratch', mods: [], why: 'Индивидуальная разработка: дизайн и структура собираются под вашу практику.' },
        { text: 'Запуститься побыстрее', summary: 'запуститься побыстрее', base: 'concept', mods: [], why: 'Готовый концепт — проработанная основа: остаётся адаптировать тексты и фото, механики концепта сохраняются.' },
        { text: 'Потратить меньше', summary: 'потратить меньше', base: 'concept', mods: [], why: 'Лендинг на основе концепта обходится дешевле индивидуальной разработки: адаптация текстов и фото вместо дизайна с нуля.' },
        { text: 'Сразу увидеть, как будет выглядеть мой сайт', summary: 'сразу увидеть, как будет выглядеть сайт', base: 'concept', mods: [], why: 'Концепт можно посмотреть до начала работы: оформление и механики видны сразу, при адаптации они сохраняются.' },
      ],
    },
    {
      q: 'Как клиенты записываются к вам сейчас?',
      short: 'Запись',
      answers: [
        { text: 'Пишут в мессенджер, и мы долго ищем время', summary: 'пишут в мессенджер, долго ищем время', mods: [], why: 'Онлайн-запись и оплата — возможное направление разработки. Готового модуля пока нет; можно обсудить задачи и пожелания.' },
        { text: 'Через сервис записи, меня всё устраивает', summary: 'через сервис записи, всё устраивает', mods: [], why: 'Сервис записи оставляем: на сайте будет кнопка, которая ведёт в него.' },
        { text: 'Я только начинаю практику', summary: 'только начинаю практику', mods: [], why: 'Можно начать с контактной формы и удобной связи. Самостоятельная запись на время — возможное направление разработки; готового модуля пока нет.' },
      ],
    },
    {
      q: 'Пишете ли вы посты или статьи?',
      short: 'Тексты',
      answers: [
        { text: 'Да, веду канал или соцсети', summary: 'веду канал или соцсети', mods: ['blog', 'autopost'], why: 'Блог поможет познакомиться с вашим подходом, а автопубликация отправит анонс новой статьи в подключённые каналы.' },
        { text: 'Хочу начать', summary: 'хочу начать', mods: ['blog'], why: 'Блог поможет собрать материалы о вашей практике. Пять стартовых статей входят в подключение.' },
        { text: 'Нет, это не моё', summary: 'не пишу', mods: [] },
      ],
    },
    {
      q: 'Даёте ли вы клиентам материалы между сессиями?',
      short: 'Материалы',
      answers: [
        {
          text: 'Да: упражнения, тесты, практики',
          summary: 'да: упражнения, тесты, практики',
          mods: ['toolkit'],
          why: {
            calculator: 'Можно добавить готовый интерактив под задачи вашей практики. В рекомендации включён один дополнительный инструмент по минимальной цене. Количество можно изменить в калькуляторе; организация каталога и PWA оцениваются отдельно.',
            home: 'Можно добавить готовый интерактив под задачи вашей практики. В рекомендации включён один дополнительный инструмент по минимальной цене. Количество согласуем при подборе; организация каталога и PWA оцениваются отдельно.',
          },
        },
        {
          text: 'Хотелось бы собрать их в одном месте',
          summary: 'хочу собрать в одном месте',
          mods: ['toolkit'],
          why: {
            calculator: 'В рекомендации включён один дополнительный инструмент по минимальной цене. Количество можно изменить в калькуляторе. Организацию отдельного каталога согласуем дополнительно.',
            home: 'В рекомендации включён один дополнительный инструмент по минимальной цене. Количество согласуем при подборе. Организацию отдельного каталога согласуем дополнительно.',
          },
        },
        { text: 'Нет', summary: 'нет', mods: [] },
      ],
    },
    {
      q: 'Проводите ли вы группы, курсы или интенсивы?',
      short: 'Курсы',
      courses: true,
      answers: [
        { text: 'Да, уже провожу', summary: 'уже провожу', mods: [], why: courseWhy },
        { text: 'Планирую', summary: 'планирую', mods: [], why: courseWhy },
        { text: 'Нет', summary: 'нет', mods: [] },
      ],
    },
  ];

  function dependencies(modules) {
    function include(selection, id) {
      const module = modules.find((item) => item.id === id);
      if (!module || selection.has(id)) return;
      if (module.exclusive) {
        modules.forEach((item) => {
          if (item.id !== id && item.exclusive === module.exclusive) selection.delete(item.id);
        });
      }
      selection.add(id);
      module.requires.forEach((parent) => include(selection, parent));
    }
    function dropOrphans(selection) {
      let changed = true;
      while (changed) {
        changed = false;
        modules.forEach((module) => {
          if (selection.has(module.id) && module.requires.some((parent) => !selection.has(parent))) {
            selection.delete(module.id);
            changed = true;
          }
        });
      }
    }
    return { include, dropOrphans };
  }

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function action(text, className, callback) {
    const button = node('button', className, text);
    button.type = 'button';
    button.addEventListener('click', callback);
    return button;
  }

  function create(options) {
    const { root, dialog } = options;
    if (!root || !dialog) return null;
    let config;
    try {
      config = JSON.parse(dialog.dataset.quizConfig || '');
    } catch {
      return null;
    }
    const variant = options.variant || 'calculator';
    const texts = options.texts || {};
    const modules = config.modules.map((module) => ({ requires: [], exclusive: '', ...module }));
    const prices = config.prices;
    const deps = dependencies(modules);
    const content = dialog.querySelector('#gz-quiz-content');
    const controls = dialog.querySelector('#gz-quiz-controls');
    const back = dialog.querySelector('#gz-quiz-back');
    const next = dialog.querySelector('#gz-quiz-next');
    const status = dialog.querySelector('#gz-quiz-status');
    const progress = dialog.querySelector('.gz-quiz-progress');
    let step = 0;
    const answers = [];
    let picked = null;
    let progressFrame = null;

    const whyText = (answer) => (typeof answer.why === 'object' ? answer.why[variant] : answer.why);
    const chosen = (question, index) => question.answers[answers[index]];
    const baseChoice = () => {
      for (let index = 0; index < questions.length; index += 1) {
        const answer = chosen(questions[index], index);
        if (answer?.base) return answer.base;
      }
      return 'scratch';
    };
    const moduleLabel = (module) => module.label + (module.counted ? ': 1 шт.' : '');
    const modulePrice = (module) => estimate(module.price, module.minimum);
    const recommendations = () => {
      const ids = new Set();
      questions.forEach((question, index) => chosen(question, index)?.mods.forEach((id) => deps.include(ids, id)));
      return Array.from(ids);
    };
    const total = (base, selection) => {
      const list = modules.filter((module) => selection.has(module.id));
      const sum = (base === 'concept' ? prices.concept : prices.scratch) + list.reduce((value, module) => value + module.price, 0);
      return { list, sum, minimum: base === 'concept' || list.some((module) => module.minimum) };
    };
    const discuss = options.discuss || ((text, opener) => {
      root.querySelector('#gz-contact')?.dispatchEvent(new CustomEvent('gz:contact-preset', { detail: { message: text } }));
      root.dispatchEvent(new CustomEvent('gz:open-dialog', { detail: { id: 'gz-contact-dialog', opener } }));
    });

    back.addEventListener('click', () => {
      if (step < 1 || step >= questions.length) return;
      step -= 1;
      render();
    });
    next.addEventListener('click', () => {
      if (step >= questions.length || !Number.isInteger(answers[step])) return;
      step += 1;
      render();
    });
    root.addEventListener('gz:dialog-prepare', (event) => {
      if (event.target === dialog) render();
    });
    root.addEventListener('gz:dialog-open', (event) => {
      if (event.target === dialog) focus();
    });

    function focus() {
      if (!dialog.open) return;
      const heading = content.querySelector('h3');
      if (!heading) return;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function updateProgress() {
      const complete = step >= questions.length;
      const value = complete ? 100 : ((step + 0.5) / questions.length) * 100;
      progress.setAttribute('aria-valuenow', String(value));
      progress.setAttribute('aria-valuetext', complete ? 'Подбор завершён' : 'Вопрос ' + (step + 1) + ' из ' + questions.length);
      if (progressFrame !== null) window.cancelAnimationFrame(progressFrame);
      progressFrame = window.requestAnimationFrame(() => {
        progress.style.setProperty('--gz-quiz-progress', value + '%');
        progressFrame = null;
      });
    }

    function renderQuestion() {
      const question = questions[step];
      const heading = node('h3', 'gz-quiz-question', question.q);
      heading.id = 'gz-quiz-question';
      content.append(node('p', 'gz-quiz-step', 'Вопрос ' + (step + 1) + ' из ' + questions.length), heading);
      const list = node('div', 'gz-quiz-answers');
      list.setAttribute('role', 'radiogroup');
      list.setAttribute('aria-labelledby', heading.id);
      question.answers.forEach((answer, index) => {
        const label = node('label', 'gz-survey-choice gz-quiz-answer');
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'gz-quiz-answer';
        input.value = String(index);
        input.checked = answers[step] === index;
        input.addEventListener('change', () => {
          if (!input.checked) return;
          answers[step] = index;
          picked = null;
          next.disabled = false;
        });
        label.append(input, node('span', '', answer.text));
        list.appendChild(label);
      });
      content.appendChild(list);
      status.textContent = 'Вопрос ' + (step + 1) + ' из ' + questions.length + ': ' + question.short;
    }

    function message(base) {
      const lines = ['Здравствуйте, Анастасия! Хочу обсудить результаты подбора на сайте.', '', 'О моей практике:'];
      questions.forEach((question, index) => lines.push('• ' + question.short + ': ' + chosen(question, index).summary));
      lines.push('', 'Рекомендованный состав:', '• ' + baseLabels[base]);
      const { list, sum, minimum } = total(base, picked);
      list.forEach((module) => lines.push('• ' + moduleLabel(module) + (module.price > 0 ? ' — ' + modulePrice(module) : '')));
      if (sum > 0) lines.push('Предварительно: ' + estimate(sum, minimum));
      lines.push('', 'Давайте обсудим?');
      return lines.join('\n');
    }

    function renderResult() {
      const ids = recommendations();
      if (!picked) picked = new Set(ids);
      const base = baseChoice();
      const hasCourses = questions.some((question, index) => question.courses && answers[index] !== 2);
      const result = node('div', 'gz-quiz-result');
      result.appendChild(node('h3', 'gz-quiz-question', ids.length ? 'Что я рекомендую' : hasCourses ? 'Лендинг и будущие курсы' : 'Начнём с лендинга'));
      result.appendChild(node('p', '', ids.length ? texts.intro : 'Остальное можно добавить позже, когда появится потребность.'));
      const baseBlock = node('div', 'gz-quiz-base');
      const baseInfo = node('div', 'gz-quiz-base-info');
      baseInfo.append(
        node('span', 'gz-quiz-base-label', 'Основа'),
        node('b', '', baseLabels[base]),
        node('small', '', 'Лендинг, юридические страницы, аналитика и подключение домена и хостинга.'),
      );
      baseBlock.append(baseInfo, node('span', 'gz-quiz-base-price', estimate(base === 'concept' ? prices.concept : prices.scratch, base === 'concept')));
      result.appendChild(baseBlock);
      const list = node('div', 'gz-quiz-modules');
      const totalLine = node('p', 'gz-quiz-total');
      const refresh = () => {
        list.querySelectorAll('input').forEach((input) => { input.checked = picked.has(input.value); });
        const { sum, minimum } = total(base, picked);
        totalLine.textContent = sum > 0 ? 'Предварительно: ' + estimate(sum, minimum) : '';
      };
      modules.filter((module) => ids.includes(module.id)).forEach((module) => {
        const label = node('label', 'gz-quiz-module');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.name = 'gz-quiz-module';
        input.value = module.id;
        input.checked = picked.has(module.id);
        input.addEventListener('change', () => {
          if (input.checked) deps.include(picked, module.id);
          else {
            picked.delete(module.id);
            deps.dropOrphans(picked);
          }
          refresh();
        });
        label.append(input, node('span', '', moduleLabel(module)), node('b', '', modulePrice(module)));
        list.appendChild(label);
      });
      if (ids.length) result.appendChild(list);
      const reasons = questions.map((question, index) => whyText(chosen(question, index))).filter(Boolean);
      if (reasons.length) {
        const why = node('div', 'gz-quiz-why');
        why.appendChild(node('h4', '', 'Почему так'));
        reasons.forEach((reason) => {
          const paragraph = node('p');
          reason.split(/\[([^\]]+)\]/g).forEach((part, index) => {
            paragraph.appendChild(index % 2 ? action(part, 'gz-quiz-text-link', (event) => options.link?.(context, event.currentTarget)) : document.createTextNode(part));
          });
          why.appendChild(paragraph);
        });
        result.appendChild(why);
      }
      refresh();
      result.appendChild(totalLine);
      result.appendChild(node('p', 'gz-quiz-cost-note', prices.annual > 0 ? '+ домен и хостинг — около ' + money(prices.annual) + ' в год' : 'Домен и хостинг оплачиваются отдельно.'));
      const context = {
        base,
        picked,
        dialog,
        action,
        discuss,
        message: () => message(base),
        edit: () => {
          step = 0;
          render();
        },
        restart: () => {
          step = 0;
          answers.length = 0;
          picked = null;
          render();
        },
      };
      const actions = node('div', 'gz-quiz-actions');
      actions.append(...options.actions(context));
      result.appendChild(actions);
      content.appendChild(result);
      const names = modules.filter((module) => ids.includes(module.id)).map((module) => module.label).join(', ');
      status.textContent = ids.length ? 'Результат: рекомендую ' + names : hasCourses ? 'Результат: лендинг и будущие курсы' : 'Результат: начнём с лендинга';
    }

    function render() {
      controls.hidden = step >= questions.length;
      back.disabled = step < 1;
      next.disabled = !Number.isInteger(answers[step]);
      updateProgress();
      content.replaceChildren();
      if (step < questions.length) renderQuestion();
      else renderResult();
      focus();
    }

    return { render };
  }

  window.GdpsyQuiz = { questions, baseLabels, money, estimate, dependencies, create };
})();
