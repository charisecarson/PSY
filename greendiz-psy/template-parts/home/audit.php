<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$gdpsy_sketch = gdpsy_money( 'sketch' );
$gdpsy_checks = array(
	'Что видит посетитель и как ему записаться к вам',
	'Как сайт выглядит и работает на телефоне',
	'Находят ли вас в поиске',
	'Соответствие закону: за нарушения возможны штрафы',
);
?>
<section class="gz-block gz-audit gz-inner" id="gz-audit" aria-labelledby="gz-audit-title" data-gz-audit>
  <div class="gz-audit-meta"><p class="gz-audit-eyebrow">Если сайт уже есть</p></div>
  <h2 class="gz-audit-title" id="gz-audit-title">Бесплатный аудит<br>вашего сайта</h2>
  <div class="gz-audit-check">
    <p class="gz-audit-eyebrow" id="gz-audit-check-title">Что я проверю</p>
    <ul class="gz-audit-list" aria-labelledby="gz-audit-check-title">
<?php foreach ( $gdpsy_checks as $gdpsy_check ) : ?>
      <li><?php echo gdpsy_offer_icon( 'check' ); ?><p><?php echo esc_html( $gdpsy_check ); ?></p></li>
<?php endforeach; ?>
    </ul>
    <div class="gz-audit-actions">
      <a class="gz-audit-button" href="#gz-contact" data-contact-preset="Здравствуйте, Анастасия! Хочу бесплатный аудит моего сайта: [ссылка]." data-open-dialog="gz-contact-dialog" aria-haspopup="dialog" aria-controls="gz-contact-dialog">Хочу аудит</a>
    </div>
  </div>
  <div class="gz-audit-more">
    <p class="gz-audit-eyebrow">Дополнительно, платно</p>
    <button class="gz-audit-toggle" type="button" aria-expanded="false" aria-controls="gz-audit-sketch" hidden><span class="gz-audit-toggle-icon"><?php echo gdpsy_offer_icon( 'palette' ); ?></span><span>Хотите посмотреть, как может выглядеть ваш сайт в новом дизайне?</span></button>
    <div class="gz-audit-sketch" id="gz-audit-sketch">
      <div>
        <div class="gz-audit-card">
          <p>Возьму за основу главную страницу вашего сайта, скорректирую тексты и подачу, обновлю дизайн. Пришлю в виде ссылки на полноценную страницу. Если потом закажете перенос нового дизайна на сайт, создание эскиза будет бесплатным.</p>
          <div class="gz-audit-card-foot"><?php if ( $gdpsy_sketch !== '' ) : ?><span class="gz-audit-price"><?php echo esc_html( $gdpsy_sketch ); ?></span><?php endif; ?><a class="gz-audit-order" href="#gz-contact" data-contact-preset="Здравствуйте, Анастасия! Хочу заказать аудит и эскиз нового дизайна для моего сайта: [ссылка]." data-open-dialog="gz-contact-dialog" aria-haspopup="dialog" aria-controls="gz-contact-dialog">Заказать эскиз</a></div>
        </div>
      </div>
    </div>
  </div>
</section>
