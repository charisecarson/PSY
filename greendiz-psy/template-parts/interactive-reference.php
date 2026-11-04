<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
$gdpsy_reference = gdpsy_interactive_reference();
if ( ! $gdpsy_reference ) { return; }
?>
<details class="gz-interactive-ref" id="gz-interactive-reference">
	<summary>
		<span class="gz-eyebrow">Справочник</span>
		<h2 id="gz-interactive-reference-title">Что значат<br>фильтры каталога</h2>
		<span class="gz-interactive-ref-lead">Задача, тема, тип и подход: коротко о том, как я размечаю каждый инструмент. Нажмите на название, и каталог покажет подходящие.</span>
		<span class="gz-interactive-ref-toggle" aria-hidden="true"></span>
	</summary>
	<div class="gz-interactive-ref-body">
		<div class="gz-interactive-ref-side"><div class="gz-interactive-ref-tabs" role="tablist" aria-label="Фильтры каталога" hidden></div></div>
		<div class="gz-interactive-ref-panels">
			<?php foreach ( $gdpsy_reference as $gdpsy_key => $gdpsy_group ) : ?>
			<section class="gz-interactive-ref-group" id="gz-reference-<?php echo esc_attr( $gdpsy_key ); ?>" aria-labelledby="gz-reference-<?php echo esc_attr( $gdpsy_key ); ?>-title" data-ref-count="<?php echo count( $gdpsy_group['items'] ); ?>">
				<h3 id="gz-reference-<?php echo esc_attr( $gdpsy_key ); ?>-title"><?php echo esc_html( $gdpsy_group['label'] ); ?></h3>
				<p class="gz-interactive-ref-hint"><?php echo esc_html( $gdpsy_group['hint'] ); ?></p>
				<dl class="gz-interactive-ref-terms">
					<?php foreach ( $gdpsy_group['items'] as $gdpsy_item ) : ?>
					<div class="gz-interactive-ref-term">
						<dt><a href="<?php echo esc_url( $gdpsy_item['url'] ); ?>"><?php echo esc_html( $gdpsy_item['name'] ); ?></a></dt>
						<?php if ( $gdpsy_item['description'] !== '' ) : ?><dd><?php echo esc_html( $gdpsy_item['description'] ); ?></dd><?php endif; ?>
					</div>
					<?php endforeach; ?>
				</dl>
			</section>
			<?php endforeach; ?>
		</div>
	</div>
</details>
