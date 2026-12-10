<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function gdpsy_field( $name, $post_id = false ) {
	return function_exists( 'get_field' ) ? get_field( $name, $post_id ) : null;
}

function gdpsy_option( $name ) {
	return gdpsy_field( $name, 'option' );
}

function gdpsy_option_text( $name ) {
	$value = gdpsy_option( $name );
	return is_scalar( $value ) ? trim( (string) $value ) : '';
}

function gdpsy_price( $id ) {
	$keys = array(
		'autopost' => 'auto-publishing',
		'mail'     => 'newsletter',
		'toolkit'  => 'knowledgebase_block',
		'annual'   => 'annual',
		'mini'     => 'price_mini',
		'medium'   => 'price_medium',
		'pro'      => 'price_pro',
		'page_simple'  => 'price_page_simple',
		'page_complex' => 'price_page_complex',
		'sketch'   => 'price_sketch',
	);
	$prices = gdpsy_option( 'price' );
	$value = isset( $keys[ $id ] ) && is_array( $prices ) ? ( $prices[ $keys[ $id ] ] ?? '' ) : '';
	if ( ! is_scalar( $value ) || preg_match( '/[-−]/u', (string) $value ) ) {
		return 0;
	}
	return (int) preg_replace( '/\D/u', '', (string) $value );
}

function gdpsy_money( $id ) {
	$amount = gdpsy_price( $id );
	return $amount > 0 ? number_format( $amount, 0, '', "\u{00A0}" ) . "\u{00A0}₽" : '';
}

function gdpsy_offer_icon( $name ) {
	$paths = array(
		'link'    => 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
		'layout'  => 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM4 10h16M10 10v10',
		'tag'     => 'M3 12V4h8l10 10-8 8L3 12zM7.5 8.5h.01',
		'chat'    => 'M4 5h16v11H9l-5 4V5z',
		'chart'   => 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
		'pen'     => 'M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3',
		'life'    => 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM6.3 6.3l3.2 3.2M14.5 14.5l3.2 3.2M17.7 6.3l-3.2 3.2M9.5 14.5l-3.2 3.2',
		'pages'   => 'M5 3h11v15H5zM8 21h11V7',
		'article' => 'M5 4h14v16H5zM8.5 9h7M8.5 12.5h7M8.5 16h4',
		'search'  => 'M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM16 16l4 4',
		'cal'     => 'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8 3v4M16 3v4',
		'spark'   => 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
		'sliders' => 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
		'layers'  => 'M12 4l9 5-9 5-9-5 9-5zM3 14l9 5 9-5',
		'check'   => 'M5 12.5l4.5 4.5L19 7',
		'arrow'   => 'M5 12h14M13 6l6 6-6 6',
		'up'      => 'M4 8h13l-3-3M20 16H7l3 3',
		'globe'   => 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
		'ext'     => 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5',
		'pie'     => 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 4v8h8',
		'palette' => 'M12 3.5c-4.7 0-8.5 3.5-8.5 8 0 4.4 3.6 8 8 8 1.3 0 2-.8 2-1.7 0-1.3-1-1.6-1-2.8 0-1 .8-1.7 1.8-1.7H17c2.2 0 3.5-1.4 3.5-3.3 0-3.5-3.6-6.5-8.5-6.5zM7.6 11.2h.01M10 7.4h.01M14.4 7.4h.01',
	);
	return isset( $paths[ $name ] ) ? '<svg class="gz-offer-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' . esc_attr( $paths[ $name ] ) . '"/></svg>' : '';
}

function gdpsy_tariffs() {
	return array(
		array(
			'key'    => 'mini',
			'badge'  => 'Mini',
			'level'  => 1,
			'title'      => 'Онлайн-визитка',
			'lead'       => 'Самое главное в одном месте',
			'price'      => gdpsy_money( 'mini' ),
			'price_note' => 'Фиксированная цена за главную страницу (без доп. страниц, блога и интерактивов)',
			'open'   => false,
			'cta'    => 'Обсудить Mini',
			'preset' => 'Здравствуйте, Анастасия! Хочу обсудить тариф Mini «Онлайн-визитка».',
			'items'  => array(
				array( 'icon' => 'link', 'text' => 'Страница-визитка', 'note' => 'Одну ссылку удобно давать в профилях и каналах.' ),
				array( 'icon' => 'layout', 'text' => 'С чем помогаете, подход, о вас, формат и стоимость', 'note' => 'Можно добавить отзывы, образование и супервизии.' ),
				array( 'icon' => 'tag', 'text' => 'Карточка прозрачных цен' ),
				array( 'icon' => 'chat', 'text' => 'Кнопки мессенджеров' ),
				array( 'icon' => 'chart', 'text' => 'Яндекс Метрика и Вебмастер', 'why' => 'Показывает, сколько людей заходило на сайт, откуда они пришли, что читали, сколько дошли до заявки.' ),
				array( 'icon' => 'pen', 'text' => 'Доступ в админку: при желании сами правите тексты и фото' ),
				array( 'icon' => 'life', 'text' => 'Месяц поддержки' ),
			),
		),
		array(
			'key'    => 'medium',
			'badge'  => 'Medium',
			'level'  => 2,
			'title'  => 'Сайт психолога',
			'lead'   => 'Чтобы вас находили, узнавали и записывались',
			'price'  => gdpsy_money( 'medium' ),
			'open'   => true,
			'cta'    => 'Обсудить Medium',
			'preset' => 'Здравствуйте, Анастасия! Хочу обсудить тариф Medium «Сайт психолога».',
			'items'  => array(
				array( 'icon' => 'check', 'text' => 'Всё из Mini' ),
				array( 'icon' => 'pages', 'text' => 'До 2 дополнительных страниц небольшого объёма' ),
				array( 'icon' => 'article', 'text' => 'Блог с пятью стартовыми статьями' ),
				array( 'icon' => 'search', 'text' => 'Основы SEO и GEO', 'why' => 'SEO: настройки, благодаря которым сайт могут находить в Google и Яндекс. GEO: когда нейросеть, отвечая человеку, может назвать ваш сайт среди источников.' ),
				array( 'icon' => 'cal', 'text' => 'По желанию: форма заявки на почту и/или виджет записи стороннего сервиса' ),
				array( 'icon' => 'spark', 'text' => 'По желанию: 1–3 интерактива из каталога' ),
			),
		),
		array(
			'key'    => 'pro',
			'badge'  => 'Pro',
			'level'  => 3,
			'title'  => 'Проект под ваши задачи',
			'lead'   => 'Когда нужно что-то особенное',
			'price'  => gdpsy_price_label( 'pro', "от\u{00A0}" ),
			'open'   => false,
			'cta'    => 'Обсудить Pro',
			'preset' => 'Здравствуйте, Анастасия! Хочу обсудить тариф Pro «Проект под ваши задачи».',
			'items'  => array(
				array( 'icon' => 'check', 'text' => 'Всё из Medium' ),
				array( 'icon' => 'sliders', 'text' => 'Индивидуальный состав по запросу' ),
				array( 'icon' => 'spark', 'text' => 'Интерактивы под запрос, в том числе новые' ),
				array( 'icon' => 'layers', 'text' => 'Страницы и разделы любого объёма' ),
			),
		),
	);
}

function gdpsy_quiz_config() {
	$tariffs = array();
	$included = array();
	foreach ( gdpsy_tariffs() as $tariff ) {
		foreach ( $tariff['items'] as $item ) {
			if ( ! str_starts_with( $item['text'], 'Всё из ' ) ) {
				$included[] = $item['text'];
			}
		}
		$tariffs[ $tariff['key'] ] = array(
			'badge'  => $tariff['badge'],
			'title'  => $tariff['title'],
			'price'  => $tariff['price'],
			'lead'   => $tariff['lead'],
			'preset' => $tariff['preset'],
			'items'  => $included,
		);
	}
	$from = "от\u{00A0}";
	return array(
		'priceUrl' => gdpsy_page_url( 'price' ),
		'tariffs'  => $tariffs,
		'adds'     => array(
			'autopost' => array( 'label' => 'Автопубликация', 'price' => gdpsy_price_label( 'autopost' ) ),
			'toolkit'  => array( 'label' => 'Дополнительные интерактивы', 'price' => gdpsy_price_label( 'toolkit', $from ) ),
			'page'     => array( 'label' => 'Страница курса', 'price' => gdpsy_price_label( 'page_complex', $from ) ),
		),
		'annual'   => gdpsy_money( 'annual' ),
	);
}

function gdpsy_contact_month() {
	$today = current_datetime();
	if ( (int) $today->format( 't' ) - (int) $today->format( 'j' ) < 10 ) {
		$today = $today->modify( 'first day of next month' );
	}
	$months = array( 'январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь' );
	return $months[ (int) $today->format( 'n' ) - 1 ];
}

function gdpsy_phone() {
	return gdpsy_option_text( 'phone' );
}

function gdpsy_tel_href() {
	$phone = gdpsy_phone();
	$digits = preg_replace( '/\D/u', '', $phone );
	return $digits !== '' ? 'tel:' . ( str_starts_with( $phone, '+' ) ? '+' : '' ) . $digits : '';
}

function gdpsy_email() {
	return sanitize_email( gdpsy_option_text( 'email' ) );
}

function gdpsy_messenger_url( $name ) {
	$bases = array( 'telegram' => 'https://t.me/', 'max' => 'https://max.ru/' );
	$value = gdpsy_option_text( $name );
	if ( ! isset( $bases[ $name ] ) || $value === '' ) {
		return '';
	}
	if ( preg_match( '#^https?://#i', $value ) ) {
		return esc_url_raw( $value, array( 'http', 'https' ) );
	}
	if ( ! preg_match( '/^@?[a-z0-9_.+-]+$/i', $value ) ) {
		return '';
	}
	return $bases[ $name ] . rawurlencode( ltrim( $value, '@' ) );
}

function gdpsy_contact_channels() {
	$rows = gdpsy_option( 'contact_channels' );
	$channels = array();
	foreach ( is_array( $rows ) ? $rows : array() as $row ) {
		if ( ! is_array( $row ) ) {
			continue;
		}
		$label = isset( $row['label'] ) && is_scalar( $row['label'] ) ? sanitize_text_field( (string) $row['label'] ) : '';
		$url = isset( $row['url'] ) && is_string( $row['url'] ) ? esc_url_raw( $row['url'], array( 'http', 'https' ) ) : '';
		if ( ! preg_match( '#^https?://#i', $url ) || ! wp_parse_url( $url, PHP_URL_HOST ) ) {
			continue;
		}
		if ( $label !== '' && $url !== '' ) {
			$channels[] = array(
				'label' => $label,
				'url'   => $url,
				'icon'  => in_array( $row['icon'] ?? '', array( 'tg', 'max', 'vk', 'pinterest', 'behance', 'dribbble', 'dzen', 'ext' ), true ) ? $row['icon'] : 'ext',
			);
		}
	}
	return $channels;
}


function gdpsy_demo_file( $directory, $slug ) {
	if ( ! preg_match( '/^[\p{L}\p{N}_-]+$/u', $slug ) ) {
		return '';
	}
	$root = realpath( WP_CONTENT_DIR . '/' . $directory );
	$file = $root ? realpath( $root . '/' . $slug . '/index.html' ) : false;
	return $file && dirname( $file, 2 ) === $root && is_file( $file ) && is_readable( $file ) && filesize( $file ) > 0 ? $file : '';
}

function gdpsy_demo_url( $url, $base ) {
	$url = trim( $url );
	if ( $url === '' || $url[0] === '#' || $url[0] === '/' || preg_match( '/^[a-z][a-z0-9+.-]*:/i', $url ) ) {
		return $url;
	}
	return $base . $url;
}

function gdpsy_demo_html( $file, $directory ) {
	$html = file_get_contents( $file );
	if ( ! is_string( $html ) ) {
		return '';
	}
	$base = content_url( $directory . '/' . rawurlencode( basename( dirname( $file ) ) ) . '/' );
	$tags = '/<(?:link|script|img|source|video|audio|track|iframe|embed|object|image|use|input)\b[^>]*>/i';
	$attributes = '/(\s)((?:xlink:)?(?:src|href|poster|data|srcset|imagesrcset|data-src|data-srcset))(\s*=\s*)(?:"([^"]*)"|\'([^\']*)\')/i';
	$html = preg_replace_callback( $tags, function ( $tag ) use ( $attributes, $base ) {
		return preg_replace_callback( $attributes, function ( $match ) use ( $base ) {
			$quote = isset( $match[5] ) ? "'" : '"';
			$value = isset( $match[5] ) ? $match[5] : $match[4];
			if ( stripos( $match[2], 'srcset' ) !== false ) {
				if ( stripos( $value, 'data:' ) === false ) {
					$value = preg_replace_callback( '/(^|,)(\s*)([^\s,]+)/', function ( $item ) use ( $base ) {
						return $item[1] . $item[2] . gdpsy_demo_url( $item[3], $base );
					}, $value );
				}
			} else {
				$value = gdpsy_demo_url( $value, $base );
			}
			return $match[1] . $match[2] . $match[3] . $quote . $value . $quote;
		}, $tag[0] );
	}, $html );
	if ( ! is_string( $html ) ) {
		return '';
	}
	$parts = preg_split( '#(<script\b[^>]*>.*?</script\s*>)#is', $html, -1, PREG_SPLIT_DELIM_CAPTURE );
	if ( ! is_array( $parts ) ) {
		return '';
	}
	foreach ( $parts as $index => $part ) {
		if ( $index % 2 === 0 ) {
			$parts[ $index ] = preg_replace_callback( '/url\(\s*(["\']?)([^)"\']*)\1\s*\)/i', function ( $match ) use ( $base ) {
				return 'url(' . $match[1] . gdpsy_demo_url( $match[2], $base ) . $match[1] . ')';
			}, $part );
		}
	}
	return implode( '', $parts );
}
