<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const GDPSY_INTERACTIVE_TERMS_VERSION = '1';

function gdpsy_interactive_term_sources() {
	return array(
		'gdpsy_i_topic'    => 'gdpsy_c_specialty',
		'gdpsy_i_approach' => 'gdpsy_c_approach',
	);
}

function gdpsy_interactive_legacy_terms() {
	return array(
		'gdpsy_i_topic' => array(
			'life-difficulties'    => 'stress-life',
			'traumatic-experience' => 'trauma',
			'self-reflection'      => 'self-esteem',
			'самоанализ'           => 'self-esteem',
		),
		'gdpsy_i_approach' => array(
			'act'                           => 'third-wave',
			'dbt'                           => 'third-wave',
			'дбт'                           => 'third-wave',
			'sleep-hygiene'                 => 'psychoeducation',
			'гигиена сна'                   => 'psychoeducation',
			'breathing'                     => 'mindfulness',
			'дыхательная практика'          => 'mindfulness',
			'behavioral-activation'         => 'cbt',
			'поведенческая активация'       => 'cbt',
			'progressive-muscle-relaxation' => 'mindfulness',
			'прогрессивная мышечная релаксация' => 'mindfulness',
		),
	);
}

function gdpsy_lower( $text ) {
	return function_exists( 'mb_strtolower' ) ? mb_strtolower( $text, 'UTF-8' ) : strtolower( $text );
}

function gdpsy_sync_interactive_terms() {
	$defaults = gdpsy_concept_default_terms();
	$legacy   = gdpsy_interactive_legacy_terms();
	$report   = array( 'created' => 0, 'updated' => 0, 'merged' => 0, 'left' => array(), 'errors' => array() );
	foreach ( gdpsy_interactive_term_sources() as $taxonomy => $source ) {
		if ( ! taxonomy_exists( $taxonomy ) || empty( $defaults[ $source ] ) ) {
			$report['errors'][] = 'нет таксономии ' . $taxonomy;
			continue;
		}
		$targets = array();
		foreach ( $defaults[ $source ] as $slug => $term ) {
			list( $name, $description ) = $term;
			$existing = get_term_by( 'slug', $slug, $taxonomy );
			if ( ! $existing ) {
				$existing = get_term_by( 'name', $name, $taxonomy );
			}
			if ( $existing ) {
				if ( $existing->slug !== $slug || $existing->name !== $name || $existing->description !== $description ) {
					$result = wp_update_term( $existing->term_id, $taxonomy, array( 'name' => $name, 'slug' => $slug, 'description' => $description ) );
					if ( is_wp_error( $result ) ) {
						$report['errors'][] = $name . ': ' . $result->get_error_message();
						continue;
					}
					$report['updated']++;
				}
				$targets[ $slug ] = (int) $existing->term_id;
				continue;
			}
			$result = wp_insert_term( $name, $taxonomy, array( 'slug' => $slug, 'description' => $description ) );
			if ( is_wp_error( $result ) ) {
				$report['errors'][] = $name . ': ' . $result->get_error_message();
				continue;
			}
			$targets[ $slug ] = (int) $result['term_id'];
			$report['created']++;
		}
		$terms = get_terms( array( 'taxonomy' => $taxonomy, 'hide_empty' => false ) );
		foreach ( is_wp_error( $terms ) ? array() : $terms as $term ) {
			if ( in_array( (int) $term->term_id, $targets, true ) ) {
				continue;
			}
			$key = isset( $legacy[ $taxonomy ][ $term->slug ] ) ? $term->slug : gdpsy_lower( $term->name );
			$to  = $legacy[ $taxonomy ][ $key ] ?? '';
			if ( $to === '' || empty( $targets[ $to ] ) ) {
				$report['left'][] = $term->name;
				continue;
			}
			foreach ( get_objects_in_term( $term->term_id, $taxonomy ) as $object_id ) {
				wp_set_object_terms( (int) $object_id, array( $targets[ $to ] ), $taxonomy, true );
			}
			if ( is_wp_error( wp_delete_term( $term->term_id, $taxonomy ) ) ) {
				$report['errors'][] = 'не удалось удалить «' . $term->name . '»';
				continue;
			}
			$report['merged']++;
		}
	}
	return $report;
}

function gdpsy_maybe_sync_interactive_terms() {
	if ( ! is_admin() || ! current_user_can( 'manage_categories' ) || get_option( 'gdpsy_interactive_terms_synced' ) === GDPSY_INTERACTIVE_TERMS_VERSION ) {
		return;
	}
	$report = gdpsy_sync_interactive_terms();
	if ( ! $report['errors'] ) {
		update_option( 'gdpsy_interactive_terms_synced', GDPSY_INTERACTIVE_TERMS_VERSION, false );
	}
	update_option( 'gdpsy_interactive_terms_report', $report, false );
}
add_action( 'init', 'gdpsy_maybe_sync_interactive_terms', 25 );

function gdpsy_interactive_terms_notice() {
	$report = get_option( 'gdpsy_interactive_terms_report' );
	if ( ! is_array( $report ) || ! current_user_can( 'manage_categories' ) ) {
		return;
	}
	delete_option( 'gdpsy_interactive_terms_report' );
	$text = sprintf(
		'Таксономии интерактивов («Тема» и «Подходы и техники») приведены к спискам концептов: создано %d, обновлено %d, объединено со старыми %d.',
		(int) ( $report['created'] ?? 0 ),
		(int) ( $report['updated'] ?? 0 ),
		(int) ( $report['merged'] ?? 0 )
	);
	if ( ! empty( $report['left'] ) ) {
		$text .= ' Старые значения без соответствия оставлены как есть: ' . implode( ', ', array_map( 'strval', $report['left'] ) ) . '.';
	}
	$class = empty( $report['errors'] ) ? 'notice-success' : 'notice-error';
	if ( ! empty( $report['errors'] ) ) {
		$text .= ' Ошибки: ' . implode( '; ', array_map( 'strval', $report['errors'] ) ) . '. Синхронизация повторится при следующем заходе в админку.';
	}
	echo '<div class="notice ' . esc_attr( $class ) . ' is-dismissible"><p>' . esc_html( $text ) . '</p></div>';
}
add_action( 'admin_notices', 'gdpsy_interactive_terms_notice' );
