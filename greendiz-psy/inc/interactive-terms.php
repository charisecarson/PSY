<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function gdpsy_interactive_term_sources() {
	return array(
		'gdpsy_i_topic'    => 'gdpsy_c_specialty',
		'gdpsy_i_approach' => 'gdpsy_c_approach',
	);
}

function gdpsy_seed_interactive_terms() {
	if ( ! is_admin() || ! current_user_can( 'manage_categories' ) || get_option( 'gdpsy_interactive_terms_seeded' ) === '1' ) {
		return;
	}
	$defaults = gdpsy_concept_default_terms();
	$failed   = false;
	foreach ( gdpsy_interactive_term_sources() as $taxonomy => $source ) {
		if ( ! taxonomy_exists( $taxonomy ) || empty( $defaults[ $source ] ) ) {
			$failed = true;
			continue;
		}
		foreach ( $defaults[ $source ] as $slug => $term ) {
			if ( term_exists( $slug, $taxonomy ) ) {
				continue;
			}
			if ( is_wp_error( wp_insert_term( $term[0], $taxonomy, array( 'slug' => $slug, 'description' => $term[1] ) ) ) ) {
				$failed = true;
			}
		}
	}
	if ( ! $failed ) {
		update_option( 'gdpsy_interactive_terms_seeded', '1', false );
	}
}
add_action( 'init', 'gdpsy_seed_interactive_terms', 25 );
