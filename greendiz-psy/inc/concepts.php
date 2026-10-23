<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function gdpsy_is_concept() {
	return is_singular( 'portfolio' ) && gdpsy_field( 'case-type', get_queried_object_id() ) === 'consept';
}

function gdpsy_concept_file( $post_id ) {
	$post = get_post( $post_id );
	if ( ! $post || $post->post_type !== 'portfolio' || gdpsy_field( 'case-type', $post_id ) !== 'consept' || post_password_required( $post ) ) {
		return '';
	}
	$slug = rawurldecode( $post->post_name );
	if ( ! preg_match( '/^[\p{L}\p{N}_-]+$/u', $slug ) ) {
		return '';
	}
	$directory = realpath( WP_CONTENT_DIR . '/concepts' );
	$file = $directory ? realpath( $directory . '/' . $slug . '.html' ) : false;
	return $file && dirname( $file ) === $directory && is_file( $file ) && is_readable( $file ) ? $file : '';
}

function gdpsy_concept_page() {
	$saved = gdpsy_option( 'concept-page' );
	$defaults = array(
		'notice_text' => 'Дальше концепт сайта: имена, тексты и контакты условные',
		'unique_title' => 'Каждый концепт существует в одном экземпляре.',
		'offer_note' => 'После покупки он уходит из портфолио — такого сайта больше ни у кого не будет.',
	);
	foreach ( $defaults as $key => $default ) {
		$value = is_array( $saved ) ? gdpsy_text( $saved[ $key ] ?? '' ) : '';
		$defaults[ $key ] = $value !== '' ? $value : $default;
	}
	return $defaults;
}

function gdpsy_concept_labels( $value, $labels = array() ) {
	if ( is_scalar( $value ) ) {
		$value = preg_split( '/\R+|,\s*/u', (string) $value );
	} elseif ( is_array( $value ) && ( isset( $value['label'] ) || isset( $value['value'] ) ) ) {
		$value = array( $value );
	}
	$result = array();
	foreach ( is_array( $value ) ? $value : array() as $item ) {
		if ( $item instanceof WP_Term ) {
			$text = $item->name;
		} elseif ( is_array( $item ) ) {
			$text = $item['label'] ?? $item['value'] ?? '';
		} elseif ( is_numeric( $item ) && ( $term = get_term( (int) $item ) ) && ! is_wp_error( $term ) ) {
			$text = $term->name;
		} else {
			$text = $item;
		}
		$text = gdpsy_text( $text );
		$text = gdpsy_text( $labels[ $text ] ?? $text );
		if ( $text !== '' ) {
			$result[] = $text;
		}
	}
	return array_values( array_unique( $result ) );
}

function gdpsy_concept_choices( $name, $group, $post_id ) {
	if ( ! function_exists( 'get_field_object' ) ) {
		return array();
	}
	$object = get_field_object( $group, $post_id );
	foreach ( is_array( $object ) ? ( $object['sub_fields'] ?? array() ) : array() as $field ) {
		if ( ( $field['name'] ?? '' ) === $name && is_array( $field['choices'] ?? null ) ) {
			return $field['choices'];
		}
	}
	$object = get_field_object( $name, $post_id );
	return is_array( $object ) && is_array( $object['choices'] ?? null ) ? $object['choices'] : array();
}

function gdpsy_concept_theme_css() {
	static $compiled = null;
	if ( $compiled !== null ) {
		return $compiled;
	}
	$css = '';
	foreach ( array( 'styles', 'theme', 'concept' ) as $name ) {
		$path = get_theme_file_path( 'css/' . $name . '.css' );
		if ( is_readable( $path ) ) {
			$css .= file_get_contents( $path ) . "\n";
		}
	}
	$css = strtr( $css, array( 'Onest' => 'GDPSY Onest', 'Lora' => 'GDPSY Lora', 'Playfair Display' => 'GDPSY Playfair Display' ) );
	preg_match_all( '/@font-face\s*\{[^}]+\}/s', $css, $faces );
	$fonts = str_replace( 'url(../fonts/', 'url(' . esc_url( get_theme_file_uri( 'fonts/' ) ), implode( "\n", $faces[0] ) );
	$css = preg_replace( '/@font-face\s*\{[^}]+\}/s', '', $css );
	$css = str_replace( "html[data-serif='lora']", ':host', $css );
	$css = preg_replace( '/\bhtml(?=\s*[{,])/', ':host', $css );
	$compiled = array( 'css' => $css, 'fonts' => $fonts );
	return $compiled;
}

function gdpsy_concept_styles() {
	$compiled = gdpsy_concept_theme_css();
	echo '<style>' . $compiled['css'] . '</style>';
}

function gdpsy_concept_insert( $html, $pattern, $insert ) {
	if ( ! preg_match( $pattern, $html, $match, PREG_OFFSET_CAPTURE ) ) {
		return false;
	}
	$position = $match[0][1] + strlen( $match[0][0] );
	return substr( $html, 0, $position ) . $insert . substr( $html, $position );
}

function gdpsy_concept_adminbar() {
	if ( ! is_admin_bar_showing() ) {
		return array( '', '' );
	}
	if ( class_exists( 'QM_Dispatchers' ) ) {
		$dispatcher = QM_Dispatchers::get( 'html' );
		if ( $dispatcher ) {
			$dispatcher->did_footer = true;
		}
	}
	wp_enqueue_style( 'admin-bar' );
	wp_enqueue_script( 'admin-bar' );
	ob_start();
	wp_print_styles( array( 'admin-bar' ) );
	echo '<style>html{margin-top:32px!important}@media(max-width:782px){html{margin-top:46px!important}}</style>';
	$head = ob_get_clean();
	ob_start();
	wp_admin_bar_render();
	wp_print_scripts( array( 'admin-bar' ) );
	return array( $head, ob_get_clean() );
}

function gdpsy_concept_noindex() {
	if ( gdpsy_is_concept() && ! headers_sent() ) {
		header( 'X-Robots-Tag: noindex, follow' );
	}
}
add_action( 'template_redirect', 'gdpsy_concept_noindex' );
add_filter( 'wp_robots', function ( $robots ) {
	if ( gdpsy_is_concept() ) {
		unset( $robots['index'], $robots['nofollow'] );
		$robots['noindex'] = true;
		$robots['follow'] = true;
	}
	return $robots;
} );

function gdpsy_render_concept( $post_id ) {
	if ( ! gdpsy_is_concept() || post_password_required( $post_id ) ) {
		return false;
	}
	$file = gdpsy_concept_file( $post_id );
	$html = $file !== '' ? file_get_contents( $file ) : '';
	$has_demo = is_string( $html ) && trim( $html ) !== '';
	if ( ! $has_demo ) {
		$html = '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>';
	}
	$raw = $has_demo && isset( $_GET['gdd-raw'] ) && is_string( $_GET['gdd-raw'] ) && wp_unslash( $_GET['gdd-raw'] ) === '1';
	$head = '<meta name="robots" content="noindex, follow"><title>' . esc_html( get_the_title( $post_id ) ) . '</title>';
	$shell = '';
	$footer = '';
	if ( ! $raw ) {
		foreach ( array( 'css/concept-stage.css' ) as $asset ) {
			$head .= '<link rel="stylesheet" href="' . esc_url( get_theme_file_uri( $asset ) ) . '?ver=' . esc_attr( gdpsy_asset_version( $asset ) ) . '">';
		}
		$compiled = gdpsy_concept_theme_css();
		$head .= '<style data-gdpsy-fonts>' . $compiled['fonts'] . '</style>';
		$config = array( 'url' => admin_url( 'admin-ajax.php' ), 'hasDemo' => $has_demo );
		$head .= '<script>window.GdpsyConceptConfig=' . wp_json_encode( $config, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ) . ';window.GdpsyFormConfig={url:window.GdpsyConceptConfig.url};</script>';
		foreach ( array( 'theme-scope', 'forms', 'contact', 'navigation', 'common', 'cookie', 'concept-shell' ) as $name ) {
			$asset = 'js/' . $name . '.js';
			$head .= '<script src="' . esc_url( get_theme_file_uri( $asset ) ) . '?ver=' . esc_attr( gdpsy_asset_version( $asset ) ) . '" defer></script>';
		}
		ob_start();
		get_template_part( 'template-parts/concept-shell', null, array( 'post_id' => $post_id, 'has_demo' => $has_demo ) );
		$shell = ob_get_clean();
		ob_start();
		get_template_part( 'template-parts/concept-details', null, array( 'post_id' => $post_id ) );
		$footer = ob_get_clean();
		list( $bar_head, $bar_body ) = gdpsy_concept_adminbar();
		$head .= $bar_head;
		$shell = $bar_body . $shell;
	}
	if ( ! preg_match( '/<head\b/i', $html ) || ! preg_match( '/<body\b/i', $html ) ) {
		$html = '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>' . $html . '</body></html>';
	}
	$html = preg_replace( '#<title\b[^>]*>.*?</title>#is', '', $html );
	$html = preg_replace( '#<meta\b(?=[^>]*\bname\s*=\s*["\x27]?(?:robots|googlebot|bingbot)\b)[^>]*>#i', '', $html );
	$html = gdpsy_concept_insert( $html, '/<head\b[^>]*>/i', $head );
	$html = gdpsy_concept_insert( $html, '/<body\b[^>]*>/i', $shell );
	$position = strripos( $html, '</body>' );
	$html = $position !== false ? substr( $html, 0, $position ) . $footer . substr( $html, $position ) : $html . $footer;
	status_header( 200 );
	nocache_headers();
	header( 'Content-Type: text/html; charset=' . get_option( 'blog_charset' ) );
	header( 'X-Robots-Tag: noindex, follow' );
	echo $html;
	return true;
}
