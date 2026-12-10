<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$gdpsy_annual = gdpsy_money( 'annual' );
$gdpsy_tariffs = gdpsy_tariffs();
$gdpsy_on_price = isset( $args['context'] ) && $args['context'] === 'price';
?>
<section class="gz-block gz-tariffs gz-inner" id="gz-tariffs" <?php echo $gdpsy_on_price ? 'aria-label="Тарифы и состав сайта"' : 'aria-labelledby="gz-tariffs-title"'; ?> data-gz-tariffs>
<?php if ( ! $gdpsy_on_price ) : ?>
  <div class="gz-screen-meta gz-screen-meta--lead">
    <div class="gz-index">От визитки до большого проекта</div>
    <div class="gz-screen-caption">Легко масштабировать</div>
  </div>
  <div class="gz-tariffs-title-row">
    <h2 class="gz-screen-title" id="gz-tariffs-title">Стоимость и состав сайта</h2>
    <span class="gz-price-until">Цены актуальны до января 2027</span>
  </div>
<?php endif; ?>
  <div class="gz-tariff-grid">
<?php foreach ( $gdpsy_tariffs as $gdpsy_tariff ) : $gdpsy_key = $gdpsy_tariff['key']; ?>
    <article class="gz-tariff gz-tariff--<?php echo esc_attr( $gdpsy_key ); ?><?php echo $gdpsy_tariff['open'] ? ' is-open' : ''; ?>" aria-labelledby="gz-tariff-<?php echo esc_attr( $gdpsy_key ); ?>-title">
      <div class="gz-tariff-head">
        <span class="gz-tariff-badge"><?php echo esc_html( $gdpsy_tariff['badge'] ); ?><span class="gz-tariff-level" aria-hidden="true"><?php for ( $gdpsy_i = 1; $gdpsy_i <= 3; $gdpsy_i++ ) : ?><i<?php echo $gdpsy_i <= $gdpsy_tariff['level'] ? ' class="is-on"' : ''; ?>></i><?php endfor; ?></span></span>
        <h3 id="gz-tariff-<?php echo esc_attr( $gdpsy_key ); ?>-title"><?php echo esc_html( $gdpsy_tariff['title'] ); ?></h3>
        <p class="gz-tariff-lead"><?php echo esc_html( $gdpsy_tariff['lead'] ); ?></p>
        <?php if ( $gdpsy_tariff['price'] !== '' ) : ?>
          <p class="gz-tariff-price"><?php echo esc_html( $gdpsy_tariff['price'] ); ?></p>
          <?php if ( ! empty( $gdpsy_tariff['price_note'] ) ) : ?>
            <p class="gz-tariff-price-note"><?php echo esc_html( $gdpsy_tariff['price_note'] ); ?></p>
          <?php endif; ?>
        <?php endif; ?>
        <button class="gz-tariff-toggle" type="button" aria-expanded="<?php echo $gdpsy_tariff['open'] ? 'true' : 'false'; ?>" aria-controls="gz-tariff-<?php echo esc_attr( $gdpsy_key ); ?>-panel" hidden>Что входит</button>
      </div>
      <div class="gz-tariff-panel" id="gz-tariff-<?php echo esc_attr( $gdpsy_key ); ?>-panel">
<?php foreach ( $gdpsy_tariff['items'] as $gdpsy_n => $gdpsy_item ) : $gdpsy_why_id = 'gz-tariff-' . $gdpsy_key . '-why-' . $gdpsy_n; ?>
        <div class="gz-tariff-item"><?php echo gdpsy_offer_icon( $gdpsy_item['icon'] ); ?><div><?php echo esc_html( $gdpsy_item['text'] ); ?>
<?php if ( ! empty( $gdpsy_item['note'] ) ) : ?>
          <span class="gz-tariff-note"><?php echo esc_html( $gdpsy_item['note'] ); ?></span>
<?php endif; ?>
<?php if ( ! empty( $gdpsy_item['why'] ) ) : ?>
          <button class="gz-tariff-why" type="button" aria-expanded="false" aria-controls="<?php echo esc_attr( $gdpsy_why_id ); ?>" hidden>Зачем</button>
          <div class="gz-tariff-why-note" id="<?php echo esc_attr( $gdpsy_why_id ); ?>"><div><span class="gz-tariff-note"><?php echo esc_html( $gdpsy_item['why'] ); ?></span></div></div>
<?php endif; ?>
        </div></div>
<?php endforeach; ?>
      </div>
      <div class="gz-tariff-foot">
        <a class="gz-tariff-cta" href="#gz-contact" data-contact-preset="<?php echo esc_attr( $gdpsy_tariff['preset'] ); ?>" data-open-dialog="gz-contact-dialog" aria-haspopup="dialog" aria-controls="gz-contact-dialog"><?php echo esc_html( $gdpsy_tariff['cta'] ); ?><?php echo gdpsy_offer_icon( 'arrow' ); ?></a>
      </div>
    </article>
<?php endforeach; ?>
  </div>
  <p class="gz-tariff-upgrade"><?php echo gdpsy_offer_icon( 'up' ); ?><span>При переходе с Mini на Medium без изменений дизайна оплачиваются только новые функции.</span></p>
  <ul class="gz-tariff-terms">
    <li><?php echo gdpsy_offer_icon( 'globe' ); ?><div><b><?php echo $gdpsy_annual !== '' ? esc_html( 'Домен и хостинг ~' . $gdpsy_annual . ' в год' ) : 'Домен и хостинг'; ?></b><span>оформляются на ваше имя, доступы у вас</span></div></li>
    <li><?php echo gdpsy_offer_icon( 'ext' ); ?><div><b>Сторонние сервисы</b><span>запись и оплата оплачиваются отдельно и в работу не входят</span></div></li>
    <li><?php echo gdpsy_offer_icon( 'pie' ); ?><div><b>Предоплата 50%</b><span>остальное по готовности</span></div></li>
  </ul>
</section>
