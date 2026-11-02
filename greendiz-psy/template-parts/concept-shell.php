<?php
$post_id = isset($args['post_id']) ? (int) $args['post_id'] : get_the_ID();
$info = gdpsy_field('consept-info', $post_id);
$info = is_array($info) ? $info : array();
$palette = !empty($info['palette']) && is_array($info['palette']) ? $info['palette'] : array();
$title = get_the_title($post_id);
$colors = array();
foreach ($palette as $swatch) {
    $color = sanitize_hex_color(is_array($swatch) ? gdpsy_text($swatch['color'] ?? '') : gdpsy_text($swatch));
    if ($color) {
        $colors[] = $color;
    }
}
$groups = gdpsy_concept_term_groups($post_id);
$card_groups = array();
foreach (array('specialty', 'approach', 'mood', 'itype') as $key) {
    if (isset($groups[$key])) {
        $card_groups[] = $groups[$key];
    }
}
$description = gdpsy_text($info['opisanie'] ?? '');
$cost = gdpsy_concept_cost($post_id);
$has_demo = !empty($args['has_demo']);
$page = gdpsy_concept_page();
$offer = gdpsy_concept_offer($post_id);
$preset = $offer['preset'];
$reserved = gdpsy_concept_reserved_text($post_id);
$viewer_url = add_query_arg('gdd-raw', '1', get_permalink($post_id));
?>
<div id="gdd-host">
<template shadowrootmode="open">
<?php gdpsy_concept_styles(); ?>
<div class="gz-page gz-concept-page" id="greendiz-design-study">
<?php get_template_part( 'template-parts/site-header', null, array( 'dark' => true ) ); ?>
<main id="gz-main">
<?php get_template_part('template-parts/concept-breadcrumbs'); ?>
<section class="gz-concept-intro gz-inner<?php echo $has_demo ? ' has-preview' : ''; ?>" aria-labelledby="gz-concept-title">
<div class="gz-concept-main">
<div class="gz-concept-label"><p class="gz-eyebrow">Авторский концепт</p><?php if ($reserved !== '') : ?><span class="gz-concept-reserved"><?php echo esc_html($reserved); ?></span><?php endif; ?></div>
<h1 class="gz-screen-title" id="gz-concept-title"><?php echo esc_html($title); ?></h1>
<?php if ($has_demo && $description !== '') : ?><p class="gz-concept-lead"><?php echo esc_html($description); ?></p><?php endif; ?>
<div class="gz-concept-actions">
<?php if ($cost !== '') : ?><p class="gz-concept-cost"><span class="gz-eyebrow">Стоимость</span><strong><?php echo esc_html($cost); ?></strong></p><?php endif; ?>
<a class="gz-button" href="#gdd-foot-host" data-open-dialog="gz-contact-dialog" data-contact-preset="<?php echo esc_attr($preset); ?>"><?php echo esc_html($offer['label']); ?></a>
</div>
<p class="gz-concept-scarcity"><?php echo esc_html($page['offer_note']); ?></p>
</div>
<?php if ($has_demo) : ?>
<div class="gz-concept-preview">
<div class="gz-concept-frame" data-viewer-open>
<div class="gz-concept-frame-bar" aria-hidden="true"><i></i><i></i><i></i><span>Живая демонстрация</span></div>
<div class="gz-concept-frame-view">
<?php if (has_post_thumbnail($post_id)) : echo get_the_post_thumbnail($post_id, 'large', array('alt' => '', 'decoding' => 'async')); endif; ?>
<button class="gz-button gz-concept-play" type="button" data-viewer-open aria-haspopup="dialog" aria-controls="gz-concept-viewer"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>Смотреть демо на весь экран</button>
</div>
</div>
<p class="gz-concept-preview-hint">Откроется на весь экран. Можно посмотреть, как сайт выглядит на компьютере и на телефоне.</p>
</div>
<?php endif; ?>
<?php if ($card_groups || $colors) : ?>
<aside class="gz-concept-card" aria-label="Характеристики концепта">
<?php foreach ($card_groups as $group) : ?><div><p class="gz-eyebrow"><?php echo esc_html($group['label']); ?></p><ul class="gz-concept-tags"><?php foreach ($group['terms'] as $name) : ?><li><?php echo esc_html($name); ?></li><?php endforeach; ?></ul></div><?php endforeach; ?>
<?php if ($colors) : ?><div><p class="gz-eyebrow">Палитра</p><div class="gz-concept-palette" aria-hidden="true"><?php foreach ($colors as $color) : ?><i style="background:<?php echo esc_attr($color); ?>"></i><?php endforeach; ?></div></div><?php endif; ?>
</aside>
<?php endif; ?>
</section>
<?php if (!$has_demo) : ?>
<section class="gz-concept-fallback gz-inner" aria-label="Описание концепта">
<?php if (has_post_thumbnail($post_id)) : echo get_the_post_thumbnail($post_id, 'large', array('decoding' => 'async')); endif; ?>
<?php if ($description !== '') : ?><p><?php echo esc_html($description); ?></p><?php endif; ?>
<div class="gz-entry"><?php echo apply_filters('the_content', get_post_field('post_content', $post_id)); ?></div>
</section>
<?php endif; ?>
<section class="gz-concept-section gz-inner" aria-labelledby="gz-concept-process-title">
<div class="gz-concept-section-head"><p class="gz-eyebrow">Процесс</p></div>
<h2 class="gz-concept-title" id="gz-concept-process-title">Что будет после покупки</h2>
<ol class="gz-concept-steps"><li><h3>Выбираете концепт</h3><p>Согласуем изменения и дополнения.</p></li><li><h3>Я адаптирую сайт</h3><p>Вношу ваши материалы и нужные правки.</p></li><li><h3>Настраиваю функционал</h3><p>Подключаю всё необходимое.</p></li><li><h3>Вы получаете готовый сайт</h3><p>Проверяем результат и запускаем.</p></li></ol>
</section>
</main>
<?php if ($has_demo) : ?>
<dialog class="gz-concept-viewer" id="gz-concept-viewer" aria-label="Демонстрация концепта «<?php echo esc_attr($title); ?>»">
<div class="gz-concept-viewer-bar">
<button class="gz-button gz-button--compact gz-concept-viewer-back" type="button" data-viewer-close><span aria-hidden="true">←</span>К концепту</button>
<p class="gz-concept-viewer-title"><strong><?php echo esc_html($title); ?></strong><span><?php echo esc_html($page['notice_text']); ?></span></p>
<div class="gz-concept-view" role="group" aria-label="Вид демонстрации"><button type="button" data-view="desktop" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/></svg>На компьютере</button><button type="button" data-view="mobile" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/></svg>На телефоне</button></div>
<a class="gz-button gz-button--compact gz-concept-viewer-offer" href="#gdd-foot-host" data-open-dialog="gz-contact-dialog" data-contact-preset="<?php echo esc_attr($preset); ?>"><?php echo esc_html($offer['label']); ?></a>
</div>
<div class="gz-concept-viewer-stage" data-viewer-stage>
<div class="gz-concept-device"><iframe title="Концепт «<?php echo esc_attr($title); ?>»" data-src="<?php echo esc_url($viewer_url); ?>"></iframe></div>
<p class="gz-concept-viewer-hint"><strong>Так сайт выглядит на телефоне</strong>Прокручивайте внутри экрана и нажимайте на кнопки: всё работает. Пустое поле вокруг телефона закрывает просмотр.</p>
</div>
</dialog>
<?php endif; ?>
<?php get_template_part('template-parts/navigation'); ?>
</div>
</template>
</div>
