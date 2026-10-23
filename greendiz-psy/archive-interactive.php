<?php
get_header();
global $wp_query;
$gdpsy_filters = gdpsy_interactive_filters();
$gdpsy_filter_options = gdpsy_interactive_filter_options();
$gdpsy_active_filters = array_filter( $gdpsy_filters, 'strlen' );
if ( gdpsy_interactive_is_selection() ) {
	$gdpsy_active_filters['selection'] = '1';
	$gdpsy_active_filters['selection_ids'] = implode( ',', gdpsy_interactive_saved_ids() );
}
$gdpsy_offer = gdpsy_interactive_offer();
$gdpsy_overview = gdpsy_page_url( 'possibilities' );
?>
<main class="gz-interactive-archive gz-inner" id="gz-main">
	<div class="gz-breadcrumbs"><?php get_template_part( 'template-parts/breadcrumbs', null, array( 'items' => gdpsy_interactive_breadcrumbs() ) ); ?></div>
	<header class="gz-interactive-heading">
		<div><p class="gz-eyebrow">Инструменты для вашей практики</p><h1>Тесты и интерактивы</h1></div>
		<div class="gz-interactive-intro"><p>Короткая практика, тест или небольшое действие, через которое человек может познакомиться с вашим подходом и получить полезный опыт.</p><p>Выберите задачу, тему, тип или подход. В описании каждого инструмента — сценарий использования и стоимость подключения.</p></div>
	</header>
	<div class="gz-interactive-toolbar">
		<form class="gz-interactive-filter" action="<?php echo esc_url( gdpsy_interactive_archive_url() ); ?>" method="get" aria-label="Фильтр интерактивов">
			<?php if ( ! get_option( 'permalink_structure' ) ) : ?><input type="hidden" name="post_type" value="interactive"><?php endif; ?>
			<?php foreach ( gdpsy_interactive_filter_definitions() as $gdpsy_filter_key => $gdpsy_definition ) : if ( ! $gdpsy_filter_options[ $gdpsy_filter_key ] ) { continue; } ?>
			<div class="gz-interactive-filter-field">
				<label for="gz-interactive-<?php echo esc_attr( $gdpsy_filter_key ); ?>"><?php echo esc_html( $gdpsy_definition['label'] ); ?></label>
				<select name="<?php echo esc_attr( $gdpsy_filter_key ); ?>" id="gz-interactive-<?php echo esc_attr( $gdpsy_filter_key ); ?>">
					<option value=""><?php echo esc_html( $gdpsy_definition['all'] ); ?></option>
					<?php foreach ( $gdpsy_filter_options[ $gdpsy_filter_key ] as $gdpsy_slug => $gdpsy_label ) : ?><option value="<?php echo esc_attr( $gdpsy_slug ); ?>" <?php selected( $gdpsy_filters[ $gdpsy_filter_key ], $gdpsy_slug ); ?>><?php echo esc_html( $gdpsy_label ); ?></option><?php endforeach; ?>
				</select>
			</div>
			<?php endforeach; ?>
			<label data-interactive-selection hidden><input type="checkbox" name="selection" value="1" <?php checked( gdpsy_interactive_is_selection() ); ?>> Моя подборка</label>
			<input type="hidden" name="selection_ids" value="<?php echo esc_attr( implode( ',', gdpsy_interactive_saved_ids() ) ); ?>" disabled>
			<div class="gz-interactive-filter-actions"><button class="gz-button gz-button--outline" type="submit">Показать</button>
			<?php if ( $gdpsy_active_filters ) : ?><a class="gz-text-action" href="<?php echo esc_url( gdpsy_interactive_archive_url() ); ?>">Сбросить</a><?php endif; ?></div>
		</form>
		<p class="gz-interactive-count">Найдено: <?php echo absint( $wp_query->found_posts ); ?></p>
	</div>
	<?php if ( have_posts() ) : ?>
	<div class="gz-interactive-grid">
		<?php while ( have_posts() ) : the_post(); ?>
		<?php get_template_part( 'template-parts/interactive-card' ); ?>
		<?php endwhile; ?>
	</div>
	<?php the_posts_pagination( array( 'mid_size' => 1, 'prev_text' => '← Назад', 'next_text' => 'Дальше →', 'screen_reader_text' => 'Страницы каталога интерактивов', 'add_args' => $gdpsy_active_filters ) ); ?>
	<?php else : ?>
	<section class="gz-interactive-empty" aria-labelledby="gz-interactive-empty-title">
		<h2 id="gz-interactive-empty-title"><?php echo $gdpsy_active_filters ? 'По этим условиям пока нет инструментов' : 'Каталог наполняется'; ?></h2>
		<p><?php echo $gdpsy_active_filters ? 'Измените условия, посмотрите все интерактивы или расскажите, что хотите предложить клиентам.' : 'Расскажите о своей практике — обсудим, какие инструменты подойдут вашему сайту.'; ?></p>
		<?php if ( $gdpsy_active_filters ) : ?><a class="gz-text-action" href="<?php echo esc_url( gdpsy_interactive_archive_url() ); ?>">Все интерактивы <span aria-hidden="true">↗</span></a><?php endif; ?>
	</section>
	<?php endif; ?>
	<section class="gz-interactive-guide" aria-labelledby="gz-interactive-guide-title">
		<div><p class="gz-eyebrow">Как использовать на сайте</p><h2 id="gz-interactive-guide-title">Один инструмент<br>или целая подборка</h2></div>
		<div><p><?php echo esc_html( $gdpsy_offer['story'][0] ); ?></p><p><?php echo esc_html( $gdpsy_offer['note'] ); ?></p><p>Для подборки можно отдельно обсудить приложение с установкой на телефон. Состав, сохранение результатов и работу без интернета согласуем под выбранные инструменты.</p><?php if ( $gdpsy_overview !== '' ) : ?><a class="gz-text-action" href="<?php echo esc_url( $gdpsy_overview . '#gz-possibility-interactions' ); ?>">О размещении и подключении <span aria-hidden="true">↗</span></a><?php endif; ?></div>
	</section>
	<section class="gz-interactive-contact" aria-labelledby="gz-interactive-contact-title">
		<div><h2 id="gz-interactive-contact-title">Помогу выбрать</h2><p>Расскажите, что человеку важно попробовать на вашем сайте. Подберём инструмент и обсудим оформление.</p></div>
		<a class="gz-button gz-button--navy" href="<?php echo esc_url( home_url( '/#gz-contact' ) ); ?>" data-open-dialog="gz-contact-dialog" data-contact-preset="Здравствуйте, Анастасия! Помогите подобрать интерактивы для моей практики." aria-haspopup="dialog" aria-controls="gz-contact-dialog">Обсудить подборку</a>
	</section>
</main>
<?php get_footer(); ?>

