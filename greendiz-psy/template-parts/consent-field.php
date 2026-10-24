<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$gdpsy_policy = gdpsy_privacy_url();
?>
<label class="gz-consent"><input type="checkbox" name="consent" value="1" required><span>Даю <a href="<?php echo esc_url( gdpsy_consent_url() ); ?>" target="_blank" rel="noopener noreferrer">согласие на обработку персональных данных</a> для ответа на заявку.</span></label>
<?php if ( $gdpsy_policy ) : ?><p class="gz-consent-note">Порядок обработки данных — в <a href="<?php echo esc_url( $gdpsy_policy ); ?>" target="_blank" rel="noopener noreferrer">Политике обработки персональных данных</a>.</p><?php endif; ?>
