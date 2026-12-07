(function () {
  'use strict';
  const tariffOrder = ['mini', 'medium', 'pro'];
  const addOrder = ['page', 'toolkit', 'autopost'];
  const addCopy = {
    autopost: { phrase: 'автопубликацию анонсов', note: 'Анонсы новых статей уходят в Telegram, VK и MAX.', from: 2 },
    toolkit: { phrase: 'дополнительные интерактивы сверх включённых в тариф', note: 'Сверх 1–3 интерактивов, которые входят в Medium. От пяти дополнительных — скидка.', proNote: 'Из каталога или новые под ваш запрос. От пяти дополнительных — скидка.', from: 2 },
    page: { phrase: 'страницу курса', note: 'Если страница больше небольшой: мини-лендинг с программой, датами и заявкой.', from: 1 },
  };
  const questions = [
    {
      q: 'Что сейчас для вас важнее всего?',
      short: 'Приоритет',
      impact: 'Этот ответ задаёт минимальный тариф. Остальные ответы могут поднять его: например, блог и интерактивы входят только в Medium. Если выбрать «Потратить меньше», основным советом будет Mini, а то, что в него не входит, я покажу отдельно.',
      answers: [
        { text: 'Чтобы было куда отправить клиента: кто я, чем помогаю, цены, как записаться', say: 'Мне нужно, чтобы было куда отправить клиента по ссылке: кто я, чем помогаю, цены и как записаться.', level: 1, why: 'вам нужна одна ссылка для клиента: кто вы, чем помогаете, цены и запись.' },
        { text: 'Чтобы меня находили в поиске и в ответах нейросетей', say: 'Хочу, чтобы меня находили в поиске и в ответах нейросетей.', level: 2, why: 'вы хотите, чтобы вас находили: в Medium есть блог и основы SEO и GEO.' },
        { text: 'Нужно что-то своё: особая структура или новая механика', say: 'Мне нужно что-то своё: особая структура или новая механика.', level: 3, why: 'вам нужен индивидуальный состав: это задачи тарифа Pro.' },
        { text: 'Потратить меньше: начать с главного, остальное добавить позже', say: 'Мне важно потратить меньше: начать с главного, остальное добавить позже.', level: 1, budget: true, why: 'вам важно потратить меньше: Mini — самый доступный тариф, а при переходе на Medium без смены дизайна оплачиваются только новые функции.' },
        { text: 'Пока не знаю', say: 'Пока не знаю, что именно мне нужно.', level: 1 },
      ],
    },
    {
      q: 'Пишете ли вы посты или статьи?',
      short: 'Канал или соцсети',
      impact: 'Блог — это раздел со статьями на сайте. Он входит в Medium вместе с пятью стартовыми статьями. Если ведёте канал или соцсети, анонс новой статьи можно отправлять в подключённые каналы автопубликацией. В Mini блога нет, его можно добавить позже переходом на Medium.',
      answers: [
        { text: 'Да, веду канал или соцсети', say: 'Пишу посты или статьи, веду канал или соцсети.', level: 2, adds: ['autopost'], why: 'вы ведёте канал: в Medium есть блог, а анонсы можно отправлять в каналы автопубликацией.' },
        { text: 'Хочу начать', say: 'Хочу начать писать посты или статьи.', level: 2, soft: true, why: 'вы хотите начать писать: блог входит в Medium.' },
        { text: 'Нет, это не моё', say: 'Посты и статьи не пишу.', level: 1, why: 'блог пока не нужен: его можно добавить позже, перейдя на Medium.' },
      ],
    },
    {
      q: 'Даёте ли вы клиентам упражнения или опросники между сессиями?',
      short: 'Материалы',
      impact: 'Интерактивные тесты, упражнения и практики можно разместить прямо на сайте. В Medium входят 1–3 интерактива из каталога, сверх них — отдельно, от пяти со скидкой. В Mini интерактивов нет.',
      answers: [
        { text: 'Да, один-два: тест или упражнение', say: 'Даю клиентам упражнения или опросники между сессиями, хочу один-два на сайте.', level: 2, why: 'в Medium входят 1–3 интерактива из каталога.' },
        { text: 'Да, хочу собрать подборку', say: 'Даю клиентам упражнения или опросники между сессиями, хочу собрать на сайте целую подборку.', level: 2, adds: ['toolkit'], why: 'в Medium входят 1–3 интерактива, остальные оплачиваются отдельно; от пяти — со скидкой.' },
        { text: 'Нет, пока не даю', say: 'Упражнения и опросники между сессиями пока не даю.', level: 1, why: 'интерактивы вам пока не нужны, их можно добавить позже.' },
      ],
    },
    {
      q: 'Как клиенты записываются к вам сейчас?',
      short: 'Запись на сессии',
      impact: 'Этот ответ не меняет тариф: он попадёт в ваше сообщение, когда вы решите обсудить сайт. Если у вас уже есть сервис записи, на сайте будет кнопка, которая ведёт в него; в Medium можно подключить и виджет сервиса. Сторонние сервисы оплачиваются отдельно.',
      answers: [
        { text: 'Через сервис записи', say: 'Клиенты записываются ко мне через сервис записи.', level: 1 },
        { text: 'Пишут в мессенджер, мы подбираем день и время', say: 'Клиенты пишут мне в мессенджер, и мы вместе подбираем день и время.', level: 1 },
        { text: 'Я только начинаю практику', say: 'Я только начинаю практику.', level: 1 },
      ],
    },
    {
      q: 'Проводите ли вы группы, курсы или интенсивы?',
      short: 'Курсы',
      impact: 'Для живых групп и интенсивов понадобится страница курса: программа, даты и заявка. В Medium входят до двух дополнительных страниц небольшого объёма. Закрытый доступ к урокам с личным кабинетом — отдельная разработка в тарифе Pro. Если курсов нет, ничего не добавится.',
      answers: [
        { text: 'Да, живые группы или интенсивы', say: 'Провожу живые группы или интенсивы.', level: 2, adds: ['page'], why: 'в Medium есть до двух дополнительных страниц, на них можно описать программу и принимать заявки.' },
        { text: 'Да, уроки в записи с доступом после оплаты', say: 'Есть курс: уроки в записи с доступом после оплаты.', level: 3, why: 'доступ к урокам после оплаты — отдельная разработка в Pro. Готового модуля пока нет, обсудим вместе.' },
        { text: 'Пока только планирую', say: 'Курсы пока только планирую.', level: 2, soft: true, why: 'в Medium есть до двух дополнительных страниц, на одной из них можно описать будущую программу.' },
        { text: 'Нет, и не планирую', say: 'Групп и курсов у меня нет, и я их не планирую.', level: 1, why: 'страницы курса вам не нужны.' },
      ],
    },
  ];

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
    const tariffs = config.tariffs || {};
    const adds = config.adds || {};
    const content = dialog.querySelector('#gz-quiz-content');
    const controls = dialog.querySelector('#gz-quiz-controls');
    const hint = dialog.querySelector('#gz-quiz-hint');
    const hintText = dialog.querySelector('#gz-quiz-hint-text');
    const back = dialog.querySelector('#gz-quiz-back');
    const next = dialog.querySelector('#gz-quiz-next');
    const status = dialog.querySelector('#gz-quiz-status');
    const progress = dialog.querySelector('.gz-quiz-progress');
    const title = dialog.querySelector('#gz-quiz-title');
    const eyebrow = dialog.querySelector('.gz-quiz-eyebrow');
    const defaultEyebrow = eyebrow?.textContent || '';
    const defaultTitle = [...(title?.children || [])].map((part) => part.textContent);
    let step = 0;
    const answers = [];
    let hintOpen = false;
    let progressFrame = null;

    const chosen = (question, index) => question.answers[answers[index]];
    const discuss = options.discuss || ((text, opener) => {
      root.querySelector('#gz-contact')?.dispatchEvent(new CustomEvent('gz:contact-preset', { detail: { message: text } }));
      root.dispatchEvent(new CustomEvent('gz:open-dialog', { detail: { id: 'gz-contact-dialog', opener } }));
    });

    const levelOf = (key) => tariffOrder.indexOf(key) + 1;
    const reasonsFor = (picks, level) => picks.filter((answer) => answer.why && answer.level === level);

    function evaluate() {
      let level = 1;
      let firm = 1;
      let budget = false;
      const picked = new Set();
      const picks = questions.map(chosen).filter(Boolean);
      picks.forEach((answer) => {
        level = Math.max(level, answer.level);
        if (!answer.soft) firm = Math.max(firm, answer.level);
        if (answer.budget) budget = true;
        (answer.adds || []).forEach((id) => picked.add(id));
      });
      const soft = level === 2 && firm < 2;
      let primary = tariffOrder[level - 1];
      let second = '';
      let kind = '';
      if (budget) {
        primary = 'mini';
        if (level > 1) {
          second = tariffOrder[level - 1];
          kind = 'budget';
        }
      } else if (soft) {
        second = 'mini';
        kind = 'soft';
      }
      const primaryLevel = levelOf(primary);
      const reasons = {
        primary: reasonsFor(picks, primaryLevel),
        second: second ? reasonsFor(picks, levelOf(second)) : [],
      };
      if (budget) reasons.primary = picks.filter((answer) => answer.budget);
      if (kind === 'budget') reasons.second = picks.filter((answer) => answer.why && answer.level === level && !answer.budget);
      if (kind === 'soft') reasons.second = [];
      if (!reasons.primary.length) reasons.primary = [{ why: 'по вашим ответам достаточно основы: страницы-визитки с самым главным.' }];
      const ids = addOrder.filter((id) => picked.has(id) && adds[id]);
      return {
        key: primary,
        second,
        kind,
        reasons,
        adds: (key) => ids.filter((id) => addCopy[id].from <= levelOf(key)),
      };
    }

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
    hint.querySelector('summary').addEventListener('click', () => {
      hintOpen = !hintOpen;
    });
    root.addEventListener('gz:dialog-prepare', (event) => {
      if (event.target === dialog) render();
    });
    root.addEventListener('gz:dialog-open', (event) => {
      if (event.target === dialog) focus();
    });

    function setTitle(parts) {
      [...(title?.children || [])].forEach((part, index) => {
        part.textContent = parts[index] || '';
      });
      title?.classList.toggle('gz-quiz-title-inline', parts !== defaultTitle);
    }

    function focus() {
      if (!dialog.open) return;
      const heading = content.querySelector('h3') || title;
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
      if (eyebrow) eyebrow.textContent = 'Вопрос ' + (step + 1) + ' из ' + questions.length;
      content.appendChild(heading);
      const list = node('div', 'gz-quiz-answers');
      list.setAttribute('role', 'radiogroup');
      list.setAttribute('aria-labelledby', heading.id);
      question.answers.forEach((answer, index) => {
        const label = node('label', 'gz-quiz-answer');
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'gz-quiz-answer';
        input.value = String(index);
        input.checked = answers[step] === index;
        input.addEventListener('change', () => {
          if (!input.checked) return;
          answers[step] = index;
          next.disabled = false;
        });
        label.append(input, node('span', '', answer.text));
        list.appendChild(label);
      });
      content.appendChild(list);
      hintText.textContent = question.impact;
      hint.open = hintOpen;
      hint.dispatchEvent(new Event('gz-details-reset'));
      hint.hidden = false;
      status.textContent = 'Вопрос ' + (step + 1) + ' из ' + questions.length + ': ' + question.short;
    }

    function message(key) {
      const result = evaluate();
      const tariff = tariffs[key];
      const story = questions.map((question, index) => chosen(question, index)?.say).filter(Boolean).join(' ');
      const lines = [tariff.preset, '', story];
      if (key !== result.key) lines.push('', 'По итогам подбора мне также подходил бы тариф ' + tariffs[result.key].badge + '.');
      else if (result.second) lines.push('', 'Рассматриваю также тариф ' + tariffs[result.second].badge + '.');
      const list = result.adds(key);
      if (list.length) {
        lines.push('', key === 'pro' ? 'Хочу включить в проект:' : 'Хочу обсудить также:');
        list.forEach((id) => lines.push('• ' + addCopy[id].phrase));
      }
      lines.push('', 'Давайте обсудим!');
      return lines.join('\n');
    }

    function reasonList(items) {
      const list = node('ul', 'gz-quiz-why');
      items.forEach((answer) => list.appendChild(node('li', '', answer.why.charAt(0).toUpperCase() + answer.why.slice(1))));
      return list;
    }

    function tariffCard(key, role, opener) {
      const tariff = tariffs[key];
      const card = node('section', 'gz-quiz-tariff gz-quiz-tariff--' + role);
      card.dataset.tariff = key;
      const head = node('div', 'gz-quiz-tariff-head');
      head.appendChild(node('span', 'gz-quiz-tariff-badge', tariff.badge));
      if (role === 'main') head.appendChild(node('span', 'gz-quiz-tariff-flag', 'Рекомендую'));
      card.appendChild(head);
      card.appendChild(node(role === 'main' ? 'h3' : 'h4', 'gz-quiz-tariff-name', tariff.title));
      if (tariff.price) card.appendChild(node('b', 'gz-quiz-tariff-price', tariff.price));
      if (role === 'main') {
        if (tariff.lead) card.appendChild(node('p', 'gz-quiz-tariff-lead', tariff.lead));
        if ((tariff.items || []).length) {
          const more = node('details', 'gz-quiz-tariff-more');
          const summary = node('summary', '', 'Что входит в тариф');
          summary.appendChild(node('span', 'gz-quiz-tariff-chevron'));
          const list = node('ul', 'gz-quiz-tariff-items');
          tariff.items.forEach((item) => list.appendChild(node('li', '', item)));
          more.append(summary, list);
          card.appendChild(more);
        }
      }
      if (opener) card.appendChild(opener);
      return card;
    }

    function discussButton(key, className) {
      return action('Обсудить ' + tariffs[key].badge, className, (event) => discuss(message(key), event.currentTarget));
    }

    function renderResult() {
      const result = evaluate();
      const tariff = tariffs[result.key];
      const view = node('div', 'gz-quiz-result');
      if (eyebrow) eyebrow.textContent = 'Итог';
      setTitle(['Что я', 'рекомендую']);

      view.appendChild(tariffCard(result.key, 'main', discussButton(result.key, 'gz-primary gz-button gz-button--white')));

      const why = node('section', 'gz-quiz-reason');
      why.appendChild(node('h4', 'gz-quiz-subhead', 'Почему так'));
      why.appendChild(reasonList(result.reasons.primary));
      view.appendChild(why);

      if (result.second) {
        const second = tariffs[result.second];
        const intro = {
          budget: result.second === 'pro'
            ? 'Часть ваших задач в Mini не входит: их делают в тарифе Pro. Начать можно с Mini и обсудить Pro отдельно.'
            : 'Часть ваших ответов выходит за рамки Mini. Можно начать с Mini и перейти на Medium позже: дизайн не меняется, оплачиваются только новые функции.',
          soft: 'Если эти возможности пока не нужны, можно начать с Mini и перейти на Medium позже: дизайн не меняется, оплачиваются только новые функции.',
        }[result.kind];
        const block = node('div', 'gz-quiz-second');
        block.appendChild(node('h4', 'gz-quiz-subhead', result.kind === 'soft' ? 'Можно скромнее' : 'Если понадобится больше'));
        const card = tariffCard(result.second, 'second', discussButton(result.second, 'gz-inline-button gz-text-action'));
        const opener = card.lastElementChild;
        card.insertBefore(node('p', 'gz-quiz-second-intro', intro), opener);
        if (result.reasons.second.length) card.insertBefore(reasonList(result.reasons.second), opener);
        block.appendChild(card);
        view.appendChild(block);
      }

      const extra = result.adds(result.key);
      if (extra.length) {
        const pro = result.key === 'pro';
        view.appendChild(node('h4', 'gz-quiz-subhead', pro ? 'Можно включить в проект' : 'Отдельно, сверх тарифа'));
        if (pro) view.appendChild(node('p', 'gz-quiz-adds-intro', 'Стоимость Pro зависит от состава проекта: что включим, то и посчитаем. Цены ниже — ориентир.'));
        const list = node('div', 'gz-quiz-adds');
        extra.forEach((id) => {
          const row = node('div', 'gz-quiz-add');
          row.append(node('span', 'gz-quiz-add-title', adds[id].label));
          if (adds[id].price) row.appendChild(node('b', 'gz-quiz-add-price', adds[id].price));
          row.appendChild(node('p', 'gz-quiz-add-note', (pro && addCopy[id].proNote) || addCopy[id].note));
          list.appendChild(row);
        });
        view.appendChild(list);
      }

      const tariffsHere = root.querySelector('#gz-tariffs');
      if (tariffsHere || config.priceUrl) {
        const link = node('a', 'gz-inline-link gz-text-action', 'Посмотреть состав тарифов');
        if (tariffsHere) {
          link.href = '#gz-tariffs';
          link.addEventListener('click', (event) => {
            event.preventDefault();
            dialog.close();
            tariffsHere.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
        } else {
          link.href = config.priceUrl + '#gz-tariffs';
        }
        view.appendChild(link);
      }
      view.appendChild(node('p', 'gz-footnote', (config.annual ? 'Домен и хостинг — около ' + config.annual + ' в год, на ваше имя. ' : 'Домен и хостинг оплачиваются отдельно. ') + 'Сторонние сервисы оплачиваются отдельно. Предоплата 50%.'));

      const actions = node('div', 'gz-quiz-actions');
      const context = {
        dialog,
        action,
        discuss,
        message,
        edit: () => {
          step = 0;
          render();
        },
        restart: () => {
          step = 0;
          answers.length = 0;
          render();
        },
      };
      actions.append(...options.actions(context));
      view.appendChild(actions);
      content.appendChild(view);
      status.textContent = 'Результат: рекомендую тариф ' + tariff.badge + (result.second ? ', дополнительно ' + tariffs[result.second].badge : '');
    }

    function render() {
      controls.hidden = step >= questions.length;
      hint.hidden = true;
      back.disabled = step < 1;
      next.disabled = !Number.isInteger(answers[step]);
      updateProgress();
      content.replaceChildren();
      if (eyebrow) eyebrow.textContent = defaultEyebrow;
      setTitle(defaultTitle);
      if (step < questions.length) renderQuestion();
      else renderResult();
      focus();
    }

    return { render };
  }

  window.GdpsyQuiz = { questions, create };
})();
