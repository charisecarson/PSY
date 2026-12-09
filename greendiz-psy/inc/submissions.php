<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function gdpsy_register_submissions() {
	$capabilities = array_fill_keys( array( 'edit_post', 'read_post', 'delete_post', 'edit_posts', 'edit_others_posts', 'publish_posts', 'read_private_posts', 'delete_posts', 'delete_private_posts', 'delete_published_posts', 'delete_others_posts', 'edit_private_posts', 'edit_published_posts' ), 'manage_options' );
	$capabilities['create_posts'] = 'do_not_allow';
	register_post_type( 'gdpsy_submission', array(
		'labels' => array( 'name' => 'Обращения и опросы', 'singular_name' => 'Обращение', 'menu_name' => 'Обращения и опросы' ),
		'public' => false, 'publicly_queryable' => false, 'exclude_from_search' => true,
		'show_ui' => true, 'show_in_rest' => false, 'can_export' => false, 'rewrite' => false, 'query_var' => false,
		'supports' => array( 'title' ), 'menu_icon' => 'dashicons-email-alt',
		'capabilities' => $capabilities, 'map_meta_cap' => false,
	) );
}
add_action( 'init', 'gdpsy_register_submissions' );

function gdpsy_submission_box( $post ) {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$rows = get_post_meta( $post->ID, '_gdpsy_answers', true );
	foreach ( is_array( $rows ) ? $rows : array() as $label => $value ) {
		echo '<p><strong>' . esc_html( $label ) . ':</strong><br>' . nl2br( esc_html( gdpsy_text( $value ) ) ) . '</p>';
	}
	$status = get_post_meta( $post->ID, '_gdpsy_mail', true );
	echo '<p><strong>Уведомление по email:</strong> ' . esc_html( $status === 'not_sent' ? 'Для незавершённого опроса уведомление не отправляется.' : ( $status === 'accepted' ? 'Передано почтовой системе; доставка не подтверждена.' : 'Не отправлено. Обращение сохранено здесь.' ) ) . '</p>';
}

function gdpsy_submission_meta_boxes() {
	add_meta_box( 'gdpsy-submission-data', 'Полученные данные', 'gdpsy_submission_box', 'gdpsy_submission', 'normal', 'high' );
}
add_action( 'add_meta_boxes_gdpsy_submission', 'gdpsy_submission_meta_boxes' );

function gdpsy_form_fields( $kind ) {
	?>
	<input type="hidden" name="action" value="gdpsy_submit">
	<input type="hidden" name="kind" value="<?php echo esc_attr( $kind ); ?>">
	<input type="hidden" name="gdpsy_nonce" value="<?php echo esc_attr( wp_create_nonce( 'gdpsy_submit' ) ); ?>">
	<div class="gdpsy-honeypot" aria-hidden="true"><label>Оставьте поле пустым<input type="text" name="website" value="" autocomplete="off" tabindex="-1"></label></div>
	<?php
}

function gdpsy_post_text( $key, $limit = 5000 ) {
	if ( ! isset( $_POST[ $key ] ) || ! is_string( $_POST[ $key ] ) ) {
		return '';
	}
	$value = wp_unslash( $_POST[ $key ] );
	if ( strlen( $value ) > $limit * 4 ) {
		return '';
	}
	$value = sanitize_textarea_field( $value );
	return mb_strlen( $value ) <= $limit ? trim( $value ) : '';
}

function gdpsy_cabinet_choices( $key, $allowed, $required = true ) {
	$values = $_POST[ $key ] ?? array();
	if ( ! is_array( $values ) || count( $values ) > count( $allowed ) || ( $required && ! $values ) ) {
		return new WP_Error( 'cabinet_answers', 'Проверьте ответы опроса.' );
	}
	$clean = array();
	foreach ( $values as $value ) {
		if ( ! is_string( $value ) || ! in_array( wp_unslash( $value ), $allowed, true ) ) {
			return new WP_Error( 'cabinet_answers', 'Проверьте выбранные возможности.' );
		}
		$clean[] = wp_unslash( $value );
	}
	return array_values( array_unique( $clean ) );
}

function gdpsy_cabinet_survey_rows( $draft = false ) {
	$email = gdpsy_post_text( 'email', 200 );
	$login = gdpsy_post_text( 'client_login', 20 );
	$logins = array( 'yes' => 'Да', 'maybe' => 'Возможно', 'no' => 'Нет', 'unknown' => 'Пока не знаю' );
	if ( ( ! $draft && ( ! is_email( $email ) || ! isset( $logins[ $login ] ) ) ) || ( $draft && $login !== '' && ! isset( $logins[ $login ] ) ) ) {
		return new WP_Error( 'cabinet_answers', 'Проверьте email и ответы опроса.' );
	}
	$tools = gdpsy_cabinet_choices( 'tools', array( 'Календарь', 'Таблицы', 'Бумажные записи', 'Специальный сервис' ), ! $draft );
	$features = gdpsy_cabinet_choices( 'cabinet_features', array( 'Расписание', 'Учёт оплат', 'Заметки', 'История встреч', 'Статистика' ), ! $draft );
	$client_features = $login === 'no' || $login === '' ? array() : gdpsy_cabinet_choices( 'client_features', array( 'Свои записи', 'Перенос или отмена встречи', 'Оплаты', 'Материалы', 'Приобретённые курсы' ), false );
	foreach ( array( $tools, $features, $client_features ) as $answer ) {
		if ( is_wp_error( $answer ) ) {
			return $answer;
		}
	}
	$rows = $draft ? array( 'Статус опроса' => 'Форма не заполнена до конца' ) : array( 'Статус опроса' => 'Завершён', 'Имя' => gdpsy_post_text( 'name', 100 ), 'Email' => $email );
	$rows['Как организована практика'] = $tools ? implode( ', ', $tools ) : 'Не отвечено';
	$rows['Функции кабинета специалиста'] = $features ? implode( ', ', $features ) : 'Не отвечено';
	$rows['Личный вход клиентов'] = $logins[ $login ] ?? 'Не отвечено';
	if ( $login !== 'no' && $login !== '' ) {
		$rows['Функции для клиентов'] = $client_features ? implode( ', ', $client_features ) : 'Не выбрано';
	}
	$rows['Главная задача кабинета'] = gdpsy_post_text( 'comment', 2000 );
	if ( ! $draft ) {
		$rows['Письмо о запуске'] = gdpsy_post_text( 'launch', 10 ) === 'yes' ? 'Да' : 'Нет';
		$rows['Скидка на модуль кабинета специалиста после запуска'] = '20%';
	}
	return $rows;
}

function gdpsy_contact_success() {
	$token = $_GET['gdpsy-contact-receipt'] ?? '';
	return is_string( $token ) && preg_match( '/\A[a-zA-Z0-9]{48}\z/', $token ) && get_transient( 'gdpsy_receipt_' . hash( 'sha256', $token ) ) === 'contact';
}

function gdpsy_contact_receipt_headers() {
	if ( ! isset( $_GET['gdpsy-contact-receipt'] ) ) {
		return;
	}
	if ( ! defined( 'DONOTCACHEPAGE' ) ) {
		define( 'DONOTCACHEPAGE', true );
	}
	nocache_headers();
}
add_action( 'template_redirect', 'gdpsy_contact_receipt_headers' );

function gdpsy_submission_result( $success, $message, $status = 200 ) {
	if ( wp_doing_ajax() ) {
		if ( $success ) {
			wp_send_json_success( array( 'message' => $message ), $status );
		}
		wp_send_json_error( array( 'message' => $message ), $status );
	}
	if ( ! $success ) {
		wp_die( esc_html( $message ), 'Отправка формы', array( 'response' => $status, 'back_link' => true ) );
	}
	$url = wp_get_referer() ?: home_url( '/' );
	$url = remove_query_arg( array( 'gdpsy-sent', 'gdpsy-contact-receipt' ), $url );
	if ( gdpsy_post_text( 'kind', 20 ) === 'contact' ) {
		$token = wp_generate_password( 48, false, false );
		set_transient( 'gdpsy_receipt_' . hash( 'sha256', $token ), 'contact', 10 * MINUTE_IN_SECONDS );
		$url = preg_replace( '/#.*$/', '', $url );
		$url = add_query_arg( 'gdpsy-contact-receipt', $token, $url ) . '#gz-contact';
	} else {
		$url = add_query_arg( 'gdpsy-sent', '1', $url );
	}
	wp_safe_redirect( $url );
	exit;
}

function gdpsy_submit() {
	if ( ( $_SERVER['REQUEST_METHOD'] ?? '' ) !== 'POST' ) {
		gdpsy_submission_result( false, 'Используйте форму на сайте.', 405 );
	}
	if ( ! wp_verify_nonce( gdpsy_post_text( 'gdpsy_nonce', 100 ), 'gdpsy_submit' ) ) {
		gdpsy_submission_result( false, 'Обновите страницу и попробуйте ещё раз.', 403 );
	}
	if ( ! isset( $_POST['website'] ) || ! is_string( $_POST['website'] ) || $_POST['website'] !== '' ) {
		gdpsy_submission_result( false, 'Не удалось отправить форму.', 400 );
	}
	$kind = gdpsy_post_text( 'kind', 20 );
	if ( $kind === 'cabinet_draft' ) {
		gdpsy_submission_result( false, 'Автосохранение отключено. Отправьте заполненный опрос с согласием.', 400 );
	}
	if ( ! in_array( $kind, array( 'contact', 'survey', 'cabinet_survey' ), true ) || gdpsy_post_text( 'consent', 10 ) !== '1' ) {
		gdpsy_submission_result( false, 'Подтвердите согласие на обработку данных.', 400 );
	}
	$document = gdpsy_consent_document( $kind );
	if ( ! $document ) {
		gdpsy_submission_result( false, 'Согласие ещё не опубликовано. Попробуйте позже.', 503 );
	}
	if ( ! hash_equals( $document['revision'], gdpsy_post_text( 'consent_revision', 64 ) ) ) {
		gdpsy_submission_result( false, 'Текст согласия обновился. Обновите страницу и отправьте форму ещё раз.', 409 );
	}
	$launch = gdpsy_post_text( 'launch', 10 ) === 'yes';
	if ( $launch && ( $kind === 'contact' || empty( $document['conditional_launch'] ) ) ) {
		gdpsy_submission_result( false, 'Обновлённое согласие для письма ещё не опубликовано. Можно отправить опрос без выбора письма.', 400 );
	}
	$rows = array();
	$reply_email = '';
	if ( $kind === 'contact' ) {
		$message = gdpsy_post_text( 'message' );
		$contact = gdpsy_post_text( 'contact', 200 );
		$reply = gdpsy_post_text( 'reply', 20 );
		$methods = array( 'phone' => 'Телефон', 'email' => 'Email', 'telegram' => 'Telegram', 'max' => 'MAX' );
		$digits = preg_replace( '/\D/', '', $contact );
		if ( $message === '' || $contact === '' || ! isset( $methods[ $reply ] ) || ( $reply === 'email' && ! is_email( $contact ) ) || ( $reply === 'phone' && ( strlen( $digits ) < 10 || strlen( $digits ) > 15 ) ) || preg_match( '/[\r\n]/', $contact ) ) {
			gdpsy_submission_result( false, 'Проверьте сообщение и контакт для ответа.', 400 );
		}
		$rows = array( 'Сообщение' => $message, 'Способ связи' => $methods[ $reply ], 'Контакт' => $contact );
		$reply_email = $reply === 'email' ? $contact : '';
	} elseif ( $kind === 'cabinet_survey' ) {
		$rows = gdpsy_cabinet_survey_rows();
		if ( is_wp_error( $rows ) ) {
			gdpsy_submission_result( false, $rows->get_error_message(), 400 );
		}
		$reply_email = $rows['Email'];
	} else {
		$email = gdpsy_post_text( 'email', 200 );
		$program = gdpsy_post_text( 'program', 100 );
		$interest = gdpsy_post_text( 'interest', 20 );
		$interests = array( 'yes' => 'Да', 'maybe' => 'Возможно, хочу разобраться', 'no' => 'Пока нет' );
		$allowed_programs = array( 'Уже продаю', 'Готовлю к запуску', 'Пока только идея' );
		$allowed_features = array( 'Продажа записанного курса', 'Уроки по расписанию', 'Задания и обратная связь', 'Подписка на материалы', 'Укажу в комментарии' );
		$features = $_POST['features'] ?? array();
		if ( ! is_email( $email ) || ( isset( $_POST['interest'] ) && ! isset( $interests[ $interest ] ) ) || ! in_array( $program, $allowed_programs, true ) || ! is_array( $features ) || count( $features ) > count( $allowed_features ) ) {
			gdpsy_submission_result( false, 'Проверьте email и ответы опроса.', 400 );
		}
		foreach ( $features as $feature ) {
			if ( ! is_string( $feature ) || ! in_array( wp_unslash( $feature ), $allowed_features, true ) ) {
				gdpsy_submission_result( false, 'Проверьте выбранные возможности.', 400 );
			}
		}
		$rows = array( 'Имя' => gdpsy_post_text( 'name', 100 ), 'Email' => $email, 'Интерес к курсам на своём сайте' => $interests[ $interest ] ?? 'Не отвечено', 'Программа' => $program, 'Нужные функции' => implode( ', ', array_unique( wp_unslash( $features ) ) ), 'Комментарий' => gdpsy_post_text( 'comment', 2000 ), 'Письмо о запуске' => gdpsy_post_text( 'launch', 10 ) === 'yes' ? 'Да' : 'Нет', 'Скидка на модуль курсов, если он будет запущен' => '20%' );
		$reply_email = $email;
	}
	$hash = hash_hmac( 'sha256', $kind . wp_json_encode( $rows ) . $document['revision'], wp_salt( 'nonce' ) );
	$duplicate = 'gdpsy_sent_' . $hash;
	if ( get_transient( $duplicate ) ) {
		gdpsy_submission_result( true, 'Спасибо! Обращение уже сохранено.' );
	}
	$remote = is_string( $_SERVER['REMOTE_ADDR'] ?? null ) ? $_SERVER['REMOTE_ADDR'] : '';
	$rate = 'gdpsy_rate_' . hash_hmac( 'sha256', $remote, wp_salt( 'nonce' ) );
	$attempts = (int) get_transient( $rate );
	if ( $attempts >= 8 ) {
		gdpsy_submission_result( false, 'Слишком много отправок. Попробуйте через несколько минут.', 429 );
	}
	$lock = 'gdpsy_lock_' . $hash;
	if ( ! add_option( $lock, time(), '', false ) ) {
		$started = (int) get_option( $lock );
		if ( $started > time() - 60 ) {
			gdpsy_submission_result( false, 'Отправка уже обрабатывается. Подождите немного.', 409 );
		}
		delete_option( $lock );
		if ( ! add_option( $lock, time(), '', false ) ) {
			gdpsy_submission_result( false, 'Попробуйте отправить чуть позже.', 409 );
		}
	}
	$rows['Согласие на обработку данных'] = 'Да';
	$rows['Дата согласия (UTC)'] = current_time( 'mysql', true );
	$rows['Документ согласия'] = $document['url'];
	$rows['Редакция согласия (SHA-256)'] = $document['revision'];
	$rows['Текст согласия'] = $document['text'];
	$rows['Политика конфиденциальности'] = gdpsy_privacy_url();
	$purposes = $kind === 'contact' ? array( 'contact_request' ) : array( 'survey_research' );
	$rows['Цели обработки по согласию'] = $kind === 'contact' ? 'Ответ на обращение и обсуждение разработки сайта' : 'Изучение спроса, рассмотрение предложений и учёт скидки по опросу';
	if ( $launch ) {
		$purposes[] = 'module_launch_email';
		$rows['Цели обработки по согласию'] .= '; подготовка и отправка одного письма о запуске выбранного модуля';
		$rows['Обработка email для письма по условию основного согласия'] = 'Выбрана';
		$rows['Согласие на одно рекламное письмо о запуске'] = 'Да';
		$rows['Формулировка выбора рекламного письма'] = gdpsy_launch_label();
		$rows['Дата согласия на рекламное письмо (UTC)'] = $rows['Дата согласия (UTC)'];
		$rows['Модуль для письма'] = $kind === 'cabinet_survey' ? 'Кабинет специалиста' : 'Курсы';
	}
	$title = $kind === 'cabinet_survey' ? 'Опрос кабинета специалиста' : ( $kind === 'survey' ? 'Опрос курсов' : 'Обращение о сайте' );
	$meta = array( '_gdpsy_kind' => $kind, '_gdpsy_answers' => wp_slash( $rows ), '_gdpsy_purposes' => $purposes, '_gdpsy_mail' => 'failed' );
	if ( $kind === 'cabinet_survey' ) {
		$meta['_gdpsy_state'] = 'complete';
	}
	$entry = array( 'post_type' => 'gdpsy_submission', 'post_status' => 'private', 'post_title' => $title . ' — ' . current_time( 'd.m.Y H:i' ), 'meta_input' => $meta );
	$id = wp_insert_post( $entry, true );
	if ( is_wp_error( $id ) || ! $id ) {
		delete_option( $lock );
		gdpsy_submission_result( false, 'Не удалось сохранить обращение. Попробуйте позже.', 500 );
	}
	set_transient( $duplicate, $id, 10 * MINUTE_IN_SECONDS );
	set_transient( $rate, $attempts + 1, 10 * MINUTE_IN_SECONDS );
	$lines = array();
	foreach ( $rows as $label => $value ) {
		$lines[] = $label . ': ' . $value;
	}
	$lines[] = 'В админке: ' . admin_url( 'post.php?post=' . $id . '&action=edit' );
	$headers = array( 'Content-Type: text/plain; charset=UTF-8' );
	if ( $reply_email !== '' ) {
		$headers[] = 'Reply-To: ' . sanitize_email( $reply_email );
	}
	$recipient = gdpsy_email();
	$sent = $recipient !== '' && wp_mail( $recipient, $title, implode( "\n\n", $lines ), $headers );
	update_post_meta( $id, '_gdpsy_mail', $sent ? 'accepted' : 'failed' );
	delete_option( $lock );
	gdpsy_submission_result( true, $kind === 'cabinet_survey' ? 'Спасибо! Опрос пройден. Ответы сохранены. Скидка 20% на модуль кабинета специалиста после запуска закреплена за вашим email.' : ( $kind === 'survey' ? 'Спасибо! Ответы сохранены. Скидка 20% закреплена за вашим email. При запуске модуля она будет действовать на его подключение.' : 'Спасибо! Обращение сохранено. Отвечу в течение рабочего дня.' ) );
}

function gdpsy_fresh_nonce() {
	if ( ( $_SERVER['REQUEST_METHOD'] ?? '' ) !== 'POST' ) {
		wp_send_json_error( null, 405 );
	}
	nocache_headers();
	wp_send_json_success( array( 'nonce' => wp_create_nonce( 'gdpsy_submit' ) ) );
}
add_action( 'wp_ajax_gdpsy_nonce', 'gdpsy_fresh_nonce' );
add_action( 'wp_ajax_nopriv_gdpsy_nonce', 'gdpsy_fresh_nonce' );

add_action( 'wp_ajax_gdpsy_submit', 'gdpsy_submit' );
add_action( 'wp_ajax_nopriv_gdpsy_submit', 'gdpsy_submit' );
add_action( 'admin_post_gdpsy_submit', 'gdpsy_submit' );
add_action( 'admin_post_nopriv_gdpsy_submit', 'gdpsy_submit' );


