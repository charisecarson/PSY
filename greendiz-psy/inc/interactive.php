<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
require_once __DIR__ . '/interactive-relations.php';

function gdpsy_is_interactive() {
	return is_post_type_archive( 'interactive' ) || is_singular( 'interactive' );
}

function gdpsy_interactive_archive_url() {
	return get_post_type_archive_link( 'interactive' ) ?: home_url( '/interactive/' );
}

function gdpsy_interactive_goals() {
	return array(
		'pause'   => 'Сделать паузу',
		'notice'  => 'Заметить состояние',
		'express' => 'Найти слова',
		'reflect' => 'Разобраться в ситуации',
	);
}

function gdpsy_interactive_filter_definitions() {
	return array(
		'goal' => array( 'taxonomy' => 'gdpsy_i_goal', 'label' => 'Задача', 'all' => 'Все задачи' ),
		'topic' => array( 'taxonomy' => 'gdpsy_i_topic', 'label' => 'Тема', 'all' => 'Все темы' ),
		'type' => array( 'taxonomy' => 'gdpsy_i_type', 'label' => 'Тип', 'all' => 'Все типы' ),
		'approach' => array( 'taxonomy' => 'gdpsy_i_approach', 'label' => 'Подход и техники', 'all' => 'Все подходы и техники' ),
	);
}

function gdpsy_interactive_filter_options() {
	static $options = null;
	if ( $options !== null ) {
		return $options;
	}
	global $wpdb;
	$legacy_goals = $wpdb->get_col( $wpdb->prepare( "SELECT DISTINCT gdpsy_m.meta_value FROM {$wpdb->postmeta} gdpsy_m INNER JOIN {$wpdb->posts} gdpsy_p ON gdpsy_p.ID = gdpsy_m.post_id WHERE gdpsy_m.meta_key = %s AND gdpsy_p.post_type = %s AND gdpsy_p.post_status = %s", 'interactive_details_goal', 'interactive', 'publish' ) );
	$options = array();
	foreach ( gdpsy_interactive_filter_definitions() as $key => $definition ) {
		$options[ $key ] = array();
		if ( ! taxonomy_exists( $definition['taxonomy'] ) ) {
			continue;
		}
		$terms = get_terms( array( 'taxonomy' => $definition['taxonomy'], 'hide_empty' => false, 'orderby' => 'name', 'order' => 'ASC' ) );
		if ( ! is_wp_error( $terms ) ) {
			foreach ( $terms as $term ) {
				if ( (int) $term->count > 0 || ( $key === 'goal' && in_array( $term->slug, $legacy_goals, true ) ) ) {
					$options[ $key ][ $term->slug ] = $term->name;
				}
			}
		}
	}
	return $options;
}

function gdpsy_interactive_reference() {
	static $groups = null;
	if ( $groups !== null ) {
		return $groups;
	}
	$groups = array();
	$definitions = gdpsy_interactive_filter_definitions();
	$options = gdpsy_interactive_filter_options();
	$hints = array(
		'goal' => 'Что вы получаете или делаете с помощью инструмента.',
		'topic' => 'О чём ваша ситуация.',
		'type' => 'Как устроен инструмент и что вы в нём делаете.',
		'approach' => 'На какой метод опирается инструмент.',
	);
	foreach ( array( 'goal', 'topic', 'type', 'approach' ) as $key ) {
		if ( empty( $definitions[ $key ] ) || empty( $options[ $key ] ) ) {
			continue;
		}
		$terms = get_terms( array( 'taxonomy' => $definitions[ $key ]['taxonomy'], 'hide_empty' => false, 'orderby' => 'name', 'order' => 'ASC' ) );
		$items = array();
		foreach ( is_wp_error( $terms ) ? array() : $terms as $term ) {
			if ( ! isset( $options[ $key ][ $term->slug ] ) ) {
				continue;
			}
			$items[] = array(
				'slug' => $term->slug,
				'name' => $term->name,
				'description' => gdpsy_text( $term->description ),
				'url' => add_query_arg( urlencode_deep( array( $key => array( $term->slug ) ) ), gdpsy_interactive_archive_url() ),
			);
		}
		if ( $items ) {
			$groups[ $key ] = array( 'label' => $definitions[ $key ]['label'], 'hint' => $hints[ $key ], 'items' => $items );
		}
	}
	return $groups;
}

function gdpsy_interactive_reference_schema() {
	$groups = gdpsy_interactive_reference();
	if ( ! $groups ) {
		return array();
	}
	$archive = gdpsy_interactive_archive_url();
	$graph = array();
	foreach ( $groups as $key => $group ) {
		$set_id = $archive . '#gz-reference-' . $key;
		$terms = array();
		foreach ( $group['items'] as $item ) {
			$term = array(
				'@type' => 'DefinedTerm',
				'name' => $item['name'],
				'termCode' => $item['slug'],
				'url' => $item['url'],
				'inDefinedTermSet' => array( '@id' => $set_id ),
			);
			if ( $item['description'] !== '' ) {
				$term['description'] = $item['description'];
			}
			$terms[] = $term;
		}
		$graph[] = array(
			'@type' => 'DefinedTermSet',
			'@id' => $set_id,
			'name' => $group['label'] . ': фильтр каталога интерактивов',
			'description' => $group['hint'],
			'url' => $archive . '#gz-interactive-reference',
			'inLanguage' => 'ru',
			'hasDefinedTerm' => $terms,
		);
	}
	return array( '@context' => 'https://schema.org', '@graph' => $graph );
}

function gdpsy_interactive_reference_schema_output() {
	if ( ! is_post_type_archive( 'interactive' ) || is_paged() || gdpsy_interactive_is_selection() || array_filter( gdpsy_interactive_filters() ) ) {
		return;
	}
	$schema = gdpsy_interactive_reference_schema();
	$json = $schema ? wp_json_encode( $schema, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ) : false;
	if ( $json !== false ) {
		echo '<script type="application/ld+json" class="gdpsy-interactive-reference-schema">' . $json . '</script>' . "\n";
	}
}
add_action( 'wp_head', 'gdpsy_interactive_reference_schema_output', 30 );

function gdpsy_interactive_filters() {
	$filters = array();
	foreach ( gdpsy_interactive_filter_options() as $key => $options ) {
		$raw = isset( $_GET[ $key ] ) ? wp_unslash( $_GET[ $key ] ) : array();
		$raw = is_array( $raw ) ? $raw : array( $raw );
		$values = array();
		foreach ( array_slice( $raw, 0, 50 ) as $value ) {
			if ( is_string( $value ) && isset( $options[ $value ] ) && ! in_array( $value, $values, true ) ) {
				$values[] = $value;
			}
		}
		$filters[ $key ] = $values;
	}
	return $filters;
}

function gdpsy_interactive_query( $query ) {
	if ( is_admin() || ! $query->is_main_query() || ! $query->is_post_type_archive( 'interactive' ) ) {
		return;
	}
	$query->set( 'posts_per_page', 12 );
	if ( gdpsy_interactive_is_selection() ) {
		$ids = gdpsy_interactive_saved_ids();
		$query->set( 'post__in', $ids ?: array( 0 ) );
	}
	$query->set( 'post_status', 'publish' );
	$query->set( 'has_password', false );
	$query->set( 'orderby', array( 'title' => 'ASC', 'ID' => 'ASC' ) );
	$query->set( '_gdpsy_interactive_catalog', true );
	$query->set( '_gdpsy_interactive_filters', gdpsy_interactive_filters() );
}
add_action( 'pre_get_posts', 'gdpsy_interactive_query' );

function gdpsy_interactive_tax_match_sql( $taxonomy, $slug ) {
	global $wpdb;
	return $wpdb->prepare( "EXISTS (SELECT 1 FROM {$wpdb->term_relationships} gdpsy_tr INNER JOIN {$wpdb->term_taxonomy} gdpsy_tt ON gdpsy_tt.term_taxonomy_id = gdpsy_tr.term_taxonomy_id INNER JOIN {$wpdb->terms} gdpsy_term ON gdpsy_term.term_id = gdpsy_tt.term_id WHERE gdpsy_tr.object_id = {$wpdb->posts}.ID AND gdpsy_tt.taxonomy = %s AND gdpsy_term.slug = %s)", $taxonomy, $slug );
}

function gdpsy_interactive_goal_match_sql( $slug ) {
	global $wpdb;
	$match = gdpsy_interactive_tax_match_sql( 'gdpsy_i_goal', $slug );
	$unassigned = $wpdb->prepare( "NOT EXISTS (SELECT 1 FROM {$wpdb->term_relationships} gdpsy_empty_tr INNER JOIN {$wpdb->term_taxonomy} gdpsy_empty_tt ON gdpsy_empty_tt.term_taxonomy_id = gdpsy_empty_tr.term_taxonomy_id WHERE gdpsy_empty_tr.object_id = {$wpdb->posts}.ID AND gdpsy_empty_tt.taxonomy = %s)", 'gdpsy_i_goal' );
	$legacy = $wpdb->prepare( "EXISTS (SELECT 1 FROM {$wpdb->postmeta} gdpsy_legacy WHERE gdpsy_legacy.post_id = {$wpdb->posts}.ID AND gdpsy_legacy.meta_key = %s AND gdpsy_legacy.meta_value = %s)", 'interactive_details_goal', $slug );
	return '(' . $match . ' OR (' . $unassigned . ' AND ' . $legacy . '))';
}

function gdpsy_interactive_priority_sql() {
	global $wpdb;
	return $wpdb->prepare( "COALESCE((SELECT CASE WHEN LENGTH(gdpsy_priority.meta_value) = 1 AND gdpsy_priority.meta_value IN ('0', '1', '2', '3') THEN CAST(gdpsy_priority.meta_value AS UNSIGNED) ELSE 1 END FROM {$wpdb->postmeta} gdpsy_priority WHERE gdpsy_priority.post_id = {$wpdb->posts}.ID AND gdpsy_priority.meta_key = %s ORDER BY gdpsy_priority.meta_id DESC LIMIT 1), 1)", 'interactive_details_priority' );
}

function gdpsy_interactive_catalog_clauses( $clauses, $query ) {
	if ( ! $query->get( '_gdpsy_interactive_catalog' ) ) {
		return $clauses;
	}
	global $wpdb;
	$filters = $query->get( '_gdpsy_interactive_filters' );
	foreach ( gdpsy_interactive_filter_definitions() as $key => $definition ) {
		$slugs = is_array( $filters ) && is_array( $filters[ $key ] ?? null ) ? $filters[ $key ] : array();
		$matches = array();
		foreach ( $slugs as $slug ) {
			if ( ! is_string( $slug ) || $slug === '' ) {
				continue;
			}
			$matches[] = $key === 'goal' ? gdpsy_interactive_goal_match_sql( $slug ) : gdpsy_interactive_tax_match_sql( $definition['taxonomy'], $slug );
		}
		if ( $matches ) {
			$clauses['where'] .= ' AND (' . implode( ' OR ', $matches ) . ')';
		}
	}
	$clauses['orderby'] = gdpsy_interactive_priority_sql() . " DESC, {$wpdb->posts}.post_title ASC, {$wpdb->posts}.ID ASC";
	return $clauses;
}
add_filter( 'posts_clauses', 'gdpsy_interactive_catalog_clauses', 10, 2 );

function gdpsy_interactive_goal_label( $post_id, $fallback ) {
	$terms = taxonomy_exists( 'gdpsy_i_goal' ) ? get_the_terms( $post_id, 'gdpsy_i_goal' ) : false;
	if ( ! $terms || is_wp_error( $terms ) ) {
		return $fallback;
	}
	$labels = wp_list_pluck( $terms, 'name' );
	sort( $labels, SORT_STRING );
	return implode( ' · ', $labels );
}

function gdpsy_interactive_portfolio_query( $args ) {
	$args['post_type'] = array( 'portfolio' );
	$args['post_status'] = 'publish';
	$args['has_password'] = false;
	$condition = array( 'key' => 'case-type', 'value' => array( 'consept', 'project' ), 'compare' => 'IN' );
	$args['meta_query'] = empty( $args['meta_query'] ) ? array( $condition ) : array( 'relation' => 'AND', $args['meta_query'], $condition );
	return $args;
}
add_filter( 'acf/fields/relationship/query/key=field_gdpsy_interactive_concepts', 'gdpsy_interactive_portfolio_query' );

function gdpsy_interactive_prose( $value ) {
	if ( ! is_string( $value ) ) {
		return '';
	}
	$html = wp_kses_post( wpautop( $value ) );
	if ( trim( wp_strip_all_tags( $html ) ) === '' ) {
		return '';
	}
	$site = wp_parse_url( home_url(), PHP_URL_HOST );
	$tags = new WP_HTML_Tag_Processor( $html );
	while ( $tags->next_tag( 'a' ) ) {
		$href = $tags->get_attribute( 'href' );
		$parts = is_string( $href ) ? wp_parse_url( $href ) : false;
		if ( ! $parts || empty( $parts['host'] ) || strcasecmp( $parts['host'], (string) $site ) === 0 || ! in_array( $parts['scheme'] ?? 'https', array( 'http', 'https' ), true ) ) {
			continue;
		}
		$tags->set_attribute( 'target', '_blank' );
		$tags->set_attribute( 'rel', 'noopener noreferrer' );
	}
	return $tags->get_updated_html();
}

function gdpsy_interactive_frames( $rows ) {
	$frames = array();
	foreach ( is_array( $rows ) ? $rows : array() as $row ) {
		$image = is_array( $row ) ? ( $row['image'] ?? 0 ) : 0;
		$id = absint( is_array( $image ) ? ( $image['ID'] ?? 0 ) : $image );
		if ( $id > 0 && wp_attachment_is_image( $id ) ) {
			$frames[] = array( 'id' => $id, 'alt' => gdpsy_text( $row['alt'] ?? '' ) );
		}
	}
	return $frames;
}

function gdpsy_interactive_frame_image( $id, $alt, $first ) {
	$image = wp_get_attachment_image_src( $id, 'full' );
	if ( ! $image ) {
		return '';
	}
	$size = $image[1] > 0 && $image[2] > 0 ? ' width="' . (int) $image[1] . '" height="' . (int) $image[2] . '"' : '';
	return '<img src="' . esc_url( $image[0] ) . '"' . $size . ' alt="' . esc_attr( $alt ) . '" loading="' . ( $first ? 'eager' : 'lazy' ) . '" decoding="async"' . ( $first ? ' fetchpriority="high"' : '' ) . '>';
}

function gdpsy_interactive_demo_label( $post_id, $custom ) {
	$custom = mb_substr( gdpsy_text( $custom ), 0, 40 );
	if ( $custom !== '' ) {
		return $custom;
	}
	$labels = array(
		'quiz' => 'Пройти квиз',
		'questionnaire' => 'Пройти опрос',
		'test-screening' => 'Пройти тест',
		'exercise' => 'Попробовать упражнение',
		'practice' => 'Попробовать практику',
		'journal' => 'Открыть дневник',
		'game' => 'Попробовать игру',
		'map' => 'Открыть карту',
		'planner' => 'Составить план',
		'checklist' => 'Открыть чек-лист',
	);
	$terms = taxonomy_exists( 'gdpsy_i_type' ) ? get_the_terms( $post_id, 'gdpsy_i_type' ) : false;
	foreach ( is_array( $terms ) ? $terms : array() as $term ) {
		if ( isset( $labels[ $term->slug ] ) ) {
			return $labels[ $term->slug ];
		}
	}
	return 'Попробовать';
}

function gdpsy_interactive_data( $post_id, $full = true ) {
	$raw = gdpsy_field( 'interactive_details', $post_id );
	$raw = is_array( $raw ) ? $raw : array();
	$data = array();
	foreach ( array( 'summary', 'goal' ) as $key ) {
		$data[ $key ] = gdpsy_text( $raw[ $key ] ?? '' );
	}
	$data['goal_label'] = gdpsy_interactive_goal_label( $post_id, gdpsy_interactive_goals()[ $data['goal'] ] ?? '' );
	$price = $raw['price'] ?? null;
	$data['price'] = is_scalar( $price ) && is_numeric( $price ) && is_finite( (float) $price ) && (float) $price >= 0 ? (float) $price : null;
	$data['price_from'] = in_array( $raw['price_from'] ?? false, array( true, 1, '1' ), true );
	$data['scenario'] = '';
	$data['demo_label'] = '';
	$data['frames'] = array();
	$data['time'] = '';
	$data['sections'] = array();
	$data['concepts'] = array();
	$data['projects'] = array();
	if ( ! $full ) {
		return $data;
	}
	$data['scenario'] = gdpsy_interactive_prose( $raw['scenario'] ?? '' );
	$data['demo_label'] = gdpsy_interactive_demo_label( $post_id, $raw['demo_label'] ?? '' );
	$data['frames'] = gdpsy_interactive_frames( $raw['frames'] ?? array() );
	$data['time'] = gdpsy_text( $raw['facts_time'] ?? '' );
	foreach ( array( 'basis_ref' => 'На чём основан', 'sources' => 'Источники', 'privacy' => 'Приватность' ) as $key => $label ) {
		$html = gdpsy_interactive_prose( $raw[ $key ] ?? '' );
		if ( $html !== '' ) {
			$data['sections'][] = array( 'key' => $key, 'label' => $label, 'html' => $html );
		}
	}
	$data['concepts'] = gdpsy_interactive_portfolio( $post_id, 'consept' );
	$data['projects'] = gdpsy_interactive_portfolio( $post_id, 'project' );
	return $data;
}

function gdpsy_interactive_price( $data ) {
	if ( $data['price'] === null ) {
		return 'Стоимость уточняется';
	}
	$decimals = floor( $data['price'] ) === $data['price'] ? 0 : 2;
	return ( $data['price_from'] ? 'от ' : '' ) . number_format_i18n( $data['price'], $decimals ) . ' ₽';
}

function gdpsy_interactive_contact_message() {
	return 'Здравствуйте, Анастасия! Хочу обсудить подключение интерактива «' . gdpsy_text( get_the_title( get_queried_object_id() ) ) . '» к моему сайту.';
}

function gdpsy_interactive_breadcrumbs( $post_id = 0 ) {
	$items = array( array( 'title' => 'Главная', 'url' => home_url( '/' ) ) );
	$items[] = array( 'title' => 'Интерактивы', 'url' => $post_id ? gdpsy_interactive_archive_url() : '' );
	return $items;
}

function gdpsy_interactive_menu_current( $classes, $item ) {
	if ( ! is_singular( 'interactive' ) || ! is_string( $item->url ) ) {
		return $classes;
	}
	$path = static fn( $url ) => untrailingslashit( (string) wp_parse_url( $url, PHP_URL_PATH ) );
	$host = wp_parse_url( $item->url, PHP_URL_HOST );
	if ( ( $host === null || strcasecmp( (string) $host, (string) wp_parse_url( home_url(), PHP_URL_HOST ) ) === 0 ) && $path( $item->url ) === $path( gdpsy_interactive_archive_url() ) ) {
		$classes[] = 'current-menu-item';
	}
	return array_unique( $classes );
}
add_filter( 'nav_menu_css_class', 'gdpsy_interactive_menu_current', 10, 2 );

function gdpsy_interactive_demo_file( $post_id ) {
	$post = get_post( $post_id );
	if ( ! $post || $post->post_type !== 'interactive' || post_password_required( $post ) ) { return ''; }
	return gdpsy_demo_file( 'interactives', rawurldecode( $post->post_name ) );
}

function gdpsy_interactive_demo_html( $post_id ) {
	static $documents = array();
	if ( post_password_required( $post_id ) ) {
		return '';
	}
	if ( ! isset( $documents[ $post_id ] ) ) {
		$file = gdpsy_interactive_demo_file( $post_id );
		$html = $file !== '' ? gdpsy_demo_html( $file, 'interactives' ) : '';
		$valid = is_string( $html ) && preg_match( '/<head\b[^>]*>/i', $html ) && preg_match( '/<body\b[^>]*>(.*?)<\/body>/is', $html, $body ) && trim( $body[1] ) !== '';
		$documents[ $post_id ] = $valid ? $html : '';
	}
	return $documents[ $post_id ];
}

function gdpsy_interactive_render_demo() {
	if ( ! is_singular( 'interactive' ) || ! isset( $_GET['gdpsy-interactive-demo'] ) || ! is_string( $_GET['gdpsy-interactive-demo'] ) || wp_unslash( $_GET['gdpsy-interactive-demo'] ) !== '1' ) { return; }
	$html = gdpsy_interactive_demo_html( get_queried_object_id() );
	$valid = $html !== '';
	if ( $valid ) {
		$html = preg_replace( '#<link\b[^>]*href\s*=\s*[\x22\x27](?:https?:)?//fonts\.(?:googleapis|gstatic)\.com[^\x22\x27]*[\x22\x27][^>]*>#i', '', $html );
		$fonts = '<style data-gdpsy-fonts>' . gdpsy_shadow_css( 'interactive', array( 'styles' ) )['fonts'] . '</style>';
		$html = preg_replace_callback( '/<head\b[^>]*>/i', function ( $match ) use ( $fonts ) { return $match[0] . $fonts; }, $html, 1 );
	} else {
		$html = '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><p>Демонстрация сейчас недоступна.</p></body></html>';
	}
	status_header( $valid ? 200 : 404 );
	nocache_headers();
	header( 'Content-Type: text/html; charset=utf-8' );
	header( 'X-Robots-Tag: noindex, follow' );
	header( 'X-Frame-Options: SAMEORIGIN' );
	header( "Content-Security-Policy: frame-ancestors 'self'", false );
	echo $html;
	exit;
}
add_action( 'template_redirect', 'gdpsy_interactive_render_demo', 0 );

function gdpsy_interactive_saved_ids() {
	$value = isset( $_GET['selection_ids'] ) && is_string( $_GET['selection_ids'] ) ? wp_unslash( $_GET['selection_ids'] ) : '';
	if ( strlen( $value ) > 20000 || ! preg_match( '/^\d*(?:,\d+)*$/D', $value ) ) { return array(); }
	return array_slice( array_values( array_unique( array_filter( array_map( 'absint', explode( ',', $value ) ) ) ) ), 0, 1000 );
}

function gdpsy_interactive_is_selection() {
	return isset( $_GET['selection'] ) && is_string( $_GET['selection'] ) && $_GET['selection'] === '1';
}

function gdpsy_interactive_titles() {
	$titles = array();
	foreach ( get_posts( array( 'post_type' => 'interactive', 'post_status' => 'publish', 'has_password' => false, 'posts_per_page' => 500, 'no_found_rows' => true, 'orderby' => 'title', 'order' => 'ASC' ) ) as $post ) {
		$titles[ $post->ID ] = gdpsy_text( get_the_title( $post ) );
	}
	return $titles;
}

function gdpsy_interactive_save_button( $post_id, $icon = false ) {
	if ( $icon ) {
		printf( '<button class="gz-interactive-save gz-interactive-save--icon" type="button" data-interactive-save="%d" data-save-icon aria-label="В подборку" title="В подборку" aria-pressed="false" hidden><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg></button>', absint( $post_id ) );
		return;
	}
	printf( '<button class="gz-interactive-save gz-button gz-button--outline" type="button" data-interactive-save="%d" aria-pressed="false" hidden>В подборку</button>', absint( $post_id ) );
}
