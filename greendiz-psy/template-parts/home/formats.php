<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?>
<section class="gz-block gz-formats gz-inner" id="gz-formats" aria-labelledby="gz-formats-title"
        data-screen-number="02">
        <div class="gz-screen-meta">
          <div class="gz-index">
            <span>02</span><span class="gz-screen-slash" aria-hidden="true">/</span><span>ДВА ПУТИ РАЗРАБОТКИ</span>
          </div>
          <div class="gz-screen-caption">какой ваш?</div>
        </div>
        <div class="gz-formats-layout">
          <div class="gz-formats-heading">
            <h2 id="gz-formats-title" class="gz-screen-title">
              <span class="gz-title-main">С нуля</span>
              <em class="gz-title-accent">или с готовой идеи</em>
            </h2>
          </div>
          <article class="gz-format gz-format-new" aria-labelledby="gz-format-new-title">
            <div class="gz-format-labels">
              <div class="gz-eyebrow">Индивидуальная разработка</div>
              <span class="gz-format-badge">классический подход</span>
            </div>
            <h3 id="gz-format-new-title">Начинаем с чистого листа</h3>
            <p class="gz-format-description">Подойдёт, если нужен собственный визуальный язык или особый состав сайта.</p>
            <div class="gz-format-price">
              <b><?php echo esc_html( gdpsy_money( 'base' ) ); ?></b>
              <p>Цена за лендинг на 5-10 блоков, включая контактную форму и 1 интерактив по желанию. Дополнительные страницы, интеграции и новые механики обсуждаем отдельно.</p>
            </div>
            <a class="gz-primary gz-button gz-button--navy gz-format-action" href="#gz-contact" data-contact-preset="Здравствуйте, Анастасия! Хочу обсудить индивидуальную разработку сайта." data-open-dialog="gz-contact-dialog" aria-haspopup="dialog" aria-controls="gz-contact-dialog">Обсудить свою идею</a>
          </article>
          <article class="gz-format gz-format-concept" aria-labelledby="gz-format-concept-title">
            <div class="gz-format-labels">
              <div class="gz-eyebrow">Авторский концепт</div>
              <span class="gz-format-badge">сразу знаете, как будет выглядеть сайт</span>
            </div>
            <h3 id="gz-format-concept-title">На основе моей идеи</h3>
            <p class="gz-format-description">Адаптация текстов и фото под вас, добавление до трёх информационных блоков в том же дизайне. После покупки снимаю концепт с продажи, другого сайта в таком дизайне не будет.</p>
            <div class="gz-format-price">
              <b><?php echo esc_html( gdpsy_price_label( 'concept', 'от ' ) ); ?></b>
              <p>Цена за лендинг на 5-10 блоков, включая существующий интерактив и контактную форму. Объём адаптации уточним при обсуждении. Дополнительные страницы, интеграции и новые механики обсуждаем отдельно.</p>
            </div>
            <a class="gz-button gz-format-action" href="<?php echo esc_url( add_query_arg( 'case-type', 'consept', gdpsy_archive_url() ) ); ?>">Посмотреть концепты</a>
          </article>
        </div>
      </section>
