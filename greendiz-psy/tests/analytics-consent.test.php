<?php
define( 'ABSPATH', __DIR__ . '/' );
define( 'ARRAY_A', 'ARRAY_A' );
define( 'DAY_IN_SECONDS', 86400 );
define( 'MINUTE_IN_SECONDS', 60 );

class WP_Error {
	public function __construct( public $code, public $message = '', public $data = null ) {}
	public function get_error_message() { return $this->message; }
	public function get_error_data() { return $this->data; }
}
function is_wp_error( $value ) { return $value instanceof WP_Error; }
function add_action( ...$args ) {}
function add_filter( ...$args ) {}
function apply_filters( $name, $value ) { return $value; }
function wp_salt( $scheme ) { return 'test-secret-' . $scheme; }
function gdpsy_option_text( $key ) { return $GLOBALS['metrika_code'] ?? "ym(123, 'init', {});"; }
function is_singular( $type ) { return $GLOBALS['interactive'] ?? false; }
function gdpsy_is_concept() { return $GLOBALS['concept'] ?? false; }
function gdpsy_privacy_url() { return 'https://example.test/privacy-policy/'; }
function admin_url( $path ) { return 'https://example.test/wp-admin/' . $path; }
function wp_create_nonce( $action ) { return 'valid-' . $action; }
function wp_json_encode( $value, $flags = 0 ) { return json_encode( $value, $flags ); }
function gdpsy_consent_document( $kind ) { return $GLOBALS['document']; }
function current_time( $type, $utc = false ) { return gmdate( 'Y-m-d H:i:s' ); }
function wp_unslash( $value ) { return is_array( $value ) ? array_map( 'wp_unslash', $value ) : stripslashes( $value ); }
function home_url( $path = '' ) { return 'https://example.test' . $path; }
function wp_parse_url( $url, $component = -1 ) { return parse_url( $url, $component ); }
function wp_verify_nonce( $nonce, $action ) { return $nonce === 'valid'; }
function nocache_headers() {}
function get_transient( $key ) { return $GLOBALS['transients'][ $key ] ?? false; }
function set_transient( $key, $value, $seconds ) { $GLOBALS['transients'][ $key ] = $value; }
function wp_send_json_error( $data, $status = 200 ) { throw new RuntimeException( 'HTTP ' . $status ); }
function wp_send_json_success( $data ) { throw new RuntimeException( 'HTTP 200' ); }

class TestDB {
	public $prefix = 'wp_';
	public $insert_id = 0;
	public $fail = false;
	public $db;
	public function __construct() {
		$this->db = new PDO( 'sqlite::memory:' );
		$this->db->setAttribute( PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION );
		$this->db->exec( 'CREATE TABLE wp_gdpsy_analytics_log (id INTEGER PRIMARY KEY AUTOINCREMENT, browser_hash TEXT, event_id TEXT UNIQUE, sequence_no INTEGER, choice TEXT, revision TEXT, document_url TEXT, document_text TEXT, counter_id INTEGER, created_at TEXT, expires_at TEXT)' );
	}
	public function prepare( $query, ...$args ) {
		$i = 0;
		return preg_replace_callback( '/%[sd]/', function ( $m ) use ( $args, &$i ) { $value = $args[ $i++ ]; return $m[0] === '%d' ? (string) (int) $value : $this->db->quote( $value ); }, $query );
	}
	public function get_row( $sql, $format = null ) { return $this->db->query( $sql )->fetch( PDO::FETCH_ASSOC ) ?: null; }
	public function get_var( $sql ) { return $this->db->query( $sql )->fetchColumn(); }
	public function query( $sql ) { return $this->db->exec( $sql ); }
	public function insert( $table, $values, $formats = null ) {
		if ( $this->fail ) { return false; }
		$statement = $this->db->prepare( 'INSERT INTO ' . $table . ' (' . implode( ',', array_keys( $values ) ) . ') VALUES (' . implode( ',', array_fill( 0, count( $values ), '?' ) ) . ')' );
		$statement->execute( array_values( $values ) );
		$this->insert_id = (int) $this->db->lastInsertId();
		return 1;
	}
}

$GLOBALS['document'] = array( 'revision' => str_repeat( 'a', 64 ), 'text' => 'First published analytics consent', 'url' => 'https://example.test/analytics-consent/' );
$GLOBALS['wpdb'] = new TestDB();
require __DIR__ . '/../inc/analytics.php';
$file = __DIR__ . '/../inc/analytics-consent.php';
if ( is_file( $file ) ) { require $file; }

function check( $condition, $label ) {
	if ( ! $condition ) { fwrite( STDERR, 'FAIL: ' . $label . "\n" ); exit( 1 ); }
	echo 'PASS: ' . $label . "\n";
}
check( function_exists( 'gdpsy_analytics_record' ), 'server journal is implemented' );
check( gdpsy_metrika_id() === 123, 'counter identifier is extracted from the configured code' );
$GLOBALS['metrika_code'] = '<img src="https://mc.yandex.ru/watch/456">';
check( gdpsy_metrika_id() === 456, 'watch URLs are also recognized without executing the configured HTML' );
unset( $GLOBALS['metrika_code'] );
$GLOBALS['interactive'] = true;
check( ! gdpsy_analytics_allowed(), 'interactive pages remain excluded from analytics' );
$GLOBALS['interactive'] = false;
$GLOBALS['concept'] = true;
check( ! gdpsy_analytics_allowed(), 'concept pages remain excluded from analytics' );
$GLOBALS['concept'] = false;
$config = gdpsy_metrika_parts()['head'];
check( strpos( $config, 'https:\/\/example.test\/wp-admin\/admin-ajax.php' ) !== false && strpos( $config, 'valid-gdpsy_analytics_consent' ) !== false, 'theme exposes the first party journal endpoint and its nonce' );
$browser = str_repeat( 'b', 32 );
$data = array( 'browser_id' => $browser, 'event_id' => str_repeat( 'c', 32 ), 'sequence' => '100', 'choice' => 'accepted', 'revision' => str_repeat( 'a', 64 ) );
$accepted = gdpsy_analytics_record( $data );
check( ! is_wp_error( $accepted ) && strlen( $accepted['receipt'] ) === 64, 'acceptance receives a server receipt' );
$row = $GLOBALS['wpdb']->get_row( 'SELECT * FROM wp_gdpsy_analytics_log' );
check( $row['document_text'] === 'First published analytics consent' && $row['revision'] === str_repeat( 'a', 64 ), 'published document and revision are archived' );
check( $row['browser_hash'] !== $browser && strlen( $row['browser_hash'] ) === 64, 'browser identifier is stored only as a keyed hash' );
check( strtotime( $row['expires_at'] . ' UTC' ) > time() + 150 * DAY_IN_SECONDS && strtotime( $row['expires_at'] . ' UTC' ) < time() + 185 * DAY_IN_SECONDS, 'server controls the six month expiry' );
$verified = gdpsy_analytics_verify( $browser, $accepted['receipt'], $data['revision'] );
check( ! is_wp_error( $verified ), 'a recorded active receipt can be verified' );
check( is_wp_error( gdpsy_analytics_verify( str_repeat( 'e', 32 ), $accepted['receipt'], $data['revision'] ) ), 'a receipt cannot be used by another browser identifier' );
check( is_wp_error( gdpsy_analytics_verify( $browser, str_repeat( '0', 64 ), $data['revision'] ) ), 'forged receipts are rejected' );
$duplicate = gdpsy_analytics_record( $data );
check( ! is_wp_error( $duplicate ) && (int) $GLOBALS['wpdb']->get_var( 'SELECT COUNT(*) FROM wp_gdpsy_analytics_log' ) === 1, 'network retries do not duplicate journal events' );
$revoked = gdpsy_analytics_record( array_merge( $data, array( 'event_id' => str_repeat( 'd', 32 ), 'sequence' => '102', 'choice' => 'rejected' ) ) );
check( ! is_wp_error( $revoked ) && (int) $GLOBALS['wpdb']->get_var( 'SELECT COUNT(*) FROM wp_gdpsy_analytics_log' ) === 2, 'refusal appends an event without overwriting acceptance' );
check( is_wp_error( gdpsy_analytics_verify( $browser, $accepted['receipt'], $data['revision'] ) ), 'revocation invalidates an earlier acceptance receipt' );
$late = gdpsy_analytics_record( array_merge( $data, array( 'event_id' => str_repeat( 'e', 32 ), 'sequence' => '101' ) ) );
check( is_wp_error( $late ) && is_wp_error( gdpsy_analytics_verify( $browser, $accepted['receipt'], $data['revision'] ) ), 'late requests cannot override a newer refusal' );
$GLOBALS['document']['revision'] = str_repeat( 'f', 64 );
$GLOBALS['document']['text'] = 'Second published analytics consent';
check( is_wp_error( gdpsy_analytics_record( array_merge( $data, array( 'event_id' => str_repeat( 'f', 32 ), 'sequence' => '103' ) ) ) ), 'an obsolete document cannot receive fresh acceptance' );
check( $GLOBALS['wpdb']->get_var( 'SELECT document_text FROM wp_gdpsy_analytics_log WHERE id = 1' ) === 'First published analytics consent', 'editing the published document does not rewrite archived evidence' );
$GLOBALS['wpdb']->fail = true;
check( is_wp_error( gdpsy_analytics_record( array_merge( $data, array( 'event_id' => str_repeat( '1', 32 ), 'sequence' => '104', 'revision' => str_repeat( 'f', 64 ) ) ) ) ), 'database failures do not produce acceptance receipts' );
$GLOBALS['wpdb']->fail = false;
foreach ( array( 'browser_id', 'event_id', 'sequence', 'choice', 'revision' ) as $field ) {
	$invalid = $data;
	$invalid[ $field ] = array( 'unexpected array' );
	check( is_wp_error( gdpsy_analytics_record( $invalid ) ), 'malformed ' . $field . ' is rejected' );
}
$GLOBALS['wpdb']->db->exec( "UPDATE wp_gdpsy_analytics_log SET created_at = '2000-01-01 00:00:00', expires_at = '2000-07-01 00:00:00' WHERE id = 1" );
gdpsy_analytics_cleanup();
check( (int) $GLOBALS['wpdb']->get_var( 'SELECT COUNT(*) FROM wp_gdpsy_analytics_log WHERE id = 1' ) === 0 && (int) $GLOBALS['wpdb']->get_var( 'SELECT COUNT(*) FROM wp_gdpsy_analytics_log' ) >= 1, 'retention cleanup removes old evidence and keeps recent events' );
$_SERVER['REQUEST_METHOD'] = 'POST';
$_SERVER['HTTP_ORIGIN'] = 'https://foreign.test';
$_POST = array( 'nonce' => 'valid', 'mode' => 'record' ) + $data;
try { gdpsy_analytics_consent_request(); check( false, 'foreign origin must fail' ); } catch ( RuntimeException $e ) { check( $e->getMessage() === 'HTTP 403', 'foreign origins are rejected before processing' ); }
$_SERVER['HTTP_ORIGIN'] = 'https://example.test';
$_POST['nonce'] = 'invalid';
try { gdpsy_analytics_consent_request(); check( false, 'invalid nonce must fail' ); } catch ( RuntimeException $e ) { check( $e->getMessage() === 'HTTP 403', 'invalid nonces are rejected' ); }
