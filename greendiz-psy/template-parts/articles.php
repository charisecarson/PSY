<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$articles = $args['articles'] ?? array();
$related = ! empty( $args['related'] );
$gdpsy_articles_number = is_front_page() ? '08' : '09';
if ( ! $articles ) {
	return;
}
?>
<section class="gz-articles gz-inner" id="gz-articles" <?php echo $related ? '' : 'data-screen-number="' . esc_attr( $gdpsy_articles_number ) . '"'; ?> aria-labelledby="gz-articles-title">
        <div class="gz-screen-meta<?php echo $related ? ' gz-breadcrumbs gz-articles-meta' : ''; ?>">
          <?php if ( $related ) : ?>
          <?php get_template_part( 'template-parts/breadcrumbs', null, array( 'items' => gdpsy_article_breadcrumbs( get_the_ID() ) ) ); ?>
          <span class="gz-screen-caption">ПОЛЕЗНОЕ</span>
          <?php else : ?>
          <div class="gz-index"><span><?php echo esc_html( $gdpsy_articles_number ); ?></span><span class="gz-screen-slash" aria-hidden="true">/</span><span>ПОЛЕЗНОЕ</span></div>
          <div class="gz-screen-caption">СТАТЬИ О САЙТЕ</div>
          <?php endif; ?>
        </div>
        <div class="gz-article-intro">
          <h2 class="gz-screen-title" id="gz-articles-title">
            <span class="gz-title-main"><?php echo $related ? 'Другие' : 'О сайте для'; ?></span>
            <em class="gz-title-accent"><?php echo $related ? 'статьи' : 'вашей практики'; ?></em>
          </h2>
          <a class="gz-inline-link gz-button gz-button--white" href="<?php echo esc_url( gdpsy_blog_url() ); ?>" target="_blank" rel="noopener noreferrer">Все
            статьи ↗</a>
        </div>
        <div class="gz-articles-carousel">
          <div class="gz-articles-viewport" id="gz-articles-viewport" tabindex="0" role="region" aria-label="Статьи о сайте: горизонтальная лента">
            <div class="gz-articles-track">
              <?php foreach ( $articles as $article ) : $categories = get_the_category( $article->ID ); ?>
<a class="gz-article" href="<?php echo esc_url( get_permalink( $article ) ); ?>">
<div class="gz-eyebrow"><?php echo esc_html( $categories ? $categories[0]->name : 'Статья' ); ?></div>
<h3><?php echo esc_html( get_the_title( $article ) ); ?></h3>
<p><?php echo esc_html( wp_trim_words( gdpsy_text( get_the_excerpt( $article ) ), 24 ) ); ?></p><span>Читать ↗</span></a>
<?php endforeach; ?>
            </div>
          </div>
          <div class="gz-articles-controls" hidden="">
            <div class="gz-articles-progress" aria-hidden="true"><span class="gz-articles-progress-thumb"></span></div>
            <div class="gz-articles-arrows">
              <button class="gz-articles-arrow gz-icon-action" type="button" data-articles-prev="" aria-label="Предыдущая статья" aria-controls="gz-articles-viewport" disabled="">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
              </button>
              <button class="gz-articles-arrow gz-icon-action" type="button" data-articles-next="" aria-label="Следующая статья" aria-controls="gz-articles-viewport">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7" /></svg>
              </button>
            </div>
          </div>
          <p class="gz-sr-only" id="gz-articles-status" aria-live="polite" aria-atomic="true"></p>
        </div>
      </section>
