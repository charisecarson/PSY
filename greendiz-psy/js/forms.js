(function () {
  'use strict';
  const pending = new WeakSet();
  window.GdpsyForms = {
    async submit(form, status, { announceSuccess = true } = {}) {
      if (pending.has(form)) return { success: false, pending: true };
      const data = new FormData(form);
      const submit = form.querySelector('[type="submit"]');
      pending.add(form);
      submit.disabled = true;
      form.setAttribute('aria-busy', 'true');
      status.textContent = 'Отправляю…';
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 20000);
      try {
        const response = await fetch(window.GdpsyFormConfig.url, {
          method: 'POST', body: data, credentials: 'same-origin', signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        const result = await response.json();
        if (!response.ok || result.success !== true) throw new Error(result.data?.message || 'Не удалось отправить форму. Попробуйте позже.');
        status.textContent = announceSuccess ? result.data.message : '';
        return { success: true };
      } catch (error) {
        status.textContent = error.name === 'AbortError'
          ? 'Ответ задерживается. Текст сохранён в форме — попробуйте отправить ещё раз.'
          : error instanceof TypeError || error instanceof SyntaxError
            ? 'Не удалось получить ответ. Проверьте соединение и повторите отправку.'
            : error.message;
        return { success: false };
      } finally {
        window.clearTimeout(timeout);
        submit.disabled = false;
        form.removeAttribute('aria-busy');
        pending.delete(form);
      }
    },
  };
})();
