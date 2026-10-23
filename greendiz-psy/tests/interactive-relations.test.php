<?php
// Run: php new/tests/interactive-relations.test.php
error_reporting( E_ALL );
set_error_handler( function ( $level, $message, $file, $line ) { throw new ErrorException( $message, 0, $level, $file, $line ); } );
define( 'ABSPATH', __DIR__ );
class WP_Post {
	public $ID;
	public $post_type;
	public $post_status = 'publish';
	public $post_password = '';
	public function __construct( $id, $type ) { $this->ID = $id; $this->post_type = $type; }
}
$posts = array(); $meta = array(); $denied = array(); $queries = array();
function check( $condition, $message ) { if ( ! $condition ) { throw new RuntimeException( $message ); } }
function add_filter( ...$args ) {}
function add_action( ...$args ) {}
function absint( $value ) { return abs( (int) $value ); }
function get_post( $id ) { return $GLOBALS['posts'][ $id ] ?? null; }
function get_post_meta( $id, $key, $single = true ) { return $GLOBALS['meta'][ $id ][ $key ] ?? ''; }
function update_post_meta( $id, $key, $value ) { $GLOBALS['meta'][ $id ][ $key ] = $value; }
function current_user_can( $cap, $id ) { return ! in_array( $id, $GLOBALS['denied'], true ); }
function get_posts( $args ) {
	$GLOBALS['queries'][] = $args;
	return array_values( array_filter( $GLOBALS['posts'], function ( $post ) use ( $args ) {
		return $post->post_type === $args['post_type'] && ( $args['post_status'] === 'any' || $post->post_status === $args['post_status'] ) && ( ! isset( $args['has_password'] ) || $args['has_password'] || $post->post_password === '' );
	} ) );
}
require dirname( __DIR__ ) . '/inc/interactive-relations.php';
foreach ( array( 1, 2, 12 ) as $id ) { $posts[ $id ] = new WP_Post( $id, 'portfolio' ); $meta[ $id ]['case-type'] = 'consept'; }
$posts[3] = new WP_Post( 3, 'portfolio' ); $meta[3]['case-type'] = 'project';
foreach ( array( 100, 101, 102 ) as $id ) { $posts[ $id ] = new WP_Post( $id, 'interactive' ); }
$meta[100]['interactive_details_concepts'] = array( '1', '2', '1' );
$meta[101]['interactive_details_concepts'] = array( '12' );
$meta[102]['interactive_details_concepts'] = array( 1 );
$meta[100]['interactive_details_projects'] = array( '3' );
$concept_field = array( 'key' => 'field_gdpsy_portfolio_concept_interactives' );
$project_field = array( 'key' => 'field_gdpsy_portfolio_project_interactives' );
check( gdpsy_portfolio_interactive_load( null, 1, $concept_field ) === array( 100, 102 ), 'Existing string and integer links must load from either side, without matching ID 12' );
check( gdpsy_portfolio_interactive_load( null, 1, $project_field ) === array(), 'Hidden field for another case type must not load links' );
gdpsy_portfolio_interactive_update( array( 101 ), 1, $concept_field );
check( gdpsy_interactive_relation_ids( $meta[100]['interactive_details_concepts'] ) === array( 2 ), 'Removal must preserve other concepts' );
check( gdpsy_interactive_relation_ids( $meta[101]['interactive_details_concepts'] ) === array( 12, 1 ), 'Adding from portfolio must update the existing interactive field' );
check( gdpsy_interactive_relation_ids( $meta[102]['interactive_details_concepts'] ) === array(), 'Cleared links must disappear from the other side' );
check( $meta[100]['interactive_details_projects'] === array( '3' ), 'Concept changes must not change project links' );
check( $meta[101]['_interactive_details_concepts'] === 'field_gdpsy_interactive_concepts', 'New values must include the ACF reference' );
gdpsy_portfolio_interactive_update( array( 100 ), 3, $project_field );
check( gdpsy_portfolio_interactive_load( null, 3, $project_field ) === array( 100 ), 'Project links must be independently editable' );
gdpsy_portfolio_interactive_update( array(), 3, $concept_field );
check( $meta[100]['interactive_details_projects'] === array( '3' ), 'Saving a hidden field must not clear active links' );
$denied = array( 101 );
check( gdpsy_portfolio_interactive_load( null, 1, $concept_field ) === array(), 'Reverse fields must not reveal interactives the editor cannot edit' );
gdpsy_portfolio_interactive_update( array(), 1, $concept_field );
check( in_array( 1, gdpsy_interactive_relation_ids( $meta[101]['interactive_details_concepts'] ), true ), 'A user must not change an interactive they cannot edit' );
$denied = array();
$meta[100]['interactive_details_concepts'] = array( '1', '2', '3' );
$posts[2]->post_status = 'draft';
check( array_keys( gdpsy_interactive_portfolio( 100, 'consept' ) ) === array( 1 ), 'Public concepts must exclude drafts and the wrong case type' );
$posts[1]->post_password = 'secret';
check( gdpsy_interactive_portfolio( 100, 'consept' ) === array(), 'Password-protected concepts must be excluded' );
$posts[1]->post_password = '';
$posts[101]->post_status = 'draft'; $posts[102]->post_password = 'secret';
$meta[100]['interactive_details_concepts'] = array( '1' );
check( gdpsy_portfolio_interactives( 1, 'consept', true ) === array( 100 ), 'Public reverse links must exclude draft and password-protected interactives' );
check( gdpsy_portfolio_interactives( 1, 'consept' ) === array( 100, 101, 102 ), 'Admin values must preserve draft and protected links' );
check( gdpsy_interactive_relation_ids( array( 1, '1', 'bad', -1, array(), null, '2.5' ) ) === array( 1 ), 'Malformed values must not turn into unintended post IDs' );
function post_password_required( $id ) { return $GLOBALS['locked'] ?? false; }
function get_query_var( $key ) { return $GLOBALS['page'] ?? 0; }
function get_the_ID() { return 1; }
function get_the_title( $id ) { return 'Интерактив <' . $id . '>'; }
function get_permalink( $id ) { return '/interactive/' . $id . '/'; }
function esc_html( $text ) { return htmlspecialchars( (string) $text, ENT_QUOTES, 'UTF-8' ); }
function esc_url( $text ) { return esc_html( $text ); }
function render_related( $id ) { $args = array( 'post_id' => $id ); ob_start(); include dirname( __DIR__ ) . '/template-parts/portfolio-interactives.php'; return ob_get_clean(); }
$html = render_related( 1 );
check( str_contains( $html, 'включены в стоимость' ) && str_contains( $html, '/interactive/100/' ) && str_contains( $html, '&lt;100&gt;' ) && ! str_contains( $html, '/interactive/101/' ), 'Concept HTML must contain public escaped links with the inclusion wording' );
$html = render_related( 3 );
check( str_contains( $html, 'Примеры использования' ) && ! str_contains( $html, 'включены в стоимость' ), 'Project wording must describe usage rather than cost' );
$meta[100]['interactive_details_projects'] = array();
check( render_related( 3 ) === '', 'Removing a link from the interactive must immediately remove the reverse section' );
$locked = true;
check( render_related( 1 ) === '', 'Protected portfolio pages must not leak relations' );
$locked = false; $page = 2;
check( render_related( 1 ) === '', 'Relations must only render on the first content page' );
echo "PASS: reverse editing, removal, existing data, type separation, ACF references, permissions, public visibility\n";
