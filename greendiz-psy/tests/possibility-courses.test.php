<?php
error_reporting( E_ALL );
define( 'ABSPATH', '/new/' );
function add_action() {}
function get_post_field( $field, $id = 1, $context = '' ) { return $field === 'post_name' ? $GLOBALS['slug'] : ( $field === 'post_excerpt' ? $GLOBALS['excerpt'] : '' ); }
function is_page_template( $template ) { return $GLOBALS['template'] === $template; }
function get_queried_object_id() { return 1; }
function check( $condition, $label ) { if ( ! $condition ) { throw new RuntimeException( $label ); } echo "PASS: $label\n"; }
require dirname( __DIR__ ) . '/inc/possibilities.php';
$GLOBALS['slug'] = 'kursy-i-intensivy';
$GLOBALS['template'] = 'page-possibility.php';
check( gdpsy_possibility_key( 1 ) === 'courses' && gdpsy_is_courses_possibility(), 'published course URL uses course data' );
$GLOBALS['slug'] = 'courses';
check( gdpsy_is_courses_possibility(), 'legacy course URL remains supported' );
$GLOBALS['slug'] = 'blog-i-prodvizhenie';
check( gdpsy_is_blog_possibility() && ! gdpsy_is_courses_possibility(), 'blog remains isolated' );
$GLOBALS['template'] = 'page.php';
check( ! gdpsy_is_blog_possibility() && ! gdpsy_is_courses_possibility(), 'ordinary pages remain isolated' );
function post_password_required() { return $GLOBALS['locked']; }
function get_query_var( $key ) { return $GLOBALS['page']; }
function get_the_ID() { return 1; }
function wp_strip_all_tags( $s ) { return strip_tags( $s ); }
function wp_kses_post( $s ) { return $s; }
function wpautop( $s ) { return '<p>' . $s . '</p>'; }
function esc_html( $s ) { return htmlspecialchars( $s, ENT_QUOTES ); }
function esc_attr( $s ) { return esc_html( $s ); }
function esc_url( $s ) { return esc_attr( $s ); }
function home_url( $s ) { return 'https://example.test' . $s; }
function gdpsy_page_breadcrumbs() { return array(); }
function get_template_part() {}
function post_class( $s ) { echo 'class="' . esc_attr( $s ) . '"'; }
function the_title() { echo 'Курсы и интенсивы'; }
function the_content() { echo 'PRIVATE CONTENT'; }
function get_page_by_path() { return null; }
function wp_link_pages() {}
$GLOBALS['excerpt'] = '';
foreach ( array( array( false, 0 ), array( true, 0 ), array( false, 2 ) ) as $state ) {
 [$GLOBALS['locked'], $GLOBALS['page']] = $state;
 ob_start(); require dirname( __DIR__ ) . '/template-parts/possibility-courses.php'; $html = ob_get_clean();
 $full = ! $state[0] && $state[1] < 2;
 check( str_contains( $html, 'gz-course-survey' ) === $full, 'survey CTA only on public first page: ' . json_encode( $state ) );
 check( str_contains( $html, 'Уроки, материалы и обратная связь' ) === $full, 'presentation respects password and pagination: ' . json_encode( $state ) );
 if ( $full ) {
  check( substr_count( $html, '<img ' ) === 3, 'three course slides render on the public first page' );
  check( strpos( $html, 'Курс или интенсив' ) < strpos( $html, 'data-course-slider' ), 'introduction is available before the course demonstration' );
  preg_match_all( '/href="#([^"]+)"/', $html, $links );
  foreach ( $links[1] as $id ) { check( str_contains( $html, 'id="' . $id . '"' ), 'contents anchor resolves: ' . $id ); }
 }
}

define( 'MINUTE_IN_SECONDS', 60 );
function wp_unslash( $v ) { return is_array( $v ) ? array_map( 'wp_unslash', $v ) : stripslashes( $v ); }
function wp_slash( $v ) { return $v; }
function sanitize_textarea_field( $v ) { return strip_tags( $v ); }
if ( ! function_exists( 'mb_strlen' ) ) { function mb_strlen( $s ) { return preg_match_all( '/./us', $s ); } }
function is_email( $s ) { return filter_var( $s, FILTER_VALIDATE_EMAIL ); }
function wp_verify_nonce( $s, $action ) { return $s === 'test-nonce'; }
function wp_doing_ajax() { return true; }
class TestResponse extends RuntimeException {
 public $success;
 public function __construct( $success, $message ) { parent::__construct( $message ); $this->success = $success; }
}
function wp_send_json_success( $data, $status ) { throw new TestResponse( true, $data['message'] ); }
function wp_send_json_error( $data, $status ) { throw new TestResponse( false, $data['message'] ); }
function wp_json_encode( $v ) { return json_encode( $v ); }
function wp_salt() { return 'test-only'; }
function get_transient() { return false; }
function set_transient() {}
function add_option() { return true; }
function delete_option() {}
function current_time() { return '2026-10-20'; }
function gdpsy_privacy_url() { return 'https://example.test/privacy/'; }
function gdpsy_email() { return 'owner@example.test'; }
function is_wp_error( $v ) { return false; }
function wp_insert_post( $entry, $error ) { $GLOBALS['saved'] = $entry; return 42; }
function wp_mail( $to, $subject, $message, $headers ) { $GLOBALS['mail'] = $message; return true; }
function sanitize_email( $s ) { return $s; }
function update_post_meta() {}
function admin_url( $s ) { return 'https://example.test/wp-admin/' . $s; }
require dirname( __DIR__ ) . '/inc/submissions.php';
$_SERVER['REQUEST_METHOD'] = 'POST';
$base = array( 'kind' => 'survey', 'gdpsy_nonce' => 'test-nonce', 'website' => '', 'consent' => '1', 'email' => 'reader@example.test', 'program' => 'Пока только идея' );
foreach ( array( 'yes' => 'Да', 'maybe' => 'Возможно, хочу разобраться', 'no' => 'Пока нет' ) as $value => $label ) {
 $_POST = $base + array( 'interest' => $value ); $GLOBALS['saved'] = null;
 try { gdpsy_submit(); } catch ( TestResponse $r ) { check( $r->success, 'survey accepts interest: ' . $value ); }
 check( $GLOBALS['saved']['meta_input']['_gdpsy_answers']['Интерес к курсам на своём сайте'] === $label, 'interest stored privately: ' . $value );
 check( str_contains( $GLOBALS['mail'], $label ), 'interest included in local mail stub: ' . $value );
 check( $GLOBALS['saved']['meta_input']['_gdpsy_answers']['Письмо о запуске'] === 'Нет', 'launch email requires separate opt-in' );
}
foreach ( array( 'unknown', array( 'yes' ), '' ) as $invalid ) {
 $_POST = $base + array( 'interest' => $invalid ); $GLOBALS['saved'] = null;
 try { gdpsy_submit(); } catch ( TestResponse $r ) { check( ! $r->success && $GLOBALS['saved'] === null, 'invalid interest rejected: ' . json_encode( $invalid ) ); }
}
$_POST = $base; $GLOBALS['saved'] = null;
try { gdpsy_submit(); } catch ( TestResponse $r ) { check( $r->success, 'cached old form without interest still accepted' ); }
check( $GLOBALS['saved']['meta_input']['_gdpsy_answers']['Интерес к курсам на своём сайте'] === 'Не отвечено', 'old form does not imply positive interest' );
function wp_create_nonce() { return 'test-nonce'; }
ob_start(); require dirname( __DIR__ ) . '/template-parts/course-survey.php'; $form_html = ob_get_clean();
check( substr_count( $form_html, 'id="gz-survey-form"' ) === 1, 'shared course form rendered once' );
check( substr_count( $form_html, 'name="interest"' ) === 3, 'three interest choices rendered' );
check( str_contains( $form_html, 'value="yes" required' ) && ! str_contains( $form_html, 'value="yes" checked' ), 'interest requires an explicit choice' );
check( str_contains( $form_html, 'При запуске модуля' ), 'discount terms mention module launch' );
function is_page() { return true; }
function is_singular( $type ) { return false; }
function gdpsy_is_interactive() { return false; }
function is_front_page() { return $GLOBALS['scope'] === 'home'; }
function gdpsy_is_price_page() { return $GLOBALS['scope'] === 'price'; }
function gdpsy_is_project_case() { return false; }
function gdpsy_is_gipnopro_case() { return false; }
function gdpsy_is_vdoh_case() { return false; }
function gdpsy_is_blog_archive() { return false; }
function gdpsy_is_article() { return false; }
function is_post_type_archive() { return false; }
function gdpsy_has_landing() { return false; }
function get_page_template() { return '/theme/' . $GLOBALS['template']; }
function get_theme_file_path( $s ) { return '/theme/' . $s; }
function get_theme_file_uri( $s ) { return 'https://example.test/theme/' . $s; }
function wp_enqueue_style( $name ) { $GLOBALS['assets'][] = $name; }
function wp_enqueue_script( $name ) { $GLOBALS['assets'][] = $name; }
function wp_add_inline_script() {}
define( 'GDPSY_VERSION', 'test' );
require dirname( __DIR__ ) . '/inc/enqueue.php';
foreach ( array( 'courses', 'blog', 'home', 'price' ) as $scope ) {
 $GLOBALS['scope'] = $scope;
 $GLOBALS['slug'] = $scope === 'courses' ? 'kursy-i-intensivy' : ( $scope === 'blog' ? 'blog-i-prodvizhenie' : $scope );
 $GLOBALS['template'] = in_array( $scope, array( 'courses', 'blog' ), true ) ? 'page-possibility.php' : 'page.php';
 $GLOBALS['assets'] = array(); gdpsy_enqueue();
 check( in_array( 'gdpsy-possibility-courses', $GLOBALS['assets'], true ) === ( $scope === 'courses' ), 'course design stays isolated: ' . $scope );
 check( in_array( 'gdpsy-cost', $GLOBALS['assets'], true ) === ( $scope !== 'blog' ), 'survey script scoped correctly: ' . $scope );
 check( in_array( 'gdpsy-cabinet-survey', $GLOBALS['assets'], true ) === in_array( $scope, array( 'home', 'price' ), true ), 'cabinet script scoped correctly: ' . $scope );
 check( in_array( 'gdpsy-possibility-blog', $GLOBALS['assets'], true ) === in_array( $scope, array( 'courses', 'blog' ), true ), 'series styles scoped correctly: ' . $scope );
}


