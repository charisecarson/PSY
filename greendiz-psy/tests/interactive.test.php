<?php
// Run: php new/tests/interactive.test.php
error_reporting( E_ALL );
set_error_handler( function ( $level, $message, $file, $line ) { throw new ErrorException( $message, 0, $level, $file, $line ); } );
define( 'ABSPATH', __DIR__ );
define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/gdpsy-interactive-' . getmypid() );
class WP_Post {
	public $ID;
	public $post_type = 'portfolio';
	public $post_name = 'kompas-cennostej';
	public $post_status = 'publish';
	public $post_password = '';
	public function __construct( $id ) { $this->ID = $id; }
}
$raw = array();
$posts = array();
$kinds = array();
$protected = false;
$is_archive = false;
$is_single = true;
$demo = '';
function check( $condition, $message ) { if ( ! $condition ) { throw new RuntimeException( $message ); } }
function add_action( ...$args ) {}
function add_filter( ...$args ) {}
function is_admin() { return false; }
function is_post_type_archive( $type ) { return $GLOBALS['is_archive'] && $type === 'interactive'; }
function is_singular( $type ) { return $GLOBALS['is_single'] && $type === 'interactive'; }
function wp_unslash( $value ) { return $value; }
function absint( $value ) { return abs( (int) $value ); }
function taxonomy_exists( $taxonomy ) { return in_array( $taxonomy, array( 'gdpsy_i_goal', 'gdpsy_i_topic', 'gdpsy_i_type', 'gdpsy_i_approach' ), true ); }
function get_terms( $args ) {
	$values = array( 'gdpsy_i_goal' => array( 'pause' => 'Сделать паузу', 'notice' => 'Заметить состояние', 'new-goal' => 'Новая задача' ), 'gdpsy_i_topic' => array( 'stress' => 'Стресс' ), 'gdpsy_i_type' => array( 'quiz' => 'Тест' ), 'gdpsy_i_approach' => array( 'cbt' => 'КПТ' ) );
	$terms = array();
	foreach ( $values[ $args['taxonomy'] ] ?? array() as $slug => $name ) { $terms[] = (object) array( 'slug' => $slug, 'name' => $name ); }
	return $terms;
}
function get_the_terms( $id, $taxonomy ) { return $GLOBALS['assigned_goals'] ?? false; }
function is_wp_error( $value ) { return false; }
function wp_list_pluck( $items, $field ) { return array_map( function ( $item ) use ( $field ) { return $item->$field; }, $items ); }
function gdpsy_field( $name, $id ) { return $name === 'case-type' ? ( $GLOBALS['kinds'][ $id ] ?? '' ) : $GLOBALS['raw']; }
function gdpsy_text( $value ) { return is_scalar( $value ) ? trim( strip_tags( (string) $value ) ) : ''; }
function get_post( $id ) { return $GLOBALS['posts'][ $id ] ?? null; }
function get_post_meta( $id, $key, $single = true ) {
	if ( $key === 'case-type' ) { return $GLOBALS['kinds'][ $id ] ?? ''; }
	return $GLOBALS['raw'][ str_replace( 'interactive_details_', '', $key ) ] ?? '';
}
function wp_parse_url( $url, $part ) { return parse_url( $url, $part ); }
function esc_url_raw( $url, $protocols = array() ) { return $url; }
function number_format_i18n( $number, $decimals ) { return number_format( $number, $decimals, ',', ' ' ); }
function get_post_type_archive_link( $type ) { return '/interactive/'; }
function home_url( $path ) { return $path; }
function get_the_title( $id = null ) { return $id instanceof WP_Post ? 'Концепт ' . $id->ID : 'Тестовый интерактив'; }
function get_permalink( $post ) { return '/portfolio/' . ( $post instanceof WP_Post ? $post->ID : $post ) . '/'; }
function add_query_arg( $key, $value, $url ) { return $url . '?' . $key . '=' . $value; }
function get_header() {}
function get_footer() {}
function have_posts() { static $next = true; $value = $next; $next = ! $next; return $value; }
function the_post() {}
function get_the_ID() { return 100; }
function get_queried_object_id() { return 100; }
function post_password_required() { return $GLOBALS['protected']; }
function get_the_password_form() { return '<form>Пароль</form>'; }
function has_post_thumbnail() { return true; }
function the_post_thumbnail( ...$args ) { throw new RuntimeException( 'The single interactive must not render its cover' ); }
function esc_html( $text ) { return htmlspecialchars( (string) $text, ENT_QUOTES, 'UTF-8' ); }
function esc_attr( $text ) { return esc_html( $text ); }
function esc_url( $text ) { return esc_html( $text ); }
function wp_strip_all_tags( $text ) { return strip_tags( $text ); }
function wp_kses_post( $text ) { return strip_tags( $text, '<p><strong><em><ul><ol><li><a><br>' ); }
function wpautop( $text ) { return '<p>' . $text . '</p>'; }
function the_title() { echo esc_html( get_the_title() ); }
function post_class( $value ) { echo 'class="' . esc_attr( $value ) . '"'; }
function get_template_part( $slug, $name = null, $args = array() ) {
	if ( $slug === 'template-parts/interactive-demo' ) { include dirname( __DIR__ ) . '/' . $slug . '.php'; }
}
function do_action( $name, $id ) { if ( $name === 'gdpsy_interactive_demo' ) { echo $GLOBALS['demo']; } }
require dirname( __DIR__ ) . '/inc/interactive.php';
require dirname( __DIR__ ) . '/inc/possibilities.php';
function render_single() { ob_start(); include dirname( __DIR__ ) . '/single-interactive.php'; return ob_get_clean(); }

foreach ( array( '', null, false, array(), '-1', 'oops', 'INF' ) as $invalid ) {
	$raw = array( 'price' => $invalid );
	check( gdpsy_interactive_price( gdpsy_interactive_data( 100 ) ) === 'Стоимость уточняется', 'Invalid/missing price must not become a free or invented offer' );
}
$raw = array();
check( gdpsy_interactive_demo_file( 100 ) === '', 'Missing record must not resolve a demo' );
$posts[100] = new WP_Post( 100 );
check( gdpsy_interactive_demo_file( 100 ) === '', 'Other post types must not resolve a demo' );
$posts[100]->post_type = 'interactive';
mkdir( WP_CONTENT_DIR . '/interactives', 0777, true );
check( gdpsy_interactive_demo_file( 100 ) === '', 'Missing HTML must hide demo' );
file_put_contents( WP_CONTENT_DIR . '/interactives/kompas-cennostej.html', '<html><head></head><body>Exercise</body></html>' );
check( gdpsy_interactive_demo_file( 100 ) === WP_CONTENT_DIR . '/interactives/kompas-cennostej.html', 'Slug must resolve HTML without an ACF selection' );
foreach ( array( '', 'compass', '../../outside', array( 'compass' ) ) as $legacy_demo ) {
	$raw['demo'] = $legacy_demo;
	check( gdpsy_interactive_demo_file( 100 ) === WP_CONTENT_DIR . '/interactives/kompas-cennostej.html', 'Legacy ACF values must not affect slug resolution' );
}
$protected = true;
check( gdpsy_interactive_demo_file( 100 ) === '', 'Protected record must not resolve its demo' );
$protected = false;
foreach ( array( '', '..', '../outside', 'folder/file', '%2e%2e%2foutside', 'file.html', 'folder\\file' ) as $invalid_slug ) {
	$posts[100]->post_name = $invalid_slug;
	check( gdpsy_interactive_demo_file( 100 ) === '', 'Invalid slugs must not resolve paths' );
}
$posts[100]->post_name = 'second-tool';
file_put_contents( WP_CONTENT_DIR . '/interactives/second-tool.html', 'Exercise' );
check( gdpsy_interactive_demo_file( 100 ) === WP_CONTENT_DIR . '/interactives/second-tool.html', 'New slugs must work without a PHP mapping' );
unlink( WP_CONTENT_DIR . '/interactives/second-tool.html' );
$posts[100]->post_name = rawurlencode( 'компас-ценностей' );
file_put_contents( WP_CONTENT_DIR . '/interactives/компас-ценностей.html', 'Exercise' );
check( gdpsy_interactive_demo_file( 100 ) === WP_CONTENT_DIR . '/interactives/компас-ценностей.html', 'Encoded Cyrillic slugs must resolve like concepts' );
unlink( WP_CONTENT_DIR . '/interactives/компас-ценностей.html' );
$posts[100]->post_name = 'outside';
file_put_contents( WP_CONTENT_DIR . '/outside.html', 'Outside' );
symlink( WP_CONTENT_DIR . '/outside.html', WP_CONTENT_DIR . '/interactives/outside.html' );
check( gdpsy_interactive_demo_file( 100 ) === '', 'Symlinks outside the demo directory must be rejected' );
unlink( WP_CONTENT_DIR . '/interactives/outside.html' );
unlink( WP_CONTENT_DIR . '/outside.html' );
$posts[100]->post_name = 'empty';
file_put_contents( WP_CONTENT_DIR . '/interactives/empty.html', '' );
check( gdpsy_interactive_demo_file( 100 ) === '', 'Empty files must hide demo' );
unlink( WP_CONTENT_DIR . '/interactives/empty.html' );
$posts[100]->post_name = 'kompas-cennostej';
$posts[101] = new WP_Post( 101 ); $posts[101]->post_type = 'interactive';
file_put_contents( WP_CONTENT_DIR . '/interactives/kompas-cennostej.html', '<html><head><meta name="robots" content="noindex"><title>Demo title</title><style>.exercise{color:red}</style></head><body class="exercise"><div id="exercise">Exercise</div><script>window.exerciseLoaded=true;</script></body></html>' );
$document = gdpsy_interactive_document( 101 );
check( $document && ! str_contains( $document['head'], 'noindex' ) && ! str_contains( $document['head'], 'Demo title' ), 'Embedded metadata must not replace WordPress page SEO' );
check( str_contains( $document['head'], '.exercise{color:red}' ) && str_contains( $document['body'], 'window.exerciseLoaded=true;' ) && $document['body_attributes'] === ' class="exercise"', 'Exercise CSS, scripts and body attributes must survive direct rendering' );
$protected = true;
check( gdpsy_interactive_document( 101 ) === false, 'Password protection must also block a cached document' );
$protected = false;
$posts[102] = new WP_Post( 102 ); $posts[102]->post_type = 'interactive';
file_put_contents( WP_CONTENT_DIR . '/interactives/kompas-cennostej.html', '<html><head></head><body></body></html>' );
check( gdpsy_interactive_document( 102 ) === false, 'An empty body must hide the demo section' );
$posts[103] = new WP_Post( 103 ); $posts[103]->post_type = 'interactive';
file_put_contents( WP_CONTENT_DIR . '/interactives/kompas-cennostej.html', '<html><head></head><div>Broken document</div></html>' );
check( gdpsy_interactive_document( 103 ) === false, 'A malformed document must fall back to the standard template' );
unlink( WP_CONTENT_DIR . '/interactives/kompas-cennostej.html' );
rmdir( WP_CONTENT_DIR . '/interactives' ); rmdir( WP_CONTENT_DIR );
$raw = array( 'price' => '0' );
check( gdpsy_interactive_price( gdpsy_interactive_data( 100 ) ) === '0 ₽', 'An explicit zero must remain distinguishable from a missing price' );
$raw = array( 'price' => '12000', 'price_from' => '1' );
check( gdpsy_interactive_price( gdpsy_interactive_data( 100 ) ) === 'от 12 000 ₽', 'From-price must render' );

$_GET['goal'] = array( 'pause' );
check( gdpsy_interactive_goal() === '', 'Array query must be ignored' );
$_GET['goal'] = 'unlisted';
check( gdpsy_interactive_goal() === '', 'Unknown goal must be ignored' );
$_GET = array( 'goal' => 'new-goal', 'topic' => 'stress', 'type' => 'quiz', 'approach' => 'cbt' );
check( gdpsy_interactive_filters() === $_GET, 'All four taxonomy filters must accept registered terms, including new goal slugs' );
$_GET['topic'] = array( 'stress' ); $_GET['type'] = 'unlisted';
check( gdpsy_interactive_filters()['topic'] === '' && gdpsy_interactive_filters()['type'] === '', 'Array and unknown taxonomy inputs must be ignored' );
$_GET = array();
$_GET['goal'] = 'pause';
class Query {
	public $values = array();
	public $main = true;
	public $archive = true;
	public function is_main_query() { return $this->main; }
	public function is_post_type_archive( $type ) { return $this->archive && $type === 'interactive'; }
	public function get( $key ) { return $this->values[ $key ] ?? null; }
	public function set( $key, $value ) { $this->values[ $key ] = $value; }
}
$q = new Query();
$q->values['meta_query'] = array( 'relation' => 'OR', array( 'key' => 'external', 'value' => 'yes' ) );
gdpsy_interactive_query( $q );
check( $q->values['post_status'] === 'publish' && $q->values['has_password'] === false, 'Archive must exclude unpublished/protected records' );
check( $q->values['posts_per_page'] === 12, 'Archive must paginate' );
check( $q->values['meta_query']['relation'] === 'OR' && $q->values['_gdpsy_interactive_filters']['goal'] === 'pause', 'Existing constraints must survive while catalog filters are tracked separately' );
$_GET = array( 'selection' => '1', 'selection_ids' => '12,34,12,0' );
$selection_query = new Query(); gdpsy_interactive_query( $selection_query );
check( $selection_query->values['post__in'] === array( 12, 34 ), 'Selection must deduplicate valid IDs' );
$_GET['selection_ids'] = '1) OR 1=1';
$selection_query = new Query(); gdpsy_interactive_query( $selection_query );
check( $selection_query->values['post__in'] === array( 0 ), 'Invalid/empty selection must not expose the full catalog' );
$_GET['selection_ids'] = array( 12 );
check( gdpsy_interactive_saved_ids() === array(), 'Array selection must be rejected' );
$_GET = array();
$q2 = new Query(); $q2->main = false; gdpsy_interactive_query( $q2 );
check( $q2->values === array(), 'Secondary queries must remain untouched' );
$clauses = array( 'where' => 'existing', 'orderby' => 'existing order', 'limits' => 'LIMIT 12' );
check( gdpsy_interactive_catalog_clauses( $clauses, $q2 ) === $clauses, 'Unmarked queries, including relationship selectors, must keep their SQL' );
$assigned_goals = array( (object) array( 'name' => 'Новая задача' ) );
check( gdpsy_interactive_data( 100 )['goal_label'] === 'Новая задача', 'Taxonomy labels must override the old goal field' );
$assigned_goals = false;

foreach ( range( 1, 5 ) as $id ) { $posts[ $id ] = new WP_Post( $id ); $kinds[ $id ] = 'consept'; }
$posts[2]->post_status = 'draft';
$posts[3]->post_password = 'secret';
$posts[4]->post_type = 'post';
$kinds[5] = 'project';
$raw = array( 'concepts' => array( 1, 2, 3, 4, 5, 1, array(), null ) );
$data = gdpsy_interactive_data( 100 );
check( array_keys( $data['concepts'] ) === array( 1 ), 'Only public unprotected concepts may be linked, without duplicates' );
check( gdpsy_interactive_data( 100, false )['concepts'] === array(), 'Archive cards do not need related concept queries' );
$raw['projects'] = array( 5, 1, 2 );
check( array_keys( gdpsy_interactive_data( 100 )['projects'] ) === array( 5 ), 'Project examples must remain distinct from included concepts' );
check( gdpsy_interactive_data( 100, false )['projects'] === array(), 'Archive cards do not need project links' );
$args = array( 'meta_query' => array( array( 'key' => 'other', 'value' => 'keep' ) ), 's' => 'Search' );
$filtered = gdpsy_interactive_project_query( $args );
check( $filtered['meta_query'][1]['value'] === 'project' && $filtered['s'] === 'Search' && $filtered['meta_query'][0] === $args['meta_query'], 'Project selector must preserve search and other constraints' );
foreach ( array( 'gdpsy_interactive_concept_query', 'gdpsy_interactive_project_query', 'gdpsy_portfolio_interactive_query' ) as $callback ) {
	$filtered = $callback( array( 'post_type' => array( 'portfolio' ), 's' => 'Search', 'posts_per_page' => 20 ) );
	check( count( $filtered['post_type'] ) === 1, 'ACF counts post_type after the query filter: ' . $callback );
	$expected_type = $callback === 'gdpsy_portfolio_interactive_query' ? 'interactive' : 'portfolio';
	check( $filtered['post_type'] === array( $expected_type ), 'The relationship post type must remain an array: ' . $callback );
	check( $filtered['s'] === 'Search' && $filtered['posts_per_page'] === 20, 'ACF search and pagination must survive: ' . $callback );
}

$raw = array( 'summary' => 'Описание', 'task' => 'Задача', 'scenario' => '<strong>Сценарий</strong><ul><li>Пример</li></ul>', 'basis_ref' => '<em>Основа</em>', 'adaptation' => 'Адаптация', 'extra_work' => 'Новая логика', 'basis_kind' => 'method', 'basis_text' => 'Основа', 'sources' => array( array( 'label' => 'Источник', 'url' => 'https://example.org/' ) ), 'data_input' => 'Ответы', 'data_storage' => 'Браузер', 'data_transfer' => 'Не передаются', 'data_delete' => 'Сброс', 'price' => 12000, 'price_note' => 'Условия', 'concepts' => array( 1 ), 'projects' => array( 5 ) );
$html = render_single();
foreach ( array( 'Описание', '<strong>Сценарий</strong>', '<ul><li>Пример</li></ul>', '<em>Основа</em>', 'Адаптация', '12 000 ₽', 'Концепт 1' ) as $copy ) { check( str_contains( $html, $copy ), 'Missing field: ' . $copy ); }
foreach ( array( 'Что сможет сделать посетитель', 'Новая логика', 'Основа инструмента', 'Работа с данными', 'Условия' ) as $removed ) { check( ! str_contains( $html, $removed ), 'Legacy field must not be public: ' . $removed ); }
preg_match_all( '/href="#([^"]+)"/', $html, $anchors );
foreach ( $anchors[1] as $anchor ) { check( str_contains( $html, 'id="' . $anchor . '"' ), 'Missing TOC target: ' . $anchor ); }
check( substr_count( $html, '<h1 ' ) === 1 && ! str_contains( $html, 'Попробуйте инструмент' ), 'One H1 and no fake demo' );
check( str_contains( $html, 'Примеры использования' ) && str_contains( $html, '/portfolio/5/' ) && str_contains( $html, 'интерактив включён в его стоимость' ), 'Project examples and concept inclusion must both render with different meanings' );
$demo = '<div>Рабочая демонстрация</div>';
check( str_contains( render_single(), 'Рабочая демонстрация' ), 'Future demo component must render in its reserved location' );
$protected = true;
$html = render_single();
check( str_contains( $html, 'Пароль' ) && ! str_contains( $html, 'Рабочая демонстрация' ) && ! str_contains( $html, '12 000 ₽' ), 'Protected page must not leak fields or demo' );
$protected = false; $demo = ''; $raw = array();
$html = render_single();
check( ! str_contains( $html, 'id="gz-interactive-data"' ) && ! str_contains( $html, 'id="gz-interactive-basis"' ), 'Empty sections must be omitted' );
check( str_contains( $html, 'Стоимость уточняется' ), 'Empty record must remain usable' );
$schema = gdpsy_interactive_schema( array( 'crumbs' => array( '@type' => 'BreadcrumbList' ), 'page' => array( '@type' => 'WebPage', 'breadcrumb' => 'crumbs', 'name' => 'Keep' ) ) );
check( ! isset( $schema['crumbs'] ) && ! isset( $schema['page']['breadcrumb'] ) && $schema['page']['name'] === 'Keep', 'Only duplicate breadcrumb schema must be removed' );
echo "PASS: price, filters, access, rich text fields, concepts, demo slot, protection, empty states, schema\n";



