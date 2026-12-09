<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$document = gdpsy_consent_document( 'survey' );
if ( ! $document || empty( $document['conditional_launch'] ) ) {
	return;
}
?>
<label class="gz-consent"><input class="ym-disable-keys" type="checkbox" name="launch" value="yes"><span><?php echo esc_html( gdpsy_launch_label() ); ?></span></label>
