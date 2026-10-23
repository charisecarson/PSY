<?php
$post_id = isset( $args['post_id'] ) ? (int) $args['post_id'] : get_the_ID();
?>
<div class="gz-inner"><div class="gz-breadcrumbs"><?php get_template_part( 'template-parts/breadcrumbs', null, array( 'items' => array(
	array( 'title' => 'Главная', 'url' => home_url( '/' ) ),
	array( 'title' => 'Концепты', 'url' => add_query_arg( 'case-type', 'consept', gdpsy_archive_url() ) ),
	array( 'title' => get_the_title( $post_id ), 'url' => '' ),
) ) ); ?><span>Авторский концепт</span></div></div>

