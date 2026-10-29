<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$gdpsy_from = array_filter( array( gdpsy_price( 'concept' ), gdpsy_price( 'base' ) ) );
$gdpsy_price_page = get_page_by_path( 'price' );
$gdpsy_quiz_url = $gdpsy_price_page && 'publish' === $gdpsy_price_page->post_status && '' === $gdpsy_price_page->post_password ? get_permalink( $gdpsy_price_page ) . '#gz-quiz' : '';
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
                <span>первый шаг</span>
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
              <?php if ( $gdpsy_quiz_url !== '' ) : ?>
              <div class="gz-hero-quiz">
                <p>Не знаете, что вам нужно?</p>
                <a class="gz-button gz-button--outline gz-button--large gz-hero-cta" href="<?php echo esc_url( $gdpsy_quiz_url ); ?>">Пройти опрос</a>
              </div>
              <?php endif; ?>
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


