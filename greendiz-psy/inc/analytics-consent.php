<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function gdpsy_analytics_log_table() {
	global $wpdb;
	return $wpdb->prefix . 'gdpsy_analytics_log';
}

function gdpsy_analytics_log_setup() {
	global $wpdb;
	if ( get_option( 'gdpsy_analytics_log_version' ) !== '1' ) {
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		$table = gdpsy_analytics_log_table();
		$charset = $wpdb->get_charset_collate();
		dbDelta( "CREATE TABLE $table (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			browser_hash char(64) NOT NULL,
			event_id char(32) NOT NULL,
			sequence_no bigint(20) unsigned NOT NULL,
			choice varchar(16) NOT NULL,
			revision char(64) NOT NULL,
			document_url text NOT NULL,
			document_text longtext NOT NULL,
			counter_id bigint(20) unsigned NOT NULL,
			created_at datetime NOT NULL,
			expires_at datetime NOT NULL,
			PRIMARY KEY  (id),
			UNIQUE KEY event_id (event_id),
			KEY browser_sequence (browser_hash,sequence_no,id),
			KEY created_at (created_at)
		) $charset;" );
		if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) ) === $table ) {
			update_option( 'gdpsy_analytics_log_version', '1', false );
		}
	}
	if ( ! wp_next_scheduled( 'gdpsy_analytics_log_cleanup' ) ) {
		wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'gdpsy_analytics_log_cleanup' );
	}
}
add_action( 'init', 'gdpsy_analytics_log_setup', 5 );
add_action( 'switch_theme', function () { wp_clear_scheduled_hook( 'gdpsy_analytics_log_cleanup' ); } );

function gdpsy_analytics_cleanup() {
	global $wpdb;
	$cutoff = gmdate( 'Y-m-d H:i:s', time() - 1095 * DAY_IN_SECONDS );
	$wpdb->query( $wpdb->prepare( 'DELETE FROM ' . gdpsy_analytics_log_table() . ' WHERE created_at < %s', $cutoff ) );
}
add_action( 'gdpsy_analytics_log_cleanup', 'gdpsy_analytics_cleanup' );

function gdpsy_analytics_browser_hash( $browser ) {
	return hash_hmac( 'sha256', $browser, wp_salt( 'auth' ) );
}

function gdpsy_analytics_latest( $browser_hash ) {
	global $wpdb;
	return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . gdpsy_analytics_log_table() . ' WHERE browser_hash = %s ORDER BY sequence_no DESC, id DESC LIMIT 1', $browser_hash ), ARRAY_A );
}

function gdpsy_analytics_receipt( $row ) {
	$parts = array();
	foreach ( array( 'browser_hash', 'event_id', 'sequence_no', 'choice', 'revision', 'counter_id', 'created_at', 'expires_at' ) as $key ) {
		$parts[] = $row[ $key ];
	}
	return hash_hmac( 'sha256', implode( '|', $parts ), wp_salt( 'nonce' ) );
}

function gdpsy_analytics_choice( $row ) {
	return array(
		'version' => 2, 'choice' => $row['choice'], 'revision' => $row['revision'],
		'at' => strtotime( $row['created_at'] . ' UTC' ) * 1000,
		'expires' => strtotime( $row['expires_at'] . ' UTC' ) * 1000,
		'sequence' => (int) $row['sequence_no'], 'eventId' => $row['event_id'],
		'receipt' => gdpsy_analytics_receipt( $row ),
	);
}

function gdpsy_analytics_record( $data ) {
	global $wpdb;
	foreach ( array( 'browser_id' => '/\A[a-f0-9]{32}\z/', 'event_id' => '/\A[a-f0-9]{32}\z/', 'sequence' => '/\A[1-9][0-9]{0,15}\z/', 'choice' => '/\A(?:accepted|rejected)\z/', 'revision' => '/\A[a-f0-9]{64}\z/' ) as $key => $pattern ) {
		if ( ! isset( $data[ $key ] ) || ! is_string( $data[ $key ] ) || ! preg_match( $pattern, $data[ $key ] ) ) {
			return new WP_Error( 'invalid_choice', 'Некорректные сведения о выборе.', 400 );
		}
	}
	if ( (float) $data['sequence'] > 9007199254740991 ) {
		return new WP_Error( 'invalid_sequence', 'Некорректный номер выбора.', 400 );
	}
	$table = gdpsy_analytics_log_table();
	$browser_hash = gdpsy_analytics_browser_hash( $data['browser_id'] );
	$previous = gdpsy_analytics_latest( $browser_hash );
	$existing = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $table WHERE event_id = %s", $data['event_id'] ), ARRAY_A );
	if ( $existing ) {
		foreach ( array( 'browser_hash' => $browser_hash, 'sequence_no' => $data['sequence'], 'choice' => $data['choice'], 'revision' => $data['revision'] ) as $key => $value ) {
			if ( (string) $existing[ $key ] !== (string) $value ) {
				return new WP_Error( 'event_conflict', 'Этот номер события уже использован.', 409 );
			}
		}
		if ( $previous && $previous['event_id'] !== $existing['event_id'] ) {
			return new WP_Error( 'superseded', 'Выбор уже изменён.', 409 );
		}
		return gdpsy_analytics_choice( $existing );
	}
	$document = gdpsy_consent_document( 'analytics' );
	if ( $data['choice'] === 'rejected' && $previous && hash_equals( $previous['revision'], $data['revision'] ) ) {
		$document = array( 'revision' => $previous['revision'], 'text' => $previous['document_text'], 'url' => $previous['document_url'] );
	}
	if ( ! $document || ! hash_equals( $document['revision'], $data['revision'] ) ) {
		return new WP_Error( 'document_changed', 'Текст согласия обновился. Обновите страницу.', 409 );
	}
	$now = new DateTimeImmutable( 'now', new DateTimeZone( 'UTC' ) );
	$row = array(
		'browser_hash' => $browser_hash, 'event_id' => $data['event_id'], 'sequence_no' => (int) $data['sequence'],
		'choice' => $data['choice'], 'revision' => $document['revision'],
		'document_url' => $document['url'], 'document_text' => $document['text'],
		'counter_id' => gdpsy_metrika_id(), 'created_at' => $now->format( 'Y-m-d H:i:s' ),
		'expires_at' => $now->modify( '+6 months' )->format( 'Y-m-d H:i:s' ),
	);
	if ( $wpdb->insert( $table, $row, array( '%s', '%s', '%d', '%s', '%s', '%s', '%s', '%d', '%s', '%s' ) ) === false ) {
		return new WP_Error( 'journal_unavailable', 'Не удалось сохранить выбор. Попробуйте ещё раз.', 503 );
	}
	$latest = gdpsy_analytics_latest( $browser_hash );
	if ( ! $latest || $latest['event_id'] !== $data['event_id'] ) {
		return new WP_Error( 'superseded', 'Выбор уже изменён.', 409 );
	}
	return gdpsy_analytics_choice( $row );
}

function gdpsy_analytics_verify( $browser, $receipt, $revision ) {
	if ( ! is_string( $browser ) || ! preg_match( '/\A[a-f0-9]{32}\z/', $browser ) || ! is_string( $receipt ) || ! preg_match( '/\A[a-f0-9]{64}\z/', $receipt ) || ! is_string( $revision ) ) {
		return new WP_Error( 'invalid_receipt', 'Согласие не подтверждено.', 403 );
	}
	$row = gdpsy_analytics_latest( gdpsy_analytics_browser_hash( $browser ) );
	$document = gdpsy_consent_document( 'analytics' );
	if ( ! $row || ! $document || $row['choice'] !== 'accepted' ||
		! hash_equals( $document['revision'], $revision ) || ! hash_equals( $row['revision'], $revision ) ||
		(int) $row['counter_id'] !== gdpsy_metrika_id() || strtotime( $row['expires_at'] . ' UTC' ) <= time() ||
		! hash_equals( gdpsy_analytics_receipt( $row ), $receipt ) ) {
		return new WP_Error( 'inactive_consent', 'Требуется новый выбор настроек аналитики.', 403 );
	}
	return gdpsy_analytics_choice( $row );
}

function gdpsy_analytics_same_origin() {
	$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
	if ( ( ! is_string( $origin ) || $origin === '' || $origin === 'null' ) && isset( $_SERVER['HTTP_REFERER'] ) && is_string( $_SERVER['HTTP_REFERER'] ) ) {
		$origin = $_SERVER['HTTP_REFERER'];
	}
	$site = wp_parse_url( home_url( '/' ) );
	$source = is_string( $origin ) && $origin !== '' ? wp_parse_url( $origin ) : false;
	if ( ! $source || ! $site ) {
		return false;
	}
	$site_port = $site['port'] ?? ( ( $site['scheme'] ?? '' ) === 'https' ? 443 : 80 );
	$source_port = $source['port'] ?? ( ( $source['scheme'] ?? '' ) === 'https' ? 443 : 80 );
	return ( $source['scheme'] ?? '' ) === ( $site['scheme'] ?? '' )
		&& ( $source['host'] ?? '' ) === ( $site['host'] ?? '' )
		&& $source_port === $site_port;
}

function gdpsy_analytics_fresh_nonce() {
	nocache_headers();
	if ( ( $_SERVER['REQUEST_METHOD'] ?? '' ) !== 'POST' || ! gdpsy_analytics_same_origin() ) {
		wp_send_json_error( array( 'message' => 'Обновите страницу и повторите выбор.' ), 403 );
	}
	wp_send_json_success( array( 'nonce' => wp_create_nonce( 'gdpsy_analytics_consent' ) ) );
}
add_action( 'wp_ajax_gdpsy_analytics_nonce', 'gdpsy_analytics_fresh_nonce' );
add_action( 'wp_ajax_nopriv_gdpsy_analytics_nonce', 'gdpsy_analytics_fresh_nonce' );

function gdpsy_analytics_consent_request() {
	nocache_headers();
	$nonce = isset( $_POST['nonce'] ) && is_string( $_POST['nonce'] ) ? wp_unslash( $_POST['nonce'] ) : '';
	if ( ( $_SERVER['REQUEST_METHOD'] ?? '' ) !== 'POST' || ! gdpsy_analytics_same_origin() || ! wp_verify_nonce( $nonce, 'gdpsy_analytics_consent' ) ) {
		wp_send_json_error( array( 'message' => 'Обновите страницу и повторите выбор.' ), 403 );
	}
	$remote = is_string( $_SERVER['REMOTE_ADDR'] ?? null ) ? $_SERVER['REMOTE_ADDR'] : '';
	$rate_key = 'gdpsy_cookie_rate_' . hash_hmac( 'sha256', $remote, wp_salt( 'nonce' ) );
	$attempts = (int) get_transient( $rate_key );
	if ( $attempts >= 120 ) {
		wp_send_json_error( array( 'message' => 'Повторите попытку через несколько минут.' ), 429 );
	}
	set_transient( $rate_key, $attempts + 1, 5 * MINUTE_IN_SECONDS );
	$data = wp_unslash( $_POST );
	$mode = $data['mode'] ?? '';
	if ( $mode === 'record' ) {
		$result = gdpsy_analytics_record( $data );
	} elseif ( $mode === 'verify' ) {
		$result = gdpsy_analytics_verify( $data['browser_id'] ?? '', $data['receipt'] ?? '', $data['revision'] ?? '' );
	} else {
		$result = new WP_Error( 'invalid_mode', 'Некорректное действие.', 400 );
	}
	if ( is_wp_error( $result ) ) {
		wp_send_json_error( array( 'message' => $result->get_error_message() ), $result->get_error_data() ?: 400 );
	}
	wp_send_json_success( $result );
}
add_action( 'wp_ajax_gdpsy_analytics_consent', 'gdpsy_analytics_consent_request' );
add_action( 'wp_ajax_nopriv_gdpsy_analytics_consent', 'gdpsy_analytics_consent_request' );

function gdpsy_analytics_log_menu() {
	add_management_page( 'Согласия на аналитику', 'Согласия на аналитику', 'manage_options', 'gdpsy-analytics-log', 'gdpsy_analytics_log_page' );
}
add_action( 'admin_menu', 'gdpsy_analytics_log_menu' );

function gdpsy_analytics_log_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( 'Нет доступа.', '', array( 'response' => 403 ) );
	}
	global $wpdb;
	$table = gdpsy_analytics_log_table();
	$page = isset( $_GET['paged'] ) && is_scalar( $_GET['paged'] ) ? max( 1, absint( $_GET['paged'] ) ) : 1;
	$total = (int) $wpdb->get_var( "SELECT COUNT(*) FROM $table" );
	$page = min( $page, max( 1, (int) ceil( $total / 50 ) ) );
	$rows = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $table ORDER BY id DESC LIMIT 50 OFFSET %d", ( $page - 1 ) * 50 ), ARRAY_A );
	echo '<div class="wrap"><h1>Согласия на аналитику</h1><p>Журнал событий, время UTC. Цель: аналитика посещаемости и удобства сайта. Срок хранения: 1095 дней с события. Записи не редактируются.</p><table class="widefat striped"><thead><tr><th>Дата UTC</th><th>Выбор</th><th>Событие и браузер</th><th>Документ</th></tr></thead><tbody>';
	foreach ( $rows as $row ) {
		echo '<tr><td>' . esc_html( $row['created_at'] ) . '<br>До ' . esc_html( $row['expires_at'] ) . '</td><td>' . esc_html( $row['choice'] === 'accepted' ? 'Согласие' : 'Отказ / отзыв' ) . '<br>Счётчик ' . esc_html( $row['counter_id'] ) . '</td><td><code>' . esc_html( $row['event_id'] ) . '</code><details><summary>Идентификатор и порядок</summary><code>' . esc_html( $row['browser_hash'] ) . '</code><br>' . esc_html( $row['sequence_no'] ) . '</details></td><td><details><summary>Редакция и снимок текста</summary><p><code>' . esc_html( $row['revision'] ) . '</code></p><p>' . esc_html( $row['document_url'] ) . '</p><pre style="white-space:pre-wrap">' . esc_html( $row['document_text'] ) . '</pre></details></td></tr>';
	}
	echo '</tbody></table>';
	echo wp_kses_post( paginate_links( array( 'base' => add_query_arg( 'paged', '%#%' ), 'current' => $page, 'total' => max( 1, (int) ceil( $total / 50 ) ) ) ) ?: '' );
	echo '</div>';
}
