<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$gdpsy_from = "от\u{00A0}";
$gdpsy_addons = array(
	array(
		'key'    => 'pages',
		'title'  => 'Дополнительные страницы',
		'lead'   => 'Больше места для подробностей о вашей практике, в общем стиле сайта.',
		'rows'   => array(
			array( 'label' => 'Простая страница', 'desc' => '1–3 блока: обо мне, описание метода, отзывы', 'price' => gdpsy_price_label( 'page_simple', $gdpsy_from ) ),
			array( 'label' => 'Сложная страница', 'desc' => 'Мини-лендинг, например описание курса', 'price' => gdpsy_price_label( 'page_complex', $gdpsy_from ) ),
		),
		'note'   => 'В Medium до 2 дополнительных страниц небольшого объёма входят в стоимость.',
		'preset' => 'Здравствуйте, Анастасия! Хочу обсудить дополнительные страницы для сайта.',
	),
	array(
		'key'    => 'interactive',
		'title'  => 'Опросники и упражнения',
		'lead'   => 'Тест, упражнение или практика из каталога в стиле вашего сайта.',
		'rows'   => array(
			array( 'label' => 'Тест, упражнение или практика', 'desc' => 'Дополнительный интерактив из каталога', 'price' => gdpsy_price_label( 'toolkit', $gdpsy_from ) ),
			array( 'label' => 'Набор интерактивов', 'desc' => 'Действует скидка: можно взять любое количество, вплоть до целой библиотеки', 'price' => '' ),
			array( 'label' => 'Интерактив по вашей методике', 'desc' => 'Разработаю под вашу методику, стоимость зависит от сложности', 'price' => '' ),
		),
		'note'   => 'Для тарифов Medium и Pro. В Medium входят 1–3 интерактива из каталога, остальные считаются дополнительными.',
		'link'   => array( 'url' => get_post_type_archive_link( 'interactive' ) ?: home_url( '/interactive/' ), 'text' => 'Каталог интерактивов' ),
		'preset' => 'Здравствуйте, Анастасия! Хочу обсудить дополнительные интерактивы для сайта.',
	),
	array(
		'key'    => 'channels',
		'title'  => 'Автопубликация и рассылка',
		'lead'   => 'Статьи и новости доходят до подписчиков без ручной рассылки.',
		'rows'   => array(
			array( 'label' => 'Автопубликация', 'desc' => 'Анонсы новых статей в Telegram, VK и MAX', 'price' => gdpsy_price_label( 'autopost' ) ),
			array( 'label' => 'Email-рассылка', 'desc' => 'Форма подписки и шаблоны писем', 'price' => gdpsy_price_label( 'mail' ) ),
		),
		'note'   => 'Автопубликация доступна в тарифах Medium и Pro.',
		'preset' => 'Здравствуйте, Анастасия! Хочу обсудить автопубликацию и email-рассылку.',
	),
	array(
		'key'    => 'ideas',
		'title'  => 'Курсы и кабинет специалиста',
		'lead'   => 'Разрабатываю: расскажите, что вам было бы нужно.',
		'rows'   => array(
			array( 'label' => 'Курсы и интенсивы', 'desc' => 'Оплата программы, доступ к урокам и кабинет участника — идеи для будущего модуля.', 'price' => '', 'dialog' => 'gz-module-courses' ),
			array( 'label' => 'Кабинет специалиста', 'desc' => 'Расписание, учёт оплат и рабочие заметки — изучаю, что было бы полезно собрать в одном месте.', 'price' => '', 'dialog' => 'gz-module-cabinet' ),
		),
		'note'   => '',
	),
);
?>
<section class="gz-block gz-addons gz-inner" id="gz-addons" aria-labelledby="gz-addons-title">
  <div class="gz-addons-head">
    <h2 class="gz-screen-title" id="gz-addons-title">Дополнительные возможности</h2>
    <p>Подключайте сразу или позже, когда практика до этого дорастёт.</p>
  </div>
  <div class="gz-addon-grid">
<?php foreach ( $gdpsy_addons as $gdpsy_addon ) : $gdpsy_id = 'gz-addon-' . $gdpsy_addon['key']; ?>
    <article class="gz-addon" aria-labelledby="<?php echo esc_attr( $gdpsy_id ); ?>-title">
      <h3 id="<?php echo esc_attr( $gdpsy_id ); ?>-title"><?php echo esc_html( $gdpsy_addon['title'] ); ?></h3>
      <p class="gz-addon-lead"><?php echo esc_html( $gdpsy_addon['lead'] ); ?></p>
      <ul class="gz-addon-rows">
<?php foreach ( $gdpsy_addon['rows'] as $gdpsy_row ) : ?>
        <li>
<?php if ( $gdpsy_row['label'] !== '' ) : ?>
          <div><b><?php echo esc_html( $gdpsy_row['label'] ); ?></b><span><?php echo esc_html( $gdpsy_row['desc'] ); ?></span>
          </div>
<?php endif; ?>
<?php if ( ! empty( $gdpsy_row['dialog'] ) ) : ?>
          <a class="gz-inline-link gz-text-action" href="#<?php echo esc_attr( $gdpsy_row['dialog'] ); ?>" data-open-dialog="<?php echo esc_attr( $gdpsy_row['dialog'] ); ?>" aria-haspopup="dialog" aria-controls="<?php echo esc_attr( $gdpsy_row['dialog'] ); ?>" aria-label="<?php echo esc_attr( 'Идея и опрос: ' . $gdpsy_row['label'] ); ?>">Идея и опрос</a>
<?php endif; ?>
<?php if ( $gdpsy_row['price'] !== '' ) : ?>
          <p class="gz-addon-price"><?php echo esc_html( $gdpsy_row['price'] ); ?></p>
<?php endif; ?>
        </li>
<?php endforeach; ?>
      </ul>
<?php if ( $gdpsy_addon['note'] !== '' ) : ?>
      <p class="gz-addon-note"><?php echo esc_html( $gdpsy_addon['note'] ); ?></p>
<?php endif; ?>
<?php if ( ! empty( $gdpsy_addon['link'] ) ) : ?>
      <a class="gz-inline-link gz-text-action" href="<?php echo esc_url( $gdpsy_addon['link']['url'] ); ?>"><?php echo esc_html( $gdpsy_addon['link']['text'] ); ?></a>
<?php endif; ?>
<?php if ( ! empty( $gdpsy_addon['preset'] ) ) : ?>
      <a class="gz-tariff-cta" href="#gz-contact" data-contact-preset="<?php echo esc_attr( $gdpsy_addon['preset'] ); ?>" data-open-dialog="gz-contact-dialog" aria-haspopup="dialog" aria-controls="gz-contact-dialog">Обсудить<?php echo gdpsy_offer_icon( 'arrow' ); ?></a>
<?php endif; ?>
    </article>
<?php endforeach; ?>
  </div>
</section>
