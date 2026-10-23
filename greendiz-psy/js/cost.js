(function () {
  'use strict';
  const root = document.getElementById('greendiz-design-study');
  if (!root) return;
  const plan = root.querySelector('#gz-plan');
  if (!plan) return;
  const baseInputs = Array.from(root.querySelectorAll('input[name="gz-base"]'));
  const moduleInputs = Array.from(root.querySelectorAll('[data-gz-module]'));
  const formatter = new Intl.NumberFormat('ru-RU');
  const money = (value) => value > 0 ? formatter.format(value) + ' ₽' : '';
  const modules = moduleInputs.map((input) => ({
    id: input.dataset.gzModule,
    label: input.dataset.label,
    price: Math.max(0, Number(input.dataset.cost) || 0),
    counted: input.type === 'number',
    minimum: input.dataset.minimum === 'true',
    requires: (input.dataset.requires || '').split(',').filter(Boolean),
    exclusive: input.dataset.exclusive || '',
    input,
  }));
  const baseName = root.querySelector('#gz-base-name');
  const basePrice = root.querySelector('#gz-base-price');
  const baseNote = root.querySelector('#gz-plan-base-note');
  const selectedLines = root.querySelector('#gz-plan-modules');
  const planSum = root.querySelector('#gz-plan-sum');
  const planEmpty = root.querySelector('#gz-plan-empty');
  const planSummary = root.querySelector('#gz-plan-summary');
  const planReset = root.querySelector('#gz-plan-reset');
  const contact = root.querySelector('#gz-contact');
  const defaultContactMessage = contact.querySelector('#gz-message').defaultValue;
  const mini = root.querySelector('#gz-mini-plan');
  const miniSum = root.querySelector('#gz-mini-sum');
  let miniDismissed = false;
  let planVisible = false;
  let miniFrame = null;
  const quantity = (module) => module.counted
    ? Math.max(0, Math.min(Number(module.input.max) || 99, Math.floor(Number(module.input.value) || 0)))
    : Number(module.input.checked);
  const setQuantity = (module, count) => {
    if (module.counted) module.input.value = String(Math.max(0, Math.min(Number(module.input.max) || 99, count)));
    else module.input.checked = count > 0;
  };
  const selectModules = (selection) => modules.forEach((module) => {
    const selected = selection.has(module.id);
    if (selected !== (quantity(module) > 0)) setQuantity(module, selected ? 1 : 0);
  });
  const selectedModules = () => modules.filter((module) => quantity(module) > 0);
  const moduleLabel = (module, count = quantity(module)) => module.label + (module.counted ? ': ' + count + ' шт.' : '');
  const estimate = (value, minimum) => value > 0 ? (minimum ? 'от ' : '') + money(value) : '';
  const modulePrice = (module, count = quantity(module)) => estimate(module.price * count, module.minimum);
  const minimumTotal = () => conceptSelected() || selectedModules().some((module) => module.minimum);
  const totalLabel = () => estimate(totalPrice(), minimumTotal());
  const hasBase = () => baseInputs.some((input) => input.checked);
  const conceptSelected = () => baseInputs.find((input) => input.checked)?.value === 'concept';
  const baseLabel = () => conceptSelected() ? 'Лендинг на основе концепта' : 'Лендинг под ключ';
  const previewBasePrice = () => {
    const base = Number(plan.dataset.base) || 0;
    const concept = Number(plan.dataset.concept) || 0;
    return conceptSelected() ? concept : base;
  };
  const currentBasePrice = () => hasBase() ? previewBasePrice() : 0;
  const totalPrice = () => currentBasePrice() + selectedModules().reduce((sum, module) => sum + module.price * quantity(module), 0);
  function ensureBase() {
    if (!hasBase()) baseInputs.find((input) => input.value === 'scratch').checked = true;
  }
  function includeParents(selection, id) {
    const module = modules.find((item) => item.id === id);
    if (!module || selection.has(id)) return;
    if (module.exclusive) {
      modules.forEach((item) => {
        if (item.id !== id && item.exclusive === module.exclusive) selection.delete(item.id);
      });
    }
    selection.add(id);
    module.requires.forEach((parent) => includeParents(selection, parent));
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
  function applyDependencies() {
    const selected = new Set(selectedModules().map((module) => module.id));
    modules.forEach((module) => {
      if (selected.has(module.id) && module.exclusive) {
        modules.forEach((item) => {
          if (item.id !== module.id && item.exclusive === module.exclusive) selected.delete(item.id);
        });
      }
    });
    dropOrphans(selected);
    selectModules(selected);
  }
  function setContactPreset(text) {
    contact.dispatchEvent(new CustomEvent('gz:contact-preset', { detail: { message: text } }));
  }
  function updateMini() {
    miniFrame = null;
    const away = !hasBase() || miniDismissed || planVisible || Boolean(root.querySelector('dialog[open]')) || document.body.classList.contains('lock');
    mini.hidden = !hasBase();
    mini.classList.toggle('is-away', away);
    mini.inert = away;
    mini.setAttribute('aria-hidden', String(away));
    const cookie = document.getElementById('cookie');
    const offset = cookie && !cookie.hidden ? cookie.offsetHeight + 24 : 14;
    mini.style.setProperty('--gz-mini-bottom', offset + 'px');
  }
  function scheduleMini() {
    if (miniFrame === null) miniFrame = window.requestAnimationFrame(updateMini);
  }
  function scrollToPlan() {
    plan.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  root.querySelector('#gz-mini-go').addEventListener('click', scrollToPlan);
  root.querySelector('#gz-mini-close').addEventListener('click', () => {
    miniDismissed = true;
    updateMini();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      planVisible = entries[0].isIntersecting;
      updateMini();
    }, { threshold: 0.2 }).observe(plan);
  } else {
    const measurePlan = () => {
      const rect = plan.getBoundingClientRect();
      const visible = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
      planVisible = rect.height > 0 && visible / rect.height >= 0.2;
      scheduleMini();
    };
    window.addEventListener('scroll', measurePlan, { passive: true });
    window.addEventListener('resize', measurePlan);
    measurePlan();
  }
  if ('MutationObserver' in window) {
    const observer = new MutationObserver(scheduleMini);
    root.querySelectorAll('dialog').forEach((dialog) => observer.observe(dialog, { attributes: true, attributeFilter: ['open'] }));
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    const cookie = document.getElementById('cookie');
    if (cookie) observer.observe(cookie, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
  }
  window.addEventListener('resize', scheduleMini);
  window.addEventListener('pageshow', scheduleMini);
  document.addEventListener('gd:layout', scheduleMini);
  function renderPlan() {
    applyDependencies();
    if (selectedModules().length) ensureBase();
    const fromConcept = conceptSelected();
    planEmpty.hidden = hasBase();
    planSummary.hidden = !hasBase();
    if (planReset) planReset.hidden = !hasBase();
    root.querySelectorAll('#gz-cost .gz-module').forEach((card) => {
      const selected = selectedModules().some((module) => card.contains(module.input));
      card.classList.toggle('is-on', selected || Boolean(card.querySelector('input[name="gz-base"]:checked')));
    });
    baseName.textContent = baseLabel();
    basePrice.textContent = estimate(currentBasePrice(), fromConcept);
    baseNote.textContent = fromConcept
      ? 'Адаптация текстов и фото, до трёх информационных блоков. Механики концепта сохраняются.'
      : 'Индивидуальная разработка лендинга';
    selectedLines.replaceChildren();
    if (!selectedModules().length) {
      const empty = document.createElement('p');
      empty.className = 'gz-footnote';
      empty.textContent = 'Дополнительные модули не выбраны';
      selectedLines.appendChild(empty);
    }
    selectedModules().forEach((module) => {
      const line = document.createElement('div');
      line.className = 'gz-plan-line';
      const label = document.createElement('span');
      label.textContent = moduleLabel(module);
      const price = document.createElement('b');
      price.textContent = modulePrice(module);
      if (module.requires.length) {
        line.classList.add('gz-plan-line--sub');
        const dependency = document.createElement('small');
        dependency.className = 'gz-plan-dependency';
        dependency.textContent = 'К модулю «' + module.requires.map((id) => modules.find((item) => item.id === id)?.label).filter(Boolean).join('», «') + '»';
        label.appendChild(dependency);
      }
      if (selectedModules().some((item) => item.requires.includes(module.id))) {
        line.classList.add('gz-plan-line--parent');
      }
      line.append(label, price);
      selectedLines.appendChild(line);
    });
    planSum.textContent = totalLabel();
    miniSum.textContent = totalLabel();
    setContactPreset(hasBase() ? planMessage() : defaultContactMessage);
    updateMini();
  }
  function chooseBase(value) {
    baseInputs.forEach((input) => {
      input.checked = input.value === value;
    });
    miniDismissed = false;
    renderPlan();
  }
  function addModules(ids) {
    const selected = new Set(selectedModules().map((module) => module.id));
    ids.forEach((id) => includeParents(selected, id));
    selectModules(selected);
    ensureBase();
    miniDismissed = false;
    renderPlan();
  }
  baseInputs.forEach((input) => input.addEventListener('change', () => {
    if (input.checked) {
      chooseBase(input.value);
      return;
    }
    modules.forEach((module) => setQuantity(module, 0));
    miniDismissed = false;
    renderPlan();
  }));
  planReset?.addEventListener('click', () => {
    baseInputs.forEach((input) => { input.checked = false; });
    modules.forEach((module) => setQuantity(module, 0));
    miniDismissed = false;
    renderPlan();
    baseInputs[0]?.focus();
  });
  function changeModule(module) {
    setQuantity(module, quantity(module));
    if (quantity(module) > 0) {
      const selected = new Set(selectedModules().map((item) => item.id).filter((id) => id !== module.id));
      includeParents(selected, module.id);
      selectModules(selected);
      ensureBase();
    }
    miniDismissed = false;
    renderPlan();
  }
  modules.forEach((module) => {
    module.input.addEventListener('change', () => changeModule(module));
    if (module.counted) module.input.addEventListener('input', () => {
      miniDismissed = false;
      renderPlan();
    });
  });
  root.querySelectorAll('[data-quantity-step]').forEach((button) => {
    button.addEventListener('click', () => {
      const module = modules.find((item) => item.id === button.dataset.quantityTarget);
      if (!module) return;
      setQuantity(module, quantity(module) + Number(button.dataset.quantityStep));
      changeModule(module);
    });
  });
  root
    .querySelectorAll('[data-choose-base]')
    .forEach((link) => link.addEventListener('click', () => chooseBase(link.dataset.chooseBase)));
  function closeDialog(dialog) {
    if (dialog?.open) dialog.close();
  }
  function openDialog(id, opener = document.activeElement) {
    root.dispatchEvent(new CustomEvent('gz:open-dialog', { detail: { id, opener } }));
  }
  root.addEventListener('gz:dialog-prepare', (event) => {
    if (event.target.id === 'gz-quiz') renderQuiz();
  });
  root.addEventListener('gz:dialog-open', (event) => {
    if (event.target.id === 'gz-quiz') focusQuiz();
  });
  root.querySelectorAll('[data-add-modules]').forEach((button) =>
    button.addEventListener('click', () => {
      addModules(button.dataset.addModules.split(','));
      closeDialog(button.closest('dialog'));
      plan.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }),
  );
  function goToContact(text, opener) {
    setContactPreset(text);
    openDialog('gz-contact-dialog', opener);
  }
  function planMessage() {
    const lines = ['Здравствуйте, Анастасия!', 'Вот что у меня получилось в калькуляторе:', ''];
    if (hasBase()) {
      lines.push('Основа: ' + baseLabel() + (currentBasePrice() > 0 ? ' — ' + estimate(currentBasePrice(), conceptSelected()) : ''));
    } else {
      lines.push('Помогите выбрать основу и состав сайта.');
    }
    selectedModules().forEach((module) => lines.push(moduleLabel(module) + (module.price > 0 ? ' — ' + modulePrice(module) : '')));
    if (hasBase() && totalPrice() > 0) lines.push('', 'Предварительно: ' + totalLabel());
    else if (selectedModules().length && totalPrice() > 0) lines.push('', 'Дополнительные возможности: ' + totalLabel());
    if (selectedModules().some((module) => module.id === 'pages' || module.id === 'toolkit')) {
      lines.push('Для страниц и интерактивов указана минимальная стоимость. Организация каталога и PWA оцениваются отдельно.');
    }
    if (modules.some((module) => module.id === 'toolkit' && quantity(module) >= 5)) lines.push('Скидка за пять и более дополнительных интерактивов не учтена; условия согласуем при подборе.');
    lines.push('Давайте обсудим!');
    return lines.join('\n');
  }
  root.querySelector('#gz-plan-discuss').addEventListener('click', (event) => goToContact(planMessage(), event.currentTarget));
  root
    .querySelector('[data-interaction-discuss]')
    ?.addEventListener('click', (event) =>
      goToContact('Здравствуйте, Анастасия! Хочу обсудить интерактивную механику для моего сайта.', event.currentTarget),
    );
  const questions = [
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
        { text: 'Да: упражнения, тесты, практики', summary: 'да: упражнения, тесты, практики', mods: ['toolkit'], why: 'Можно добавить готовый интерактив под задачи вашей практики. В рекомендации включён один дополнительный инструмент по минимальной цене. Количество можно изменить в калькуляторе; организация каталога и PWA оцениваются отдельно.' },
        { text: 'Хотелось бы собрать их в одном месте', summary: 'хочу собрать в одном месте', mods: ['toolkit'], why: 'В рекомендации включён один дополнительный инструмент по минимальной цене. Количество можно изменить в калькуляторе. Организацию отдельного каталога согласуем дополнительно.' },
        { text: 'Нет', summary: 'нет', mods: [] },
      ],
    },
    {
      q: 'Проводите ли вы группы, курсы или интенсивы?',
      short: 'Курсы',
      courses: true,
      answers: [
        { text: 'Да, уже провожу', summary: 'уже провожу', mods: [], why: 'Модуль продажи курсов и доступа к урокам пока не разработан. [Напишите], какие возможности нужны вашей программе: изучаю спрос и собираю пожелания.' },
        { text: 'Планирую', summary: 'планирую', mods: [], why: 'Модуль продажи курсов и доступа к урокам пока не разработан. [Напишите], какие возможности нужны вашей программе: изучаю спрос и собираю пожелания.' },
        { text: 'Нет', summary: 'нет', mods: [] },
      ],
    },
  ];
  let quizStep = 0;
  const quizAnswers = [];
  let quizPicked = null;
  const quizContent = root.querySelector('#gz-quiz-content');
  const quizControls = root.querySelector('#gz-quiz-controls');
  const quizBack = root.querySelector('#gz-quiz-back');
  const quizNext = root.querySelector('#gz-quiz-next');
  quizBack.addEventListener('click', () => {
    if (quizStep < 1 || quizStep >= questions.length) return;
    quizStep -= 1;
    renderQuiz();
  });
  quizNext.addEventListener('click', () => {
    if (quizStep >= questions.length || !Number.isInteger(quizAnswers[quizStep])) return;
    quizStep += 1;
    renderQuiz();
  });
  const quizStatus = root.querySelector('#gz-quiz-status');
  const quizProgress = root.querySelector('#gz-quiz .gz-quiz-progress');
  let quizProgressFrame = null;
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
  function recommendations() {
    const ids = new Set();
    questions.forEach((question, index) => {
      const answer = question.answers[quizAnswers[index]];
      if (answer) answer.mods.forEach((id) => includeParents(ids, id));
    });
    return Array.from(ids);
  }
  function focusQuiz() {
    if (!root.querySelector('#gz-quiz').open) return;
    const heading = quizContent.querySelector('h3');
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function updateQuizProgress() {
    const complete = quizStep >= questions.length;
    const progress = complete ? 100 : ((quizStep + 0.5) / questions.length) * 100;
    quizProgress.setAttribute('aria-valuenow', String(progress));
    quizProgress.setAttribute('aria-valuetext', complete ? 'Подбор завершён' : 'Вопрос ' + (quizStep + 1) + ' из ' + questions.length);
    if (quizProgressFrame !== null) window.cancelAnimationFrame(quizProgressFrame);
    quizProgressFrame = window.requestAnimationFrame(() => {
      quizProgress.style.setProperty('--gz-quiz-progress', progress + '%');
      quizProgressFrame = null;
    });
  }
  function renderQuiz() {
    quizControls.hidden = quizStep >= questions.length;
    quizBack.disabled = quizStep < 1;
    quizNext.disabled = !Number.isInteger(quizAnswers[quizStep]);
    updateQuizProgress();
    quizContent.replaceChildren();
    if (quizStep < questions.length) {
      const question = questions[quizStep];
      const heading = node('h3', 'gz-quiz-question', question.q);
      heading.id = 'gz-quiz-question';
      quizContent.append(
        node('p', 'gz-quiz-step', 'Вопрос ' + (quizStep + 1) + ' из ' + questions.length),
        heading,
      );
      const answers = node('div', 'gz-quiz-answers');
      answers.setAttribute('role', 'radiogroup');
      answers.setAttribute('aria-labelledby', heading.id);
      question.answers.forEach((answer, index) => {
        const label = node('label', 'gz-survey-choice gz-quiz-answer');
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'gz-quiz-answer';
        input.value = String(index);
        input.checked = quizAnswers[quizStep] === index;
        input.addEventListener('change', () => {
          if (!input.checked) return;
          quizAnswers[quizStep] = index;
          quizPicked = null;
          quizNext.disabled = false;
        });
        label.append(input, node('span', '', answer.text));
        answers.appendChild(label);
      });
      quizContent.appendChild(answers);
      quizStatus.textContent = 'Вопрос ' + (quizStep + 1) + ' из ' + questions.length + ': ' + question.short;
      focusQuiz();
      return;
    }
    const ids = recommendations();
    if (!quizPicked) quizPicked = new Set(ids);
    const hasCourses = questions.some((question, index) => question.courses && quizAnswers[index] !== 2);
    const result = node('div', 'gz-quiz-result');
    result.appendChild(node('h3', 'gz-quiz-question', ids.length ? 'Что я рекомендую' : hasCourses ? 'Лендинг и будущие курсы' : 'Начнём с лендинга'));
    result.appendChild(node('p', '', ids.length ? 'Отметила подходящее по вашим ответам. Снимите лишнее — стоимость пересчитается. Это оценка рекомендуемого состава; при добавлении уже выбранные возможности сохранятся.' : 'Остальное можно добавить позже, когда появится потребность.'));
    const base = node('div', 'gz-quiz-base');
    const baseInfo = node('div', 'gz-quiz-base-info');
    baseInfo.append(
      node('span', 'gz-quiz-base-label', 'Основа'),
      node('b', '', baseLabel()),
      node('small', '', 'Лендинг, юридические страницы, аналитика и подключение домена и хостинга.'),
    );
    base.append(baseInfo, node('span', 'gz-quiz-base-price', estimate(previewBasePrice(), conceptSelected())));
    result.appendChild(base);
    const list = node('div', 'gz-quiz-modules');
    const resultTotal = node('p', 'gz-quiz-total');
    const refreshChoices = () => {
      list.querySelectorAll('input').forEach((input) => { input.checked = quizPicked.has(input.value); });
      const sum = previewBasePrice() + modules.filter((module) => quizPicked.has(module.id)).reduce((total, module) => total + module.price, 0);
      resultTotal.textContent = sum > 0 ? 'Предварительно: ' + estimate(sum, conceptSelected() || modules.some((module) => quizPicked.has(module.id) && module.minimum)) : '';
    };
    modules.filter((module) => ids.includes(module.id)).forEach((module) => {
      const label = node('label', 'gz-quiz-module');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.name = 'gz-quiz-module';
      input.value = module.id;
      input.checked = quizPicked.has(module.id);
      input.addEventListener('change', () => {
        if (input.checked) includeParents(quizPicked, module.id);
        else {
          quizPicked.delete(module.id);
          dropOrphans(quizPicked);
        }
        refreshChoices();
      });
      label.append(input, node('span', '', moduleLabel(module, 1)), node('b', '', modulePrice(module, 1)));
      list.appendChild(label);
    });
    if (ids.length) result.appendChild(list);
    const reasons = questions.map((question, index) => question.answers[quizAnswers[index]].why).filter(Boolean);
    if (reasons.length) {
      const why = node('div', 'gz-quiz-why');
      why.appendChild(node('h4', '', 'Почему так'));
      reasons.forEach((reason) => {
        const paragraph = node('p');
        reason.split(/\[([^\]]+)\]/g).forEach((part, index) => {
          paragraph.appendChild(index % 2 ? action(part, 'gz-quiz-text-link', () => openDialog('gz-course-survey')) : document.createTextNode(part));
        });
        why.appendChild(paragraph);
      });
      result.appendChild(why);
    }
    refreshChoices();
    result.appendChild(resultTotal);
    const annualCost = Number(plan.dataset.annual) || 0;
    result.appendChild(node('p', 'gz-quiz-cost-note', annualCost > 0 ? '+ домен и хостинг — около ' + money(annualCost) + ' в год' : 'Домен и хостинг оплачиваются отдельно.'));
    const actions = node('div', 'gz-quiz-actions');
    actions.appendChild(
      action('Добавить в состав сайта', 'gz-primary gz-button', () => {
        addModules(Array.from(quizPicked));
        closeDialog(root.querySelector('#gz-quiz'));
        plan.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }),
    );
    actions.appendChild(
      action('Обсудить с Анастасией', 'gz-inline-button gz-text-action', (event) => {
        const lines = ['Здравствуйте, Анастасия! Хочу обсудить результаты подбора на сайте.', '', 'О моей практике:'];
        questions.forEach((question, index) => lines.push('• ' + question.short + ': ' + question.answers[quizAnswers[index]].summary));
        lines.push('', 'Рекомендованный состав:', '• ' + baseLabel());
        const picked = modules.filter((module) => quizPicked.has(module.id));
        picked.forEach((module) => lines.push('• ' + moduleLabel(module, 1) + (module.price > 0 ? ' — ' + modulePrice(module, 1) : '')));
        const recommendationTotal = previewBasePrice() + picked.reduce((sum, module) => sum + module.price, 0);
        if (recommendationTotal > 0) lines.push('Предварительно: ' + estimate(recommendationTotal, conceptSelected() || picked.some((module) => module.minimum)));
        lines.push('', 'Давайте обсудим?');
        goToContact(lines.join('\n'), event.currentTarget);
      }),
    );
    actions.appendChild(
      action('Пройти ещё раз', 'gz-inline-button gz-text-action', () => {
        quizStep = 0;
        quizAnswers.length = 0;
        quizPicked = null;
        renderQuiz();
      }),
    );
    result.appendChild(actions);
    quizContent.appendChild(result);
    quizStatus.textContent = ids.length ? 'Результат: рекомендую ' + modules.filter((module) => ids.includes(module.id)).map((module) => module.label).join(', ') : hasCourses ? 'Результат: лендинг и будущие курсы' : 'Результат: начнём с лендинга';
    focusQuiz();
  }
  window.addEventListener('pageshow', () => {
    applyDependencies();
    renderPlan();
  });
  applyDependencies();
  renderPlan();
})();






