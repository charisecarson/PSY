<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$kind = $args['kind'] ?? 'contact';
$consent_url = gdpsy_consent_url( $kind );
$document = gdpsy_consent_document( $kind );
?>
<?php if ( $document ) : ?>
<input type="hidden" name="consent_revision" value="<?php echo esc_attr( $document['revision'] ); ?>">
<label class="gz-consent"><input type="checkbox" name="consent" value="1" required><span>Даю <a href="<?php echo esc_url( $consent_url ); ?>" target="_blank" rel="noopener noreferrer">согласие</a> на <a href="<?php echo esc_url( gdpsy_privacy_url() ); ?>" target="_blank" rel="noopener noreferrer">обработку персональных данных</a>.</span></label>
<?php else : ?>
<p class="gz-footnote">Отправка временно недоступна: согласие на обработку данных ещё не опубликовано.</p>
<?php endif; ?>
