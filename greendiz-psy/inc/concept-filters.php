<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function gdpsy_concept_filter_definitions() {
	return array(
		'specialty' => array( 'taxonomy' => 'gdpsy_c_specialty', 'label' => 'Специализация' ),
		'mood'      => array( 'taxonomy' => 'gdpsy_c_mood', 'label' => 'Настроение' ),
		'approach'  => array( 'taxonomy' => 'gdpsy_c_approach', 'label' => 'Подходы и техники' ),
		'itype'     => array( 'taxonomy' => 'gdpsy_i_type', 'label' => 'Тип интерактива', 'derived' => true ),
	);
}

function gdpsy_concept_default_terms() {
	return array(
		'gdpsy_c_specialty' => array(
			'relationships'       => 'Отношения',
			'parenting'           => 'Родительство',
			'addictions'          => 'Зависимости',
			'career'              => 'Карьера',
			'traumatic-experience' => 'Травматический опыт',
			'mental-state'        => 'Психическое состояние',
			'life-difficulties'   => 'Стресс и жизненные трудности',
			'self-reflection'     => 'Самоанализ',
		),
		'gdpsy_c_mood' => array(
			'warm'        => 'Тёплое',
			'calm'        => 'Спокойное',
			'strict'      => 'Строгое',
			'playful'     => 'Игривое',
			'editorial'   => 'Редакционное',
			'dynamic'     => 'Динамичное',
			'minimalist'  => 'Минималистичное',
			'traditional' => 'Традиционное',
		),
		'gdpsy_c_approach' => array(
			'act'                          => 'ACT',
			'mindfulness'                  => 'Mindfulness',
			'sleep-hygiene'                => 'Гигиена сна',
			'dbt'                          => 'ДБТ',
			'breathing'                    => 'Дыхательная практика',
			'cbt'                          => 'КПТ',
			'behavioral-activation'        => 'Поведенческая активация',
			'progressive-muscle-relaxation' => 'Прогрессивная мышечная релаксация',
			'psychoeducation'              => 'Психообразование',
			'body-oriented'                => 'Телесно-ориентированная терапия',
		),
	);
}

function gdpsy_register_concept_taxonomies() {
	$names = array(
		'gdpsy_c_specialty' => array( 'Специализации', 'Специализация' ),
		'gdpsy_c_mood'      => array( 'Настроения сайта', 'Настроение сайта' ),
		'gdpsy_c_approach'  => array( 'Подходы и техники', 'Подход и техники' ),
	);
	foreach ( $names as $taxonomy => $label ) {
		register_taxonomy( $taxonomy, array( 'portfolio' ), array(
			'labels' => array(
				'name'          => $label[0],
				'singular_name' => $label[1],
				'menu_name'     => $label[0],
				'all_items'     => $label[0],
				'edit_item'     => 'Редактировать значение',
				'update_item'   => 'Обновить значение',
				'add_new_item'  => 'Добавить значение',
				'new_item_name' => 'Название нового значения',
				'search_items'  => 'Поиск значений',
				'not_found'     => 'Значения не найдены',
				'no_terms'      => 'Значения не выбраны',
			),
			'public'             => false,
			'publicly_queryable' => false,
			'hierarchical'       => false,
			'show_ui'            => true,
			'show_in_menu'       => true,
			'show_in_nav_menus'  => false,
			'show_in_rest'       => false,
			'show_tagcloud'      => false,
			'show_in_quick_edit' => false,
			'show_admin_column'  => false,
			'meta_box_cb'        => false,
			'rewrite'            => false,
			'query_var'          => false,
			'capabilities'       => array(
				'manage_terms' => 'manage_categories',
				'edit_terms'   => 'manage_categories',
				'delete_terms' => 'manage_categories',
				'assign_terms' => 'edit_posts',
			),
		) );
	}
}
add_action( 'init', 'gdpsy_register_concept_taxonomies' );

function gdpsy_seed_concept_terms() {
	if ( ! is_admin() || ! current_user_can( 'manage_categories' ) || get_option( 'gdpsy_concept_terms_seeded' ) === '1' ) {
		return;
	}
	$failed = false;
	foreach ( gdpsy_concept_default_terms() as $taxonomy => $terms ) {
		if ( ! taxonomy_exists( $taxonomy ) ) {
			$failed = true;
			continue;
		}
		foreach ( $terms as $slug => $name ) {
			if ( term_exists( $slug, $taxonomy ) ) {
				continue;
			}
			if ( is_wp_error( wp_insert_term( $name, $taxonomy, array( 'slug' => $slug ) ) ) ) {
				$failed = true;
			}
		}
	}
	if ( ! $failed ) {
		update_option( 'gdpsy_concept_terms_seeded', '1', false );
	}
}
add_action( 'init', 'gdpsy_seed_concept_terms', 20 );

function gdpsy_concept_terms( $post_id ) {
	static $cache = array();
	$post_id = absint( $post_id );
	if ( isset( $cache[ $post_id ] ) ) {
		return $cache[ $post_id ];
	}
	$result = array();
	foreach ( gdpsy_concept_filter_definitions() as $key => $definition ) {
		$result[ $key ] = array();
		if ( ! empty( $definition['derived'] ) || ! taxonomy_exists( $definition['taxonomy'] ) ) {
			continue;
		}
		$terms = get_the_terms( $post_id, $definition['taxonomy'] );
		foreach ( $terms && ! is_wp_error( $terms ) ? $terms : array() as $term ) {
			$result[ $key ][ $term->slug ] = $term->name;
		}
	}
	if ( taxonomy_exists( 'gdpsy_i_type' ) && function_exists( 'gdpsy_portfolio_interactives' ) ) {
		foreach ( gdpsy_portfolio_interactives( $post_id, 'consept', true ) as $interactive_id ) {
			$terms = get_the_terms( $interactive_id, 'gdpsy_i_type' );
			foreach ( $terms && ! is_wp_error( $terms ) ? $terms : array() as $term ) {
				$result['itype'][ $term->slug ] = $term->name;
			}
		}
	}
	foreach ( $result as $key => $terms ) {
		asort( $terms, SORT_STRING );
		$result[ $key ] = $terms;
	}
	$cache[ $post_id ] = $result;
	return $result;
}

function gdpsy_concept_term_groups( $post_id ) {
	$terms = gdpsy_concept_terms( $post_id );
	$groups = array();
	foreach ( gdpsy_concept_filter_definitions() as $key => $definition ) {
		if ( ! empty( $terms[ $key ] ) ) {
			$groups[ $key ] = array( 'label' => $definition['label'], 'terms' => array_values( $terms[ $key ] ) );
		}
	}
	return $groups;
}

function gdpsy_concept_tag_list( $post_id ) {
	$tags = array();
	foreach ( gdpsy_concept_term_groups( $post_id ) as $group ) {
		$tags = array_merge( $tags, $group['terms'] );
	}
	return $tags;
}

function gdpsy_concept_filter_options( array $posts ) {
	$options = array();
	foreach ( gdpsy_concept_filter_definitions() as $key => $definition ) {
		$options[ $key ] = array();
	}
	foreach ( $posts as $post ) {
		foreach ( gdpsy_concept_terms( $post->ID ) as $key => $terms ) {
			$options[ $key ] += $terms;
		}
	}
	foreach ( $options as $key => $terms ) {
		asort( $terms, SORT_STRING );
		$options[ $key ] = $terms;
	}
	return $options;
}

function gdpsy_concept_filter_attrs( $post_id ) {
	$html = '';
	foreach ( gdpsy_concept_terms( $post_id ) as $key => $terms ) {
		$html .= ' data-filter-' . esc_attr( $key ) . '="' . esc_attr( implode( ' ', array_keys( $terms ) ) ) . '"';
	}
	return $html;
}
