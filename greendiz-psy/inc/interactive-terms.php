<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function gdpsy_interactive_term_sources() {
	return array(
		'gdpsy_i_topic'    => 'gdpsy_c_specialty',
		'gdpsy_i_approach' => 'gdpsy_c_approach',
	);
}

function gdpsy_seed_interactive_terms() {
	if ( ! is_admin() || ! current_user_can( 'manage_categories' ) || get_option( 'gdpsy_interactive_terms_seeded' ) === '1' ) {
		return;
	}
	$defaults = gdpsy_concept_default_terms();
	$failed   = false;
	foreach ( gdpsy_interactive_term_sources() as $taxonomy => $source ) {
		if ( ! taxonomy_exists( $taxonomy ) || empty( $defaults[ $source ] ) ) {
			$failed = true;
			continue;
		}
		foreach ( $defaults[ $source ] as $slug => $term ) {
			if ( term_exists( $slug, $taxonomy ) ) {
				continue;
			}
			if ( is_wp_error( wp_insert_term( $term[0], $taxonomy, array( 'slug' => $slug, 'description' => $term[1] ) ) ) ) {
				$failed = true;
			}
		}
	}
	if ( ! $failed ) {
		update_option( 'gdpsy_interactive_terms_seeded', '1', false );
	}
}
add_action( 'init', 'gdpsy_seed_interactive_terms', 25 );

function gdpsy_interactive_goal_type_terms() {
	return array(
		'gdpsy_i_goal' => array(
			'next-step' => array( 'Выбрать следующий шаг', 'Результат подсказывает один конкретный шаг на ближайшее время, или человек выбирает маленькое действие, с которого начнёт; шаг выбирается из вариантов, записывается или приходит как рекомендация', array( 'vybrat-sleduyushhij-shag' ) ),
			'notice' => array( 'Заметить состояние', 'Интерактив помогает увидеть, как человек чувствует себя сейчас или в последние дни: настроение, усталость, потребности, ощущения в теле' ),
			'track' => array( 'Отслеживать динамику', 'Отметки или записи копятся и сравниваются во времени: настроение, сон, привычки, повторные замеры' ),
			'prepare-session' => array( 'Подготовиться к консультации', 'Человек формулирует, что хочет обсудить со специалистом: запрос, вопросы, события, ожидания; итог можно взять с собой на встречу' ),
			'support' => array( 'Поддержать себя', 'Человек получает или создаёт для себя опору: тёплые слова, благодарность, сочувствие к себе, список ресурсов' ),
			'express' => array( 'Подобрать слова', 'Результат даёт готовые формулировки для чувств, потребностей, границ или трудного разговора' ),
			'understand' => array( 'Понять себя', 'Итог про устойчивое: черты, ценности, потребности, отношение к себе, привычные реакции' ),
			'seek-help' => array( 'Понять, пора ли к специалисту', 'Человек получает ориентир, стоит ли обратиться за помощью; результат не называется диагнозом' ),
			'reflect' => array( 'Разобраться в ситуации', 'Человек раскладывает конкретную ситуацию или отношения: что происходит, чего не хватает, о чём нужен разговор' ),
			'thoughts' => array( 'Разобраться с мыслями', 'Человек проверяет или переформулирует мысли и убеждения: тревожные прогнозы, самокритику, «а что, если»' ),
			'pause' => array( 'Сделать паузу', 'Короткая передышка без острого напряжения: остановиться, переключить внимание, размяться' ),
			'plan' => array( 'Составить план', 'Результат — план из нескольких шагов, сфер или целей с порядком, сроками или приоритетами' ),
			'urge' => array( 'Справиться с импульсом', 'Есть сильный порыв сделать что-то сгоряча: купить, закурить, написать, сорваться; цель — не действовать сразу и переждать волну' ),
			'learn' => array( 'Узнать новое', 'Главная ценность — объяснение: как что-то устроено, чем отличается, что с этим делать' ),
			'sleep' => array( 'Уснуть', 'Человек готовится ко сну или пытается заснуть: расслабление, засыпание, завершение дня' ),
			'calm' => array( 'Успокоиться', 'Есть сильное напряжение, тревога, злость или паника; цель — снизить интенсивность: дыхание, заземление, расслабление' ),
		),
		'gdpsy_i_type' => array(
			'journal' => array( 'Дневник/трекер', 'Человек делает записи или отметки, которые копятся во времени: настроение, мысли, благодарность, привычки' ),
			'game' => array( 'Игра/карточки', 'Игровая механика вместо вопросов: выбор или перетаскивание карточек, песочница, случайная подсказка' ),
			'map' => array( 'Карта', 'Человек отмечает ответ на схеме: колесо сфер, силуэт тела, поле-шкала; утверждений для оценки нет' ),
			'quiz' => array( 'Квиз', 'До 10 вопросов и один итог: тип, вывод, совет или разбор верных ответов; без профиля по сферам и без баллов шкалы' ),
			'questionnaire' => array( 'Опросник', 'Авторские утверждения со шкалой ответов, сгруппированные по сферам; итог — профиль по сферам или сравнение с партнёром', array( 'oprosnik' ) ),
			'planner' => array( 'Планировщик', 'Человек сам составляет план: цели, шаги, сроки, приоритеты; итог — план, который можно взять с собой' ),
			'practice' => array( 'Практика', 'Интерактив ведёт человека по шагам со временем или счётом: дыхание, расслабление, заземление, зарядка' ),
			'test-screening' => array( 'Тест/скрининг', 'Основан на названной опубликованной шкале, баллы считаются по её ключу; результат — уровень или диапазон, без диагноза' ),
			'exercise' => array( 'Упражнение', 'Задание, в котором человек сам пишет, выбирает или формулирует; оценки по шкале нет или она вспомогательная' ),
			'checklist' => array( 'Чек-лист', 'Человек отмечает пункты готового списка («хочу / нет», «было / не было»); баллов и профиля нет, итог — отобранные пункты' ),
		),
	);
}

function gdpsy_seed_interactive_goal_type_terms() {
	if ( ! is_admin() || ! current_user_can( 'manage_categories' ) || get_option( 'gdpsy_interactive_goal_type_seeded' ) === '2' ) {
		return;
	}
	$failed = false;
	foreach ( gdpsy_interactive_goal_type_terms() as $taxonomy => $terms ) {
		if ( ! taxonomy_exists( $taxonomy ) ) {
			$failed = true;
			continue;
		}
		foreach ( $terms as $slug => $term ) {
			$current = get_term_by( 'slug', $slug, $taxonomy );
			foreach ( ! $current && ! empty( $term[2] ) ? $term[2] : array() as $old_slug ) {
				$current = get_term_by( 'slug', $old_slug, $taxonomy );
			}
			$args = array( 'slug' => $slug, 'description' => $term[1] );
			$result = $current ? wp_update_term( $current->term_id, $taxonomy, $args + array( 'name' => $term[0] ) ) : wp_insert_term( $term[0], $taxonomy, $args );
			if ( is_wp_error( $result ) ) {
				$failed = true;
			}
		}
	}
	if ( ! $failed ) {
		update_option( 'gdpsy_interactive_goal_type_seeded', '2', false );
	}
}
add_action( 'init', 'gdpsy_seed_interactive_goal_type_terms', 26 );
