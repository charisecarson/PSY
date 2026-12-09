<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function gdpsy_analytics_allowed() {
	return ! is_singular( 'interactive' ) && ! gdpsy_is_concept() && ! isset( $_GET['gdpsy-interactive-demo'] ) && ! isset( $_GET['gdd-raw'] );
}

function gdpsy_metrika_id() {
	$code = gdpsy_option_text( 'yandeks_metrika' );
	$id = 0;
	if ( preg_match( '/\bym\s*\(\s*[\x22\x27]?(\d+)[\x22\x27]?\s*,\s*[\x22\x27]init[\x22\x27]/', $code, $match ) || preg_match( '#mc\.yandex\.ru/(?:watch/|metrika/tag\.js\?id=)(\d+)#', $code, $match ) ) {
		$id = (int) $match[1];
	}
	return $id;
}

function gdpsy_metrika_parts() {
	static $parts = null;
	if ( $parts !== null ) {
		return $parts;
	}
	$document = gdpsy_consent_document( 'analytics' );
	$config = array(
		'id' => gdpsy_metrika_id(), 'allowed' => gdpsy_analytics_allowed() && $document !== null && gdpsy_privacy_url() !== '',
		'revision' => $document['revision'] ?? 'unavailable',
		'logUrl' => admin_url( 'admin-ajax.php' ), 'nonce' => wp_create_nonce( 'gdpsy_analytics_consent' ),
	);
	$head = '<script type="application/json" id="gdpsy-analytics-config">' . wp_json_encode( $config, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ) . '</script>';
	$parts = array( 'head' => $head, 'body' => '' );
	return $parts;
}

function gdpsy_metrika_head() {
	echo gdpsy_metrika_parts()['head'];
}
add_action( 'wp_head', 'gdpsy_metrika_head', 20 );

function gdpsy_disable_external_emoji() {
	remove_action( 'wp_head', 'print_emoji_detection_script', 7 );
	remove_action( 'wp_print_styles', 'print_emoji_styles' );
	remove_action( 'wp_enqueue_scripts', 'wp_enqueue_emoji_styles' );
}
add_action( 'init', 'gdpsy_disable_external_emoji' );
add_filter( 'emoji_svg_url', '__return_false' );

