<?php if ( ! defined( 'ABSPATH' ) ) { exit; } ?>
	<div class="gz-interactive-dark">
		<?php get_template_part( 'template-parts/contact', null, array( 'dark' => true, 'popup_source' => true, 'message' => 'Здравствуйте, Анастасия! Хочу обсудить подключение интерактива «' . gdpsy_text( get_the_title( get_queried_object_id() ) ) . '» к моему сайту.' ) ); ?>
		<?php get_template_part( 'template-parts/site-footer', null, array( 'dark' => true ) ); ?>
	</div>
	<?php get_template_part( 'template-parts/navigation' ); ?>
	<?php get_template_part( 'template-parts/contact-dialog' ); ?>
	<?php if ( gdpsy_has_landing() ) : ?>
	<div class="gz-cookie" id="cookie" role="region" aria-label="Уведомление о cookie" hidden><p>Сайт использует <a href="<?php echo esc_url( gdpsy_privacy_url() ); ?>">cookie</a>.</p><button class="gz-button gz-button--compact" type="button" data-cookie="all">Ок</button></div>
	<?php endif; ?>
</div>
</div>
</template>
<div slot="interactive-demo" data-gdpsy-interactive-demo><?php echo gdpsy_interactive_document( get_queried_object_id() )['body']; ?></div>
</div>
<?php wp_footer(); ?>
</body>
</html>

