<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$gdpsy_vdoh_slides = array(
	array( 'id' => 'breath', 'title' => 'Дыхание', 'text' => 'Кот Соломон задаёт ритм: вдох носом, медленный выдох. Одним касанием его можно сменить на человека.' ),
	array( 'id' => 'views', 'title' => 'Десять образов', 'text' => 'Спираль, вода, одуванчик, а ещё круг, пузырь, кольца, розетка, частицы, волна и лёгкие. Ритм, звук и вибрация настраиваются.' ),
	array( 'id' => 'mood', 'title' => 'Как ты сейчас?', 'text' => 'Одно касание по полю вместо анкеты. Слова помогают уточнить состояние, а приложение подбирает практики.' ),
	array( 'id' => 'voice', 'title' => 'Голос поддержки', 'text' => 'Ответить внутреннему критику так, как ответил бы близкому другу. В конце видна разница до и после.' ),
	array( 'id' => 'scenarios', 'title' => 'Три сценария', 'text' => 'Худший, лучший и самый вероятный исход, а потом шаг, который можно сделать прямо сейчас.' ),
	array( 'id' => 'needs', 'title' => 'Чекап потребностей', 'text' => 'Двенадцать вопросов о воде, еде, сне и тишине. На финале карта и простые шаги на сегодня.' ),
	array( 'id' => 'compass', 'title' => 'Компас ценностей', 'text' => 'Пять областей жизни, ориентиры в каждой и фокус на ближайшее время.' ),
	array( 'id' => 'warmup', 'title' => 'Зарядка с котом', 'text' => 'Короткая на 10 минут и длинная на 17. Упражнения показывает человек, а кот делает их рядом.' ),
);
?>
<figure class="gz-vs" id="vdSlider">
	<p class="gz-vs-hidden">Короткая демонстрация «Вдоха» из восьми видео: дыхательный виджет, образы дыхания, поле «Как ты сейчас?», практики «Голос поддержки», «Три сценария», «Чекап потребностей», «Компас ценностей» и «Зарядка с котом».</p>
	<div class="gz-vs-phone">
		<div class="gz-vs-screen">
			<video class="gz-vs-video" controls muted playsinline preload="metadata" width="624" height="1334" poster="<?php echo esc_url( gdpsy_vdoh_media( 'slide-breath.jpg' ) ); ?>" aria-label="Демонстрация приложения «Вдох»"><source src="<?php echo esc_url( gdpsy_vdoh_media( 'slide-breath.mp4' ) ); ?>" type="video/mp4"></video>
		</div>
	</div>
	<ol class="gz-vs-segs">
		<?php foreach ( $gdpsy_vdoh_slides as $gdpsy_slide_index => $gdpsy_slide ) : ?>
			<li><button type="button" data-src="<?php echo esc_url( gdpsy_vdoh_media( 'slide-' . $gdpsy_slide['id'] . '.mp4' ) ); ?>" data-poster="<?php echo esc_url( gdpsy_vdoh_media( 'slide-' . $gdpsy_slide['id'] . '.jpg' ) ); ?>" data-title="<?php echo esc_attr( $gdpsy_slide['title'] ); ?>" data-text="<?php echo esc_attr( $gdpsy_slide['text'] ); ?>" aria-label="<?php echo esc_attr( ( $gdpsy_slide_index + 1 ) . '. ' . $gdpsy_slide['title'] ); ?>"><i></i></button></li>
		<?php endforeach; ?>
	</ol>
	<div class="gz-vs-bar">
		<figcaption class="gz-vs-cap" aria-live="polite"><strong><?php echo esc_html( $gdpsy_vdoh_slides[0]['title'] ); ?></strong><span><?php echo esc_html( $gdpsy_vdoh_slides[0]['text'] ); ?></span></figcaption>
		<button class="gz-vs-pp" type="button" aria-pressed="false" aria-label="Поставить на паузу" hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="gz-vs-pp-pause" d="M9 6v12M15 6v12"/><path class="gz-vs-pp-play" d="M8 5.5v13l10.5-6.5z"/></svg></button>
	</div>
</figure>
