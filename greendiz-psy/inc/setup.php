<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function gdpsy_setup() {
	add_theme_support( 'title-tag' );
	add_theme_support( 'post-thumbnails' );
	add_post_type_support( 'page', 'excerpt' );
	add_theme_support( 'html5', array( 'search-form', 'gallery', 'caption', 'style', 'script' ) );
	register_nav_menus( array(
		'header'        => 'Меню шапки',
		'primary_left'  => 'Основное меню — левая колонка',
		'primary_right' => 'Основное меню — правая колонка',
		'footer'        => 'Меню футера',
		'footer_legal'  => 'Юридическая информация',
	) );
}
add_action( 'after_setup_theme', 'gdpsy_setup' );
