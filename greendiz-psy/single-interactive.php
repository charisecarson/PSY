<?php
get_header();
?>
<main class="gz-interactive-single" id="gz-main">
<?php while ( have_posts() ) : the_post(); ?>
	<article <?php post_class( 'gz-interactive-detail' ); ?> aria-labelledby="gz-interactive-title">
		<div class="gz-inner"><div class="gz-breadcrumbs"><?php get_template_part( 'template-parts/breadcrumbs', null, array( 'items' => gdpsy_interactive_breadcrumbs( get_the_ID() ) ) ); ?></div></div>
		<?php if ( post_password_required() ) : ?>
		<header class="gz-blog-intro gz-inner"><h1 id="gz-interactive-title"><?php the_title(); ?></h1></header>
		<div class="gz-entry gz-inner"><?php echo get_the_password_form(); ?></div>
		<?php else : ?>
		<?php
		$gdpsy_id = get_the_ID();
		$gdpsy_data = gdpsy_interactive_data( $gdpsy_id );
		$gdpsy_offer = gdpsy_interactive_offer();
		$gdpsy_has_demo = gdpsy_interactive_demo_html( $gdpsy_id ) !== '';
		$gdpsy_frames = $gdpsy_data['frames'];
		$gdpsy_count = count( $gdpsy_frames );
		$gdpsy_goals = array_filter( array_map( 'trim', explode( ' · ', $gdpsy_data['goal_label'] ) ) );
		$gdpsy_title = gdpsy_text( get_the_title() );
		$gdpsy_preset = 'Здравствуйте, Анастасия! Хочу обсудить подключение интерактива «' . $gdpsy_title . '» к моему сайту.';
		?>
		<section class="gz-interactive-hero gz-inner<?php echo $gdpsy_frames || $gdpsy_has_demo ? ' has-preview' : ''; ?>" aria-labelledby="gz-interactive-title">
			<div class="gz-interactive-main">
				<div class="gz-interactive-copy">
					<h1 class="gz-screen-title" id="gz-interactive-title"><?php the_title(); ?></h1>
					<?php if ( $gdpsy_goals ) : ?><ul class="gz-interactive-card-tags"><?php foreach ( $gdpsy_goals as $gdpsy_goal ) : ?><li><?php echo esc_html( $gdpsy_goal ); ?></li><?php endforeach; ?></ul><?php endif; ?>
					<?php if ( $gdpsy_data['summary'] !== '' ) : ?><div class="gz-interactive-lead"><?php echo wpautop( esc_html( $gdpsy_data['summary'] ) ); ?></div><?php endif; ?>
				</div>
				<div class="gz-interactive-actions">
					<div class="gz-interactive-deal">
						<?php if ( $gdpsy_data['facts'] ) : ?>
						<dl class="gz-interactive-facts">
							<?php foreach ( $gdpsy_data['facts'] as $gdpsy_fact ) : ?><div><dt class="gz-eyebrow"><?php echo esc_html( $gdpsy_fact['label'] ); ?></dt><dd><?php echo esc_html( $gdpsy_fact['value'] ); ?></dd></div><?php endforeach; ?>
						</dl>
						<?php endif; ?>
						<div class="gz-interactive-deal-row">
							<p class="gz-interactive-cost"><span class="gz-eyebrow">Стоимость</span><strong><?php echo esc_html( gdpsy_interactive_price( $gdpsy_data ) ); ?></strong></p>
							<a class="gz-text-action" href="#gz-contact" data-open-dialog="gz-contact-dialog" data-contact-preset="<?php echo esc_attr( $gdpsy_preset ); ?>" aria-haspopup="dialog" aria-controls="gz-contact-dialog">Обсудить подключение</a>
							<?php gdpsy_interactive_save_button( $gdpsy_id, true ); ?>
						</div>
					</div>
				</div>
			</div>
			<?php if ( $gdpsy_frames || $gdpsy_has_demo ) : ?>
			<div class="gz-interactive-preview">
				<?php if ( $gdpsy_frames ) : ?>
				<div class="gz-interactive-slider" data-slider style="--gz-slides:<?php echo (int) $gdpsy_count; ?>">
					<div class="gz-interactive-frame">
						<div class="gz-interactive-frame-bar" aria-hidden="true"><i></i><i></i><i></i><span>ваш-сайт.ру</span></div>
						<div class="gz-interactive-frame-view" data-slider-view<?php echo $gdpsy_count > 1 ? ' tabindex="0" role="region" aria-roledescription="карусель" aria-label="Кадры демонстрации"' : ''; ?>>
							<?php foreach ( $gdpsy_frames as $gdpsy_index => $gdpsy_frame ) : ?>
							<div class="gz-interactive-slide"<?php echo $gdpsy_count > 1 ? ' role="group" aria-roledescription="слайд" aria-label="' . esc_attr( ( $gdpsy_index + 1 ) . ' из ' . $gdpsy_count ) . '"' : ''; ?>><?php echo wp_get_attachment_image( $gdpsy_frame['id'], 'full', false, array( 'alt' => $gdpsy_frame['alt'], 'loading' => $gdpsy_index === 0 ? 'eager' : 'lazy', 'decoding' => 'async', 'sizes' => '(min-width: 1101px) 560px, 100vw' ) ); ?></div>
							<?php endforeach; ?>
						</div>
					</div>
					<?php if ( $gdpsy_count > 1 ) : ?>
					<div class="gz-interactive-controls" data-slider-controls hidden>
						<p class="gz-interactive-slide-count" aria-hidden="true"><b data-slider-current>1</b> / <?php echo (int) $gdpsy_count; ?></p>
						<div class="gz-interactive-progress" aria-hidden="true"><span></span></div>
						<div class="gz-interactive-arrows">
							<button class="gz-interactive-arrow gz-icon-action" type="button" data-slider-prev aria-label="Предыдущий кадр" disabled><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>
							<button class="gz-interactive-arrow gz-icon-action" type="button" data-slider-next aria-label="Следующий кадр"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>
						</div>
						<p class="gz-sr-only" role="status" data-slider-status></p>
					</div>
					<?php endif; ?>
				</div>
				<?php endif; ?>
				<?php if ( $gdpsy_has_demo ) : ?>
				<div class="gz-interactive-try">
					<button class="gz-button gz-button--black" type="button" data-viewer-open aria-haspopup="dialog" aria-controls="gz-interactive-viewer"><?php echo esc_html( $gdpsy_data['demo_label'] ); ?></button>
					<p>Откроется на весь экран.<span class="gz-interactive-try-switch"> Внутри можно переключить вид: на компьютере или на телефоне.</span></p>
				</div>
				<?php endif; ?>
			</div>
			<?php endif; ?>
		</section>
		<?php if ( $gdpsy_data['sections'] ) : ?>
		<section class="gz-interactive-section gz-interactive-approach gz-inner" data-tabs data-label="О подходе и источниках" aria-labelledby="gz-interactive-approach">
			<h2 class="gz-screen-title" id="gz-interactive-approach">О подходе и источниках</h2>
			<div>
				<?php foreach ( $gdpsy_data['sections'] as $gdpsy_index => $gdpsy_section ) : ?>
				<details class="gz-quiet-details" data-key="<?php echo esc_attr( $gdpsy_section['key'] ); ?>"<?php echo $gdpsy_index === 0 ? ' open' : ''; ?>>
					<summary><?php echo esc_html( $gdpsy_section['label'] ); ?><span aria-hidden="true">+</span></summary>
					<div class="gz-quiet-details-content gz-interactive-prose" id="gz-interactive-panel-<?php echo esc_attr( $gdpsy_section['key'] ); ?>"><?php echo $gdpsy_section['html']; ?></div>
				</details>
				<?php endforeach; ?>
			</div>
		</section>
		<?php endif; ?>
		<?php if ( $gdpsy_data['scenario'] !== '' ) : ?>
		<section class="gz-interactive-section gz-interactive-usage gz-inner" aria-labelledby="gz-interactive-scenario">
			<div><p class="gz-eyebrow">В вашей практике</p><h2 class="gz-screen-title" id="gz-interactive-scenario">Где и зачем использовать</h2></div>
			<div class="gz-interactive-prose"><?php echo $gdpsy_data['scenario']; ?></div>
		</section>
		<?php endif; ?>
		<section class="gz-interactive-section gz-interactive-offer gz-inner" aria-labelledby="gz-interactive-cost">
			<div><p class="gz-eyebrow">Подключение и стоимость</p><h2 class="gz-screen-title" id="gz-interactive-cost">Этот интерактив может стать частью вашего сайта</h2></div>
			<div>
				<p class="gz-interactive-cost"><span class="gz-eyebrow">Стоимость</span><strong><?php echo esc_html( gdpsy_interactive_price( $gdpsy_data ) ); ?></strong></p>
				<p>За один дополнительный интерактив при создании сайта.</p>
				<div class="gz-interactive-adapt">
					<p class="gz-eyebrow">Адаптация</p>
					<p>Подберём цвета, шрифты и расположение. Изменения текстов, логики и дополнительные возможности согласуем до начала работы.</p>
					<p><?php echo esc_html( $gdpsy_offer['note'] ); ?></p>
				</div>
				<a class="gz-button" href="#gz-contact" data-open-dialog="gz-contact-dialog" data-contact-preset="<?php echo esc_attr( $gdpsy_preset ); ?>" aria-haspopup="dialog" aria-controls="gz-contact-dialog">Обсудить подключение</a>
			</div>
		</section>
		<?php if ( $gdpsy_data['concepts'] || $gdpsy_data['projects'] ) : ?>
		<section class="gz-interactive-section gz-interactive-links gz-inner" aria-label="Связанные концепты и проекты">
			<?php foreach ( array( 'concepts' => array( 'Уже включён в концепт', '' ), 'projects' => array( 'Примеры использования', 'Посмотрите, как инструмент используется в проекте.' ) ) as $gdpsy_key => $gdpsy_text ) : ?>
			<?php if ( $gdpsy_data[ $gdpsy_key ] ) : ?>
			<div class="gz-interactive-link-group">
				<div><h2 class="gz-screen-title"><?php echo esc_html( $gdpsy_text[0] ); ?></h2><?php if ( $gdpsy_text[1] !== '' ) : ?><p><?php echo esc_html( $gdpsy_text[1] ); ?></p><?php endif; ?></div>
				<ul><?php foreach ( $gdpsy_data[ $gdpsy_key ] as $gdpsy_item ) : ?><li><a href="<?php echo esc_url( get_permalink( $gdpsy_item ) ); ?>"><?php if ( has_post_thumbnail( $gdpsy_item ) ) : ?><span class="gz-interactive-link-thumb"><?php echo get_the_post_thumbnail( $gdpsy_item, 'medium', array( 'alt' => '', 'loading' => 'lazy', 'decoding' => 'async' ) ); ?></span><?php endif; ?><span class="gz-interactive-link-title"><?php echo esc_html( get_the_title( $gdpsy_item ) ); ?></span><span aria-hidden="true">→</span></a></li><?php endforeach; ?></ul>
			</div>
			<?php endif; ?>
			<?php endforeach; ?>
		</section>
		<?php endif; ?>
		<?php get_template_part( 'template-parts/interactive-related' ); ?>
		<?php if ( $gdpsy_has_demo ) : ?>
		<dialog class="gz-interactive-viewer" id="gz-interactive-viewer" aria-label="Демонстрация интерактива «<?php echo esc_attr( $gdpsy_title ); ?>»">
			<div class="gz-interactive-viewer-bar">
				<button class="gz-button gz-button--compact gz-interactive-viewer-back" type="button" data-viewer-close><span aria-hidden="true">←</span>Назад</button>
				<p class="gz-interactive-viewer-title"><strong><?php echo esc_html( $gdpsy_title ); ?></strong><span>Дальше интерактив: ответы условные</span></p>
				<div class="gz-interactive-view" role="group" aria-label="Вид демонстрации"><button type="button" data-view="desktop" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/></svg>На компьютере</button><button type="button" data-view="mobile" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/></svg>На телефоне</button></div>
				<a class="gz-button gz-button--compact gz-interactive-viewer-offer" href="#gz-contact" data-open-dialog="gz-contact-dialog" data-contact-preset="<?php echo esc_attr( $gdpsy_preset ); ?>">Обсудить подключение</a>
			</div>
			<div class="gz-interactive-viewer-stage" data-viewer-stage>
				<div class="gz-interactive-device"><iframe title="Интерактив «<?php echo esc_attr( $gdpsy_title ); ?>»" data-src="<?php echo esc_url( add_query_arg( 'gdpsy-interactive-demo', '1', get_permalink() ) ); ?>"></iframe></div>
				<p class="gz-interactive-viewer-hint"><strong>Так интерактив выглядит на телефоне</strong>Прокручивайте внутри экрана и нажимайте на кнопки: всё работает. Пустое поле вокруг телефона закрывает просмотр.</p>
			</div>
		</dialog>
		<?php endif; ?>
		<?php endif; ?>
	</article>
<?php endwhile; ?>
</main>
<?php
get_footer();
