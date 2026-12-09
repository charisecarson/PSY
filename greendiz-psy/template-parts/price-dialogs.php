<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?>
    <dialog class="gz-dialog gz-detail-dialog" id="gz-module-courses" aria-labelledby="gz-courses-title" aria-describedby="gz-module-courses-lead">
      <div class="gz-dialog-head"><div><h2 id="gz-courses-title">Чтобы зарабатывать не только сессиями</h2></div><button class="gz-dialog-close gz-icon-action" type="button" data-close-dialog aria-label="Закрыть">×</button></div>
      <div class="gz-dialog-content">
        <p class="gz-detail-description" id="gz-module-courses-lead">Изучаю спрос на модуль для продажи программ и работы с участниками. Готового модуля пока нет; состав, стоимость и дата запуска не определены. Ваши ответы в опросе помогут выбрать полезные функции.</p>
        <div class="gz-detail-features"><section class="gz-detail-feature"><div class="gz-detail-feature-head"><h3>Материалы и уроки</h3></div><p>Можно предусмотреть видео, аудио и PDF, уроки по расписанию, задания и обратную связь.</p></section><section class="gz-detail-feature"><div class="gz-detail-feature-head"><h3>Личный кабинет</h3></div><p>Можно предусмотреть покупки и прогресс в одном месте, а также подписку на материалы.</p></section><section class="gz-detail-feature"><div class="gz-detail-feature-head"><h3>Повлиять на состав</h3></div><p>Можно рассказать о своей программе и пожеланиях, чтобы повлиять на состав будущего модуля.</p></section></div>
        <div class="gz-detail-followup"><button class="gz-primary gz-button" type="button" data-open-dialog="gz-course-survey">Рассказать о своих задачах</button></div>
      </div>
    </dialog>
    <?php get_template_part( 'template-parts/course-survey' ); ?>
    <dialog class="gz-dialog gz-detail-dialog" id="gz-module-cabinet" aria-labelledby="gz-cabinet-title" aria-describedby="gz-cabinet-lead">
      <div class="gz-dialog-head"><div><h2 id="gz-cabinet-title">Чтобы держать практику в порядке</h2></div><button class="gz-dialog-close gz-icon-action" type="button" data-close-dialog aria-label="Закрыть">×</button></div>
      <div class="gz-dialog-content">
        <p class="gz-detail-description" id="gz-cabinet-lead">Изучаю, какие привычные инструменты было бы удобно объединить на вашем сайте для ведения практики. Готового кабинета пока нет; состав, стоимость и дата запуска не определены. Опрос поможет выбрать приоритеты.</p>
        <div class="gz-detail-features">
          <section class="gz-detail-feature"><div class="gz-detail-feature-head"><h3>Работа специалиста</h3></div><p>Возможные функции: расписание встреч, учёт оплат, история сессий и рабочие заметки. Состав пока не определён.</p></section>
          <section class="gz-detail-feature"><div class="gz-detail-feature-head"><h3>Статистика и аналитика</h3></div><p>Исследую, какие показатели нужны для ведения практики и удобно ли смотреть их на сайте.</p></section>
          <section class="gz-detail-feature"><div class="gz-detail-feature-head"><h3>Нужен ли вход клиентам?</h3></div><p>Выясним, нужен ли клиентам свой вход на сайт и какие возможности там пригодятся.</p></section>
        </div>
        <div class="gz-detail-followup"><button class="gz-primary gz-button" type="button" data-open-dialog="gz-cabinet-survey">Рассказать о своих задачах</button></div>
      </div>
    </dialog>
    <dialog class="gz-dialog" id="gz-cabinet-survey" aria-labelledby="gz-cabinet-survey-title" aria-describedby="gz-cabinet-survey-intro">
      <div class="gz-dialog-head">
        <div class="gz-survey-heading"><p class="gz-survey-eyebrow">Опрос о кабинете специалиста</p><h2 id="gz-cabinet-survey-title"><span>Ваша практика</span><em>в одном месте</em></h2></div>
        <button class="gz-dialog-close gz-icon-action" type="button" data-close-dialog aria-label="Закрыть опрос">×</button>
      </div>
      <p class="gz-survey-intro" id="gz-cabinet-survey-intro" data-cabinet-intro>Расскажите, что поможет вам организовать работу. Нужны только пожелания о функциях — без имён и других сведений о клиентах. Ответы передаются только после отправки с вашим согласием. Скидка закрепляется после отправки.</p>
      <form class="ym-hide-content" id="gz-cabinet-survey-form" method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>"><?php gdpsy_form_fields( 'cabinet_survey' ); ?>
        <p class="gz-quiz-step" data-cabinet-step-label aria-live="polite" hidden></p>
        <div class="gz-quiz-progress" data-cabinet-progress hidden role="progressbar" aria-label="Прохождение опроса" aria-valuemin="1" aria-valuemax="5" aria-valuenow="1"><span></span></div>
        <fieldset class="gz-cabinet-step" data-cabinet-step="tools" data-cabinet-multiple>
          <legend>Как вы сейчас организуете практику?<span>Можно выбрать несколько вариантов</span></legend>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="tools[]" value="Календарь" /><span>Календарь</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="tools[]" value="Таблицы" /><span>Таблицы</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="tools[]" value="Бумажные записи" /><span>Бумажные записи</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="tools[]" value="Специальный сервис" /><span>Специальный сервис</span></label>
        </fieldset>
        <fieldset class="gz-cabinet-step" data-cabinet-step="features" data-cabinet-multiple>
          <legend>Что хотелось бы собрать в кабинете специалиста?<span>Можно выбрать несколько вариантов</span></legend>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="cabinet_features[]" value="Расписание" /><span>Расписание</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="cabinet_features[]" value="Учёт оплат" /><span>Учёт оплат</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="cabinet_features[]" value="Заметки" /><span>Заметки</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="cabinet_features[]" value="История встреч" /><span>История встреч</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="cabinet_features[]" value="Статистика" /><span>Статистика</span></label>
        </fieldset>
        <fieldset class="gz-cabinet-step" data-cabinet-step="client_login">
          <legend>Нужен ли вашим клиентам личный вход на вашем сайте?</legend>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="radio" name="client_login" value="yes" required /><span>Да</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="radio" name="client_login" value="maybe" /><span>Возможно</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="radio" name="client_login" value="no" /><span>Нет</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="radio" name="client_login" value="unknown" /><span>Пока не знаю</span></label>
        </fieldset>
        <fieldset class="gz-cabinet-step" data-cabinet-step="client_features">
          <legend>Что клиенту было бы полезно там видеть?<span>Можно выбрать несколько вариантов или пропустить. При ответе «Нет» на предыдущий вопрос этот шаг не нужен.</span></legend>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="client_features[]" value="Свои записи" /><span>Свои записи</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="client_features[]" value="Перенос или отмена встречи" /><span>Перенос или отмена встречи</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="client_features[]" value="Оплаты" /><span>Оплаты</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="client_features[]" value="Материалы" /><span>Материалы</span></label>
          <label class="gz-survey-choice"><input class="ym-disable-keys" type="checkbox" name="client_features[]" value="Приобретённые курсы" /><span>Приобретённые курсы</span></label>
        </fieldset>
        <fieldset class="gz-cabinet-step" data-cabinet-step="goal">
          <legend>Какую главную задачу должен решить кабинет, чтобы вы захотели им пользоваться?<span>Ответ необязателен</span></legend>
          <div class="gz-survey-field gz-wide"><label class="gz-sr-only" for="gz-cabinet-comment">Главная задача кабинета</label><textarea class="ym-disable-keys" id="gz-cabinet-comment" name="comment" maxlength="2000" rows="4"></textarea></div>
          <div class="gz-survey-field gz-wide gz-survey-offer"><b>Скидка 20% за участие в опросе</b><p>Действует на модуль кабинета специалиста после запуска и закрепляется за вашим email.</p></div>
          <div class="gz-survey-field"><label for="gz-cabinet-name">Имя</label><input class="ym-disable-keys" id="gz-cabinet-name" type="text" name="name" maxlength="100" autocomplete="name" /></div>
          <div class="gz-survey-field"><label for="gz-cabinet-email">Email *</label><input class="ym-disable-keys" id="gz-cabinet-email" type="email" name="email" maxlength="200" autocomplete="email" required /></div>
          <div class="gz-survey-field gz-wide gz-survey-actions">
            <?php get_template_part( 'template-parts/consent-field', null, array( 'kind' => 'survey' ) ); ?>
            <?php get_template_part( 'template-parts/launch-consent' ); ?>
          </div>
        </fieldset>
        <div class="gz-cabinet-controls" data-cabinet-controls hidden><button class="gz-text-action" type="button" data-cabinet-back>Назад</button><button class="gz-primary gz-button" type="button" data-cabinet-next>Дальше →</button></div>
        <button class="gz-primary gz-button" type="submit">Отправить ответы</button>
        <p class="gz-form-status" data-cabinet-status aria-live="polite"></p>
        <p class="gz-footnote">Это опрос об интересе. Цена и дата запуска пока не определены.</p>
      </form>
      <section class="gz-contact-success" data-cabinet-success hidden aria-labelledby="gz-cabinet-success-title">
        <span class="gz-contact-success-icon" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><path d="m18 32 10 10 19-21" /></svg></span>
        <h3 id="gz-cabinet-success-title" tabindex="-1" aria-describedby="gz-cabinet-success-copy">Спасибо,<br>опрос пройден.</h3>
        <p id="gz-cabinet-success-copy">Ваши ответы сохранены. Скидка 20% на модуль кабинета специалиста после запуска закреплена за вашим email.</p>
      </section>
    </dialog>
    <?php get_template_part( 'template-parts/quiz-dialog' ); ?>

