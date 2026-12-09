<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?>
<div class="gz-cookie" id="cookie" role="region" aria-label="Уведомление о cookie" hidden>
  <p>Сайт использует cookie и Яндекс.Метрику</p>
  <p class="gz-cookie-links"><a href="<?php echo esc_url( gdpsy_page_url( 'analytics-consent' ) ); ?>" target="_blank" rel="noopener noreferrer">Согласие</a><span aria-hidden="true"> · </span><a href="<?php echo esc_url( gdpsy_privacy_url() ); ?>" target="_blank" rel="noopener noreferrer">Политика</a></p>
  <div class="gz-cookie-actions"><button class="gz-button gz-button--compact" type="button" data-cookie="accepted">Принять</button><button class="gz-text-action" type="button" data-cookie="rejected">Отказаться</button></div>
  <p data-cookie-status role="status" aria-live="polite" hidden></p>
</div>

