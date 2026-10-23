<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function gdpsy_field( $name, $post_id = false ) {
	return function_exists( 'get_field' ) ? get_field( $name, $post_id ) : null;
}

function gdpsy_option( $name ) {
	return gdpsy_field( $name, 'option' );
}

function gdpsy_option_text( $name ) {
	$value = gdpsy_option( $name );
	return is_scalar( $value ) ? trim( (string) $value ) : '';
}

function gdpsy_price( $id ) {
	$keys = array(
		'base'     => 'lending',
		'concept'  => 'concept',
		'pages'    => 'dop_straniczy',
		'blog'     => 'blog',
		'autopost' => 'auto-publishing',
		'mail'     => 'newsletter',
		'booking'  => 'booking',
		'pay'      => 'payments',
		'library'  => 'knowledgebase',
		'toolkit'  => 'knowledgebase_block',
		'annual'   => 'annual',
	);
	$prices = gdpsy_option( 'price' );
	$value = isset( $keys[ $id ] ) && is_array( $prices ) ? ( $prices[ $keys[ $id ] ] ?? '' ) : '';
	if ( ! is_scalar( $value ) || preg_match( '/[-−]/u', (string) $value ) ) {
		return 0;
	}
	return (int) preg_replace( '/\D/u', '', (string) $value );
}

function gdpsy_money( $id ) {
	$amount = gdpsy_price( $id );
	return $amount > 0 ? number_format( $amount, 0, '', "\u{00A0}" ) . "\u{00A0}₽" : '';
}

function gdpsy_contact_month() {
	$today = current_datetime();
	if ( (int) $today->format( 't' ) - (int) $today->format( 'j' ) <= 10 ) {
		$today = $today->modify( 'first day of next month' );
	}
	$months = array( 'январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь' );
	return $months[ (int) $today->format( 'n' ) - 1 ];
}

function gdpsy_phone() {
	return gdpsy_option_text( 'phone' );
}

function gdpsy_tel_href() {
	$phone = gdpsy_phone();
	$digits = preg_replace( '/\D/u', '', $phone );
	return $digits !== '' ? 'tel:' . ( str_starts_with( $phone, '+' ) ? '+' : '' ) . $digits : '';
}

function gdpsy_email() {
	return sanitize_email( gdpsy_option_text( 'email' ) );
}

function gdpsy_messenger_url( $name ) {
	$bases = array( 'telegram' => 'https://t.me/', 'max' => 'https://max.ru/' );
	$value = gdpsy_option_text( $name );
	if ( ! isset( $bases[ $name ] ) || $value === '' ) {
		return '';
	}
	if ( preg_match( '#^https?://#i', $value ) ) {
		return esc_url_raw( $value, array( 'http', 'https' ) );
	}
	if ( ! preg_match( '/^@?[a-z0-9_.+-]+$/i', $value ) ) {
		return '';
	}
	return $bases[ $name ] . rawurlencode( ltrim( $value, '@' ) );
}

function gdpsy_contact_channels() {
	$rows = gdpsy_option( 'contact_channels' );
	$channels = array();
	foreach ( is_array( $rows ) ? $rows : array() as $row ) {
		if ( ! is_array( $row ) ) {
			continue;
		}
		$label = isset( $row['label'] ) && is_scalar( $row['label'] ) ? sanitize_text_field( (string) $row['label'] ) : '';
		$url = isset( $row['url'] ) && is_string( $row['url'] ) ? esc_url_raw( $row['url'], array( 'http', 'https' ) ) : '';
		if ( ! preg_match( '#^https?://#i', $url ) || ! wp_parse_url( $url, PHP_URL_HOST ) ) {
			continue;
		}
		if ( $label !== '' && $url !== '' ) {
			$channels[] = array(
				'label' => $label,
				'url'   => $url,
				'icon'  => in_array( $row['icon'] ?? '', array( 'tg', 'max', 'vk', 'pinterest', 'behance', 'dribbble', 'dzen', 'ext' ), true ) ? $row['icon'] : 'ext',
			);
		}
	}
	return $channels;
}
