<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$gdpsy_channels = array(
	array( 'Поиск Google и Яндекса', 'Страницы под запросы ваших клиентов: «тревога», «выгорание», «отношения». Их находят те, кто ищет решение своей темы.' ),
	array( 'Ответы нейросетей', 'Когда человек спрашивает нейросеть о своей теме, она может назвать ваш сайт среди источников. Здесь помогают полезные статьи.' ),
	array( 'Яндекс Директ', 'Реклама по запросам вроде «психотерапевт онлайн» или «работа с тревогой»: её видят те, кто уже ищет специалиста.' ),
	array( 'Контент в соцсетях', 'Полезные посты и материалы знакомят с вами заранее. К специалисту приходят «по знакомству» с контентом, а сайт собирает всё в одном месте.' ),
	array( 'Профили на площадках', 'Анкеты на сервисах для психологов с отзывами — точка входа для тех, кто сравнивает специалистов. Сайт рассказывает о вас подробнее.' ),
	array( 'Письма и полезные материалы', 'Чек-листы и письма поддерживают контакт, пока человек решается на первую встречу.' ),
);
?>
<section class="gz-block gz-next gz-inner" id="gz-next" aria-labelledby="gz-next-title">
  <div class="gz-screen-meta gz-screen-meta--lead">
    <div class="gz-index">Что дальше</div>
    <div class="gz-screen-caption">после запуска сайта</div>
  </div>
  <div class="gz-next-head">
    <h2 class="gz-screen-title" id="gz-next-title">Что можно делать с сайтом дальше</h2>
    <p class="gz-next-lead">Сайт — основа. Чтобы на него приходили люди, обычно подключают несколько каналов, подобранных под вашу практику и запросы клиентов.</p>
  </div>
  <ol class="gz-next-list">
<?php foreach ( $gdpsy_channels as $gdpsy_n => $gdpsy_channel ) : ?>
    <li class="gz-next-item"><span class="gz-next-num" aria-hidden="true"><?php echo esc_html( sprintf( '%02d', $gdpsy_n + 1 ) ); ?></span><h3><?php echo esc_html( $gdpsy_channel[0] ); ?></h3><p><?php echo esc_html( $gdpsy_channel[1] ); ?></p></li>
<?php endforeach; ?>
  </ol>
  <div class="gz-next-foot">
    <a class="gz-next-cta" href="#gz-contact" data-contact-preset="Здравствуйте, Анастасия! Хочу обсудить развитие сайта." data-open-dialog="gz-contact-dialog" aria-haspopup="dialog" aria-controls="gz-contact-dialog">Обсудить развитие сайта<?php echo gdpsy_offer_icon( 'arrow' ); ?></a>
  </div>
</section>
