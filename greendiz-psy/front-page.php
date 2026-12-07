<?php
get_header();
?>
<main id="gz-main">
<?php
foreach ( array( 'hero', 'concepts', 'tariffs', 'benefit', 'about', 'process', 'after', 'next', 'audit', 'faq' ) as $gdpsy_part ) {
	get_template_part( 'template-parts/home/' . $gdpsy_part );
}
get_template_part( 'template-parts/contact' );
?>
</main>
<?php get_footer(); ?>
