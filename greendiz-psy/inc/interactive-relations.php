<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function gdpsy_interactive_relation_ids( $value ) {
	$ids = array();
	foreach ( is_array( $value ) ? $value : array() as $item ) {
		$item = $item instanceof WP_Post ? $item->ID : $item;
		if ( ( is_int( $item ) || is_string( $item ) ) && preg_match( '/^[1-9][0-9]*$/D', (string) $item ) && (int) $item > 0 ) {
			$ids[] = (int) $item;
		}
	}
	return array_values( array_unique( $ids ) );
}

function gdpsy_interactive_relation_name( $kind ) {
	if ( ! is_string( $kind ) ) {
		return '';
	}
	return array( 'consept' => 'concepts', 'project' => 'projects' )[ $kind ] ?? '';
}

function gdpsy_interactive_portfolio( $post_id, $kind ) {
	$name = gdpsy_interactive_relation_name( $kind );
	$items = array();
	if ( $name === '' ) {
		return $items;
	}
	foreach ( gdpsy_interactive_relation_ids( get_post_meta( $post_id, 'interactive_details_' . $name, true ) ) as $id ) {
		$post = get_post( $id );
		if ( $post && $post->post_type === 'portfolio' && $post->post_status === 'publish' && $post->post_password === '' && get_post_meta( $id, 'case-type', true ) === $kind ) {
			$items[ $id ] = $post;
		}
	}
	return $items;
}

function gdpsy_portfolio_interactives( $post_id, $kind, $public = false ) {
	$name = gdpsy_interactive_relation_name( $kind );
	$post = is_numeric( $post_id ) ? get_post( (int) $post_id ) : null;
	if ( $name === '' || ! $post || $post->post_type !== 'portfolio' || get_post_meta( $post->ID, 'case-type', true ) !== $kind ) {
		return array();
	}
	$meta_name = 'interactive_details_' . $name;
	$args = array(
		'post_type' => 'interactive',
		'post_status' => $public ? 'publish' : 'any',
		'posts_per_page' => -1,
		'no_found_rows' => true,
		'orderby' => array( 'title' => 'ASC', 'ID' => 'ASC' ),
		'meta_query' => array(
			'relation' => 'OR',
			array( 'key' => $meta_name, 'value' => '"' . $post->ID . '"', 'compare' => 'LIKE' ),
			array( 'key' => $meta_name, 'value' => 'i:' . $post->ID . ';', 'compare' => 'LIKE' ),
		),
	);
	if ( $public ) {
		$args['has_password'] = false;
	}
	$ids = array();
	foreach ( get_posts( $args ) as $interactive ) {
		if ( in_array( (int) $post->ID, gdpsy_interactive_relation_ids( get_post_meta( $interactive->ID, $meta_name, true ) ), true ) ) {
			$ids[] = (int) $interactive->ID;
		}
	}
	return $ids;
}

function gdpsy_portfolio_interactive_kind( $field ) {
	return array(
		'field_gdpsy_portfolio_concept_interactives' => 'consept',
		'field_gdpsy_portfolio_project_interactives' => 'project',
	)[ $field['key'] ?? '' ] ?? '';
}

function gdpsy_portfolio_interactive_load( $value, $post_id, $field ) {
	$ids = gdpsy_portfolio_interactives( $post_id, gdpsy_portfolio_interactive_kind( $field ) );
	return array_values( array_filter( $ids, function ( $id ) { return current_user_can( 'edit_post', $id ); } ) );
}

function gdpsy_portfolio_interactive_update( $value, $post_id, $field ) {
	$kind = gdpsy_portfolio_interactive_kind( $field );
	$name = gdpsy_interactive_relation_name( $kind );
	$post = is_numeric( $post_id ) ? get_post( (int) $post_id ) : null;
	if ( $name === '' || ! $post || $post->post_type !== 'portfolio' || get_post_meta( $post->ID, 'case-type', true ) !== $kind || ! current_user_can( 'edit_post', $post->ID ) ) {
		return array();
	}
	$selected = gdpsy_interactive_relation_ids( $value );
	$existing = gdpsy_portfolio_interactives( $post->ID, $kind );
	$meta_name = 'interactive_details_' . $name;
	foreach ( array_unique( array_merge( $existing, $selected ) ) as $id ) {
		$interactive = get_post( $id );
		if ( ! $interactive || $interactive->post_type !== 'interactive' || ! current_user_can( 'edit_post', $id ) ) {
			continue;
		}
		$ids = gdpsy_interactive_relation_ids( get_post_meta( $id, $meta_name, true ) );
		$updated = array_values( array_diff( $ids, array( (int) $post->ID ) ) );
		if ( in_array( $id, $selected, true ) ) {
			$updated = $ids;
			if ( ! in_array( (int) $post->ID, $updated, true ) ) {
				$updated[] = (int) $post->ID;
			}
		}
		if ( $updated === $ids ) {
			continue;
		}
		// ACF stores this nested field under its group-prefixed meta name.
		update_post_meta( $id, $meta_name, array_map( 'strval', $updated ) );
		update_post_meta( $id, '_' . $meta_name, 'field_gdpsy_interactive_' . $name );
		if ( function_exists( 'acf_flush_value_cache' ) ) {
			acf_flush_value_cache( $id, $meta_name );
			acf_flush_value_cache( $id, 'interactive_details' );
		}
	}
	return array();
}

function gdpsy_portfolio_interactive_query( $args ) {
	$args['post_type'] = array( 'interactive' );
	$args['post_status'] = 'publish';
	$args['has_password'] = false;
	return $args;
}

function gdpsy_interactive_relation_diagnostics() {
	$keys = array( 'field_gdpsy_interactive_concepts', 'field_gdpsy_interactive_projects', 'field_gdpsy_portfolio_concept_interactives', 'field_gdpsy_portfolio_project_interactives' );
	$key = $_POST['field_key'] ?? '';
	if ( wp_doing_ajax() && ( $_POST['action'] ?? '' ) === 'acf/fields/relationship/query' && in_array( $key, $keys, true ) && current_user_can( 'manage_options' ) ) {
		register_shutdown_function( 'gdpsy_interactive_relation_log_failure', $key );
	}
}
add_action( 'admin_init', 'gdpsy_interactive_relation_diagnostics' );

function gdpsy_interactive_relation_log_failure( $key ) {
	$error = error_get_last();
	$fatal = $error && in_array( $error['type'], array( E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR, E_RECOVERABLE_ERROR ), true );
	if ( ! $fatal && (int) http_response_code() < 500 ) {
		return;
	}
	$detail = $fatal ? $error['message'] . ' in ' . $error['file'] . ':' . $error['line'] : 'HTTP ' . (int) http_response_code() . ' without a captured PHP fatal error';
	$version = defined( 'ACF_VERSION' ) ? ACF_VERSION : 'unknown';
	error_log( '[GDPSY relationship] field=' . $key . '; ACF=' . $version . '; PHP=' . PHP_VERSION . '; ' . str_replace( array( "\r", "\n" ), ' ', $detail ) );
}

foreach ( array( 'concept', 'project' ) as $gdpsy_relation_type ) {
	$gdpsy_relation_key = 'field_gdpsy_portfolio_' . $gdpsy_relation_type . '_interactives';
	add_filter( 'acf/load_value/key=' . $gdpsy_relation_key, 'gdpsy_portfolio_interactive_load', 10, 3 );
	add_filter( 'acf/update_value/key=' . $gdpsy_relation_key, 'gdpsy_portfolio_interactive_update', 10, 3 );
	add_filter( 'acf/fields/relationship/query/key=' . $gdpsy_relation_key, 'gdpsy_portfolio_interactive_query' );
}
unset( $gdpsy_relation_type, $gdpsy_relation_key );
