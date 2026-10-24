<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$gdpsy_from = array_filter( array( gdpsy_price( 'concept' ), gdpsy_price( 'base' ) ) );
?>
<section class="gz-hero gz-inner" id="gz-first" aria-labelledby="gz-hero-title">
        <div class="gz-hero-core">
          <div class="gz-hero-intro">
            <h1 class="gz-hero-headline" id="gz-hero-title">
              <span class="gz-hero-word">Сайт,</span>
              <span class="gz-hero-message">
                <span class="gz-hero-audience sub">для психологов, психотерапевтов и коучей</span>
                <span>с которым клиенту</span>
                <span>легче сделать</span>
                <em>первый шаг</em>
              </span>
            </h1>
            <svg class="gz-hero-slash" viewBox="0 0 100 180" fill="none" aria-hidden="true">
              <path d="M1 179 99 1" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"></path>
            </svg>
          </div>
          <div class="gz-hero-lower">
            <div class="gz-hero-margin-note sub" aria-hidden="true">человек → структура → сайт</div>
            <div class="gz-hero-copy">
              <p>Строится вокруг вас: ваш подход, ценности и характер.</p>
              <p>И вокруг ваших клиентов <span class="gz-hero-no-break">— чтобы</span> тревожному человеку было <span class="gz-hero-no-break">проще решиться.</span></p>
            </div>
            <div class="gz-hero-action">
              <a class="gz-primary gz-button gz-button--large gz-hero-cta" href="#gz-contact" data-open-dialog="gz-contact-dialog" aria-haspopup="dialog" aria-controls="gz-contact-dialog">Обсудить сайт</a>
              <a class="gz-text-action gz-hero-cta" href="#gz-concepts"><span>Посмотреть примеры</span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 4v16m-6-6 6 6 6-6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg></a>
            </div>
          </div>
        </div>
        <div class="gz-hero-footer">
          <p>Лендинг, страницы, блог и интерактивы <span class="gz-hero-footer-join">—<br class="gz-hero-footer-break" /> всё</span> сразу или шаг за шагом.</p>
          <p class="gz-hero-formats">Разработка с нуля / авторские концепты</p>
        </div>
      </section>
      <aside class="gz-block gz-pain gz-inner" id="gz-help" aria-labelledby="gz-help-title">
        <div class="gz-help-grid">
          <div>
            <h2 class="gz-help-heading" id="gz-help-title">
              <span>Вы помогаете людям</span>
              <span>распутывать сложное.</span>
              <em>Я помогу вам</em>
              <em>распутать сайт.</em>
            </h2>
          </div>
          <ul class="gz-help-list">
            <li>
              <span class="gz-help-check" aria-hidden="true">✓</span>
              <p>Задам вопросы и соберу тексты из ваших ответов</p>
            </li>
            <li>
              <span class="gz-help-check" aria-hidden="true">✓</span>
              <p>Помогу с фото, ретушью и графикой</p>
            </li>
            <li>
              <span class="gz-help-check" aria-hidden="true">✓</span>
              <p>Возьму на себя техническую часть и покажу, как пользоваться сайтом</p>
            </li>
            <?php if ( $gdpsy_from ) : ?>
            <li>
              <span class="gz-help-check" aria-hidden="true">✓</span>
              <p><?php echo esc_html( 'от ' . number_format( min( $gdpsy_from ), 0, '', "\u{00A0}" ) . "\u{00A0}₽" ); ?>, фиксируем на старте, без доплат</p>
            </li>
            <?php endif; ?>
            <li>
              <span class="gz-help-check" aria-hidden="true">✓</span>
              <p>7 дней от брифа до запуска лендинга</p>
            </li>
            <li>
              <span class="gz-help-check" aria-hidden="true">✓</span>
              <p>152-ФЗ: согласия, политика, сервер в РФ</p>
            </li>
          </ul>
        </div>
      </aside>


