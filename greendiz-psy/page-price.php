<?php
/* Template Name: Стоимость */
get_header();
?>
<main class="gz-page-main gz-page-main--shell gz-price-page" id="gz-main">
	<?php while ( have_posts() ) : the_post(); ?>
		<article <?php post_class( 'gz-page-article' ); ?>>
			<div class="gz-inner">
				<div class="gz-breadcrumbs gz-page-breadcrumbs">
					<?php get_template_part( 'template-parts/breadcrumbs', null, array( 'items' => gdpsy_page_breadcrumbs( get_the_ID() ) ) ); ?>
				</div>
				<header class="gz-page-heading gz-price-heading">
					<div class="gz-price-title-row">
						<h1 id="gz-price-title"><?php echo esc_html( get_the_title() ?: 'Стоимость' ); ?></h1>
						<span class="gz-price-until">Цены актуальны до января 2027</span>
					</div>
					<?php if ( ! post_password_required() && (int) get_query_var( 'page' ) < 2 ) : ?>
						<div class="gz-page-intro">
							<p>Три тарифа: от онлайн-визитки до проекта под вашу задачу. Дополнительные возможности можно подключить сразу или позже.</p>
						</div>
						<aside class="gz-price-quiz" aria-labelledby="gz-price-quiz-title">
							<h2 id="gz-price-quiz-title">Не знаете, что выбрать?</h2>
							<div class="gz-hero-quiz-info">
								<ol class="gz-hero-quiz-steps" aria-hidden="true">
									<li><span>1</span></li>
									<li><span>2</span></li>
									<li><span>3</span></li>
									<li><span>4</span></li>
									<li><span>5</span></li>
									<li><span class="gz-hero-quiz-result"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="m5 12 5 5 9-10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg></span></li>
								</ol>
								<p>Пять вопросов о практике. Ответ сразу, без контактов.</p>
							</div>
							<button class="gz-primary gz-button" type="button" data-open-dialog="gz-quiz" aria-haspopup="dialog" aria-controls="gz-quiz">Подобрать сайт<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>
						</aside>
					<?php endif; ?>
				</header>
				<div class="gz-entry"><?php the_content(); ?></div>
				<?php wp_link_pages( array( 'before' => '<nav class="gz-page-links" aria-label="Страницы материала">', 'after' => '</nav>' ) ); ?>
			</div>
			<?php if ( ! post_password_required() && (int) get_query_var( 'page' ) < 2 ) : ?>
				<?php get_template_part( 'template-parts/home/tariffs', null, array( 'context' => 'price' ) ); ?>
				<?php get_template_part( 'template-parts/price/addons' ); ?>
			<?php endif; ?>
		</article>
	<?php endwhile; ?>
</main>
<?php get_footer(); ?>
