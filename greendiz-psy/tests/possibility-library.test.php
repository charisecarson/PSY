<?php
define( 'ABSPATH', __DIR__ );
define( 'GDPSY_VERSION', 'test' );
$state = array( 'slug' => 'praktiki-i-prilozhenie', 'template' => 'page-possibility.php', 'password' => false, 'page' => 0, 'content' => '' );
$assets = array();
function check( $condition, $message ) { if ( ! $condition ) { throw new RuntimeException( $message ); } }
function get_post_field( $field, $id = null, $context = null ) { global $state; return $field === 'post_name' ? $state['slug'] : ( $field === 'post_content' ? $state['content'] : '' ); }
function get_queried_object_id() { return 1; }
function get_the_ID() { return 1; }
function get_the_title( $post = null ) { return $post ? $post->post_title : ( $GLOBALS['state']['slug'] === 'blog-i-prodvizhenie' ? 'Блог и продвижение' : 'Практики, тесты и приложение' ); }
function the_title() { echo esc_html( get_the_title() ); }
function get_theme_file_path( $path = '' ) { return dirname( __DIR__ ) . '/' . $path; }
function get_theme_file_uri( $path ) { return '/theme/' . $path; }
function get_page_template() { return get_theme_file_path( $GLOBALS['state']['template'] ); }
function is_page_template( $template ) { return $GLOBALS['state']['template'] === $template; }
function is_page() { return true; }
function is_singular( $type ) { return false; }
function gdpsy_is_interactive() { return false; }
function is_front_page() { return false; }
function is_post_type_archive( $type ) { return false; }
function post_password_required() { return $GLOBALS['state']['password']; }
function get_query_var( $key ) { return $GLOBALS['state']['page']; }
function get_page_by_path( $path ) { return (object) array( 'ID' => 2, 'post_status' => 'publish', 'post_password' => '' ); }
function get_posts( $args ) { return array( (object) array( 'ID' => 1, 'post_title' => 'Практики, тесты и приложение' ), (object) array( 'ID' => 3, 'post_title' => 'Блог и продвижение' ) ); }
function get_permalink( $post ) { return '/possibilities/' . ( is_object( $post ) ? $post->ID : $post ) . '/'; }
function gdpsy_page_url( $slug ) { return '/' . $slug . '/'; }
function gdpsy_page_breadcrumbs( $id ) { return array(); }
function gdpsy_price_label( $key ) { return empty( $GLOBALS['missing_prices'] ) ? ( array( 'library' => '50 000 ₽', 'toolkit' => '10 000 ₽' )[ $key ] ?? '' ) : ''; }
function gdpsy_text( $text ) { return strip_tags( $text ); }
function esc_html( $text ) { return htmlspecialchars( (string) $text, ENT_QUOTES, 'UTF-8' ); }
function esc_attr( $text ) { return esc_html( $text ); }
function esc_url( $text ) { return esc_html( $text ); }
function wp_kses_post( $text ) { return $text; }
function wpautop( $text ) { return '<p>' . $text . '</p>'; }
function wp_strip_all_tags( $text ) { return strip_tags( $text ); }
function wp_trim_words( $text, $count ) { return $text; }
function wp_link_pages( $args ) {}
function home_url( $path ) { return $path; }
function post_class( $class ) { echo 'class="' . esc_attr( $class ) . '"'; }
function the_content() { echo $GLOBALS['state']['password'] ? '<form>Пароль</form>' : $GLOBALS['state']['content']; }
function get_header() {}
function get_footer() {}
function have_posts() { static $next = true; $result = $next; $next = ! $next; return $result; }
function the_post() {}
function get_template_part( $slug, $name = null, $args = array() ) { if ( $slug !== 'template-parts/breadcrumbs' ) { include get_theme_file_path( $slug . '.php' ); } }
function has_post_thumbnail() { return false; }
function wp_enqueue_style( $handle, ...$args ) { $GLOBALS['assets'][ $handle ] = $args; }
function wp_enqueue_script( $handle, ...$args ) { $GLOBALS['assets'][ $handle ] = $args; }
function wp_add_inline_script( ...$args ) {}
function add_action( ...$args ) {}
function admin_url( $path ) { return '/wp-admin/' . $path; }
function wp_json_encode( $data, $flags = 0 ) { return json_encode( $data, $flags ); }
function gdpsy_is_project_case() { return false; }
function gdpsy_is_gipnopro_case() { return false; }
function gdpsy_is_vdoh_case() { return false; }
function gdpsy_is_blog_archive() { return false; }
function gdpsy_is_article() { return false; }
function gdpsy_is_price_page() { return false; }
function gdpsy_has_landing() { return false; }
function render_page() { ob_start(); include get_theme_file_path( 'page-possibility.php' ); return ob_get_clean(); }
require get_theme_file_path( 'inc/possibilities.php' );
require get_theme_file_path( 'inc/enqueue.php' );
check( gdpsy_possibility_key( 1 ) === 'library', 'Russian library URL must resolve to library data' );
check( gdpsy_is_library_possibility(), 'Library page must use the detailed layout' );
$full = render_page();
check( substr_count( $full, '<h1 ' ) === 1, 'Exactly one H1' );
check( str_contains( $full, 'согласуются отдельно' ) && str_contains( $full, 'не подключается автоматически' ), 'PWA must remain a separately discussed option' );
check( ! str_contains( $full, '50 000 ₽' ) && str_contains( $full, '10 000 ₽ / дополнительный интерактив' ), 'Only the single interactive price must render' );
check( str_contains( $full, 'https://vdoh.greendiz.ru/' ), 'Live example must be linked' );
preg_match_all( '/href="#([^"]+)"/', $full, $anchors );
foreach ( $anchors[1] as $anchor ) { check( str_contains( $full, 'id="' . $anchor . '"' ), 'Missing TOC target: ' . $anchor ); }
gdpsy_enqueue();
check( isset( $assets['gdpsy-article'], $assets['gdpsy-possibility-blog'] ), 'Library must load the accepted layout styles' );
check( isset( $assets['gdpsy-article'][0] ) && isset( $assets['gdpsy-articles'] ), 'Navigation and related carousel assets must load' );
$missing_prices = true;
check( substr_count( render_page(), 'Стоимость уточняется' ) === 1, 'Missing price must show one fallback' );
$missing_prices = false;
$state['content'] = '<p>Материал из редактора</p>';
check( str_contains( render_page(), $state['content'] ), 'Classic Editor content must remain available' );
$state['password'] = true;
$protected = render_page();
check( str_contains( $protected, 'Пароль' ) && ! str_contains( $protected, '10 000 ₽' ) && ! str_contains( $protected, 'gz-article-toc' ), 'Protected page must not reveal service body' );
$state['password'] = false;
$state['page'] = 2;
check( ! str_contains( render_page(), '10 000 ₽' ), 'Later content pages must not repeat service body' );
$state['page'] = 0;
$state['slug'] = 'blog-i-prodvizhenie';
check( gdpsy_is_blog_possibility() && ! gdpsy_is_library_possibility(), 'Blog route must remain separate' );
check( str_contains( render_page(), 'Блог на вашем сайте' ), 'Accepted blog content must still render' );
$state['slug'] = 'library';
check( gdpsy_is_library_possibility(), 'Original library slug must remain supported' );
$state['slug'] = 'booking';
check( gdpsy_possibility_key( 1 ) === 'booking' && ! gdpsy_is_library_possibility(), 'Other possibility routes must remain intact' );
$state['slug'] = 'kursy-i-intensivy';
check( gdpsy_is_courses_possibility() && ! gdpsy_is_library_possibility(), 'New course route must remain separate' );
check( str_contains( render_page(), 'id="gz-courses-site"' ), 'New course page must keep its dedicated template' );
$state['template'] = 'page.php';
check( ! gdpsy_is_library_possibility(), 'Other page templates must not match' );
echo "PASS: routing, render, prices, TOC, assets, editor, protection, pagination, blog regression\n";
if ( getenv( 'RENDER' ) ) { echo $full; }

