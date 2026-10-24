<?php
$post_id = isset($args['post_id']) ? (int) $args['post_id'] : get_the_ID();
$title = get_the_title($post_id);
$page = gdpsy_concept_page();
$preset = 'Здравствуйте, Анастасия! Мне понравился концепт «' . $title . '», хочу обсудить его для себя.';
$concepts_url = add_query_arg('case-type', 'consept', gdpsy_archive_url());
$faq_url = apply_filters('gdpsy_concept_faq_url', home_url('/faq/'), $post_id);
?>
<div id="gdd-foot-host">
<template shadowrootmode="open">
<?php gdpsy_concept_styles( true ); ?>
<div class="gz-page gz-concept-page" id="greendiz-design-study">
<div id="gz-concept-end">
<section class="gz-concept-details gz-inner" id="gz-concept-change" aria-labelledby="gz-concept-adapt-title">
<div class="gz-concept-section-head"><p class="gz-eyebrow">Концепт</p><a class="gz-text-action" href="<?php echo esc_url($concepts_url); ?>">Все концепты ↗</a></div>
<h2 class="gz-screen-title" id="gz-concept-adapt-title">Этот концепт может стать вашим сайтом.</h2>
<div class="gz-concept-adapt"><div><p class="gz-eyebrow">Адаптация</p><p>Концепт можно адаптировать под вас: заменить фото и тексты, добавить информацию об образовании, специализации и формате работы. При необходимости подключу нужный функционал — от блога и онлайн-записи до оплаты и других интеграций.</p></div><aside><h3><?php echo esc_html($page['unique_title']); ?></h3><p><?php echo esc_html($page['offer_note']); ?></p></aside></div>
<?php get_template_part('template-parts/portfolio-interactives', null, array('post_id' => $post_id, 'compact' => true)); ?>
<h2 class="gz-concept-next-title">Что хотите узнать дальше?</h2>
<div class="gz-concept-questions">
<details class="gz-quiet-details"><summary>Можно добавить в этот концепт блог, запись, оплату?<span aria-hidden="true">+</span></summary><div class="gz-quiet-details-content"><p>Да, конечно. Вы можете сами выбрать нужные дополнения и посмотреть их стоимость в калькуляторе — или рассказать, что вам нужно, и обсудить задачу со мной.</p><div class="gz-concept-actions"><a class="gz-button" href="<?php echo esc_url(home_url('/price/#gz-cost')); ?>">Калькулятор ↗</a><a class="gz-button gz-button--sand" href="#gz-contact" data-open-dialog="gz-contact-dialog" data-contact-preset="<?php echo esc_attr($preset); ?>">Обсудить</a></div></div></details>
<details class="gz-quiet-details"><summary>Что будет после покупки?<span aria-hidden="true">+</span></summary><div class="gz-quiet-details-content"><ol class="gz-concept-steps"><li><h3>Выбираете концепт</h3><p>Согласуем изменения и дополнения.</p></li><li><h3>Я адаптирую сайт</h3><p>Вношу ваши материалы и нужные правки.</p></li><li><h3>Настраиваю функционал</h3><p>Подключаю всё необходимое.</p></li><li><h3>Вы получаете готовый сайт</h3><p>Проверяем результат и запускаем.</p></li></ol></div></details>
<details class="gz-quiet-details"><summary>У меня много вопросов<span aria-hidden="true">+</span></summary><div class="gz-quiet-details-content"><p>Более подробную информацию я собрала в блоке с частыми вопросами.</p><a class="gz-button gz-button--sand" href="<?php echo esc_url($faq_url); ?>">Посмотреть ответы ↗</a></div></details>
<details class="gz-quiet-details"><summary>Хочу, чтобы этот концепт стал моим сайтом<span aria-hidden="true">+</span></summary><div class="gz-quiet-details-content"><p>Отлично. Расскажите немного о себе и о том, каким должен быть ваш сайт.</p><a class="gz-button" href="#gz-contact" data-open-dialog="gz-contact-dialog" data-contact-preset="<?php echo esc_attr($preset); ?>">Написать</a></div></details>
</div>
</section>
<?php get_template_part('template-parts/contact', null, array('dark' => true, 'message' => $preset)); ?>
<?php get_template_part('template-parts/site-footer', null, array('dark' => true)); ?>
</div>
<?php get_template_part('template-parts/contact-dialog'); ?>
<div class="gz-cookie" id="cookie" role="region" aria-label="Уведомление о cookie" hidden><p>Сайт использует <a href="<?php echo esc_url(gdpsy_privacy_url()); ?>">cookie</a>.</p><button class="gz-button gz-button--compact" type="button" data-cookie="all">Ок</button></div>
</div>
</template>
</div>

