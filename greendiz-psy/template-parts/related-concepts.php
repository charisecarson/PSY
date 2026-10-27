<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$items = gdpsy_related_projects( absint( $args['post_id'] ?? get_queried_object_id() ), array( 'consept' ) );
if ( ! $items ) {
	return;
}
?>
<section class="gz-articles gz-inner gz-related-projects" id="gz-articles" data-item-label="Концепт" aria-labelledby="gz-articles-title">
	<div class="gz-screen-meta gz-breadcrumbs gz-articles-meta">
		<nav aria-label="Хлебные крошки"><ol><li><a href="<?php echo esc_url( home_url( '/' ) ); ?>">Главная</a></li><li><a href="<?php echo esc_url( add_query_arg( 'case-type', 'consept', gdpsy_archive_url() ) ); ?>">Концепты</a></li></ol></nav>
		<span class="gz-screen-caption">КОНЦЕПТЫ</span>
	</div>
	<div class="gz-article-intro">
		<h2 class="gz-screen-title" id="gz-articles-title"><span class="gz-title-main">Другие</span><em class="gz-title-accent">концепты</em></h2>
		<a class="gz-inline-link gz-button gz-button--white" href="<?php echo esc_url( add_query_arg( 'case-type', 'consept', gdpsy_archive_url() ) ); ?>">Все концепты</a>
	</div>
	<div class="gz-articles-carousel">
		<div class="gz-articles-viewport" id="gz-articles-viewport" tabindex="0" role="region" aria-label="Другие концепты: горизонтальная лента">
			<div class="gz-articles-track">
				<?php foreach ( $items as $item ) : $info = gdpsy_portfolio_info( $item->ID ); ?>
				<a class="gz-article" href="<?php echo esc_url( get_permalink( $item ) ); ?>" aria-labelledby="gz-related-concept-<?php echo absint( $item->ID ); ?>">
					<div class="gz-related-project-preview">
						<?php if ( has_post_thumbnail( $item ) ) : echo get_the_post_thumbnail( $item, 'large', array( 'loading' => 'lazy', 'decoding' => 'async', 'alt' => '', 'sizes' => '(min-width: 1301px) 22vw, (min-width: 1001px) 37vw, 70vw' ) ); else : ?><span>Обложка готовится</span><?php endif; ?>
					</div>
					<div class="gz-related-project-copy">
						<?php $gdpsy_reserved = gdpsy_concept_reserved_text( $item->ID ); ?>
						<div class="gz-eyebrow gz-reserved-row">Концепт<?php if ( $gdpsy_reserved !== '' ) : ?><span class="gz-reserved"><?php echo esc_html( $gdpsy_reserved ); ?></span><?php endif; ?></div>
						<h3 id="gz-related-concept-<?php echo absint( $item->ID ); ?>"><?php echo esc_html( get_the_title( $item ) ); ?></h3>
						<?php if ( gdpsy_text( $info['opisanie'] ?? '' ) !== '' ) : ?><p><?php echo esc_html( wp_trim_words( gdpsy_text( $info['opisanie'] ), 24 ) ); ?></p><?php endif; ?>
					</div>
				</a>
				<?php endforeach; ?>
			</div>
		</div>
		<div class="gz-articles-controls" hidden>
			<div class="gz-articles-progress" aria-hidden="true"><span class="gz-articles-progress-thumb"></span></div>
			<div class="gz-articles-arrows">
				<button class="gz-articles-arrow gz-icon-action" type="button" data-articles-prev aria-label="Предыдущий концепт" aria-controls="gz-articles-viewport" disabled><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>
				<button class="gz-articles-arrow gz-icon-action" type="button" data-articles-next aria-label="Следующий концепт" aria-controls="gz-articles-viewport"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>
			</div>
		</div>
		<p class="gz-sr-only" id="gz-articles-status" aria-live="polite" aria-atomic="true"></p>
	</div>
</section>
