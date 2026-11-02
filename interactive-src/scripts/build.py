#!/usr/bin/env python3
"""Собирает интерактивы из src/ и ui/ в interactives/<слаг>/index.html."""

import argparse
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parent
SITE_DIR = REPO / 'interactives'
INCLUDE = re.compile(r'^\s*/\* @include ([^\s*]+) \*/[ \t]*$', re.MULTILINE)
STAMP = re.compile(
    r'^<!-- Built from src/([a-z0-9-]+\.html); content-sha256: ([0-9a-f]{64}) -->\n',
    re.MULTILINE,
)
SLUG = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*')


class BuildError(ValueError):
    pass


def digest(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def expand_css(path, root, stack=()):
    path = path.resolve()
    if not any(path.is_relative_to(root / folder) for folder in ('src', 'ui')):
        raise BuildError(f'CSS вне src/ и ui/: {path}')
    if path in stack:
        raise BuildError(f'Циклическое включение CSS: {path.name}')
    try:
        text = path.read_text(encoding='utf-8')
    except OSError as exc:
        raise BuildError(f'Не удалось прочитать {path}: {exc}') from exc

    def include(match):
        asset = (path.parent / match[1]).resolve()
        if asset.suffix != '.css':
            raise BuildError(f'Разрешены только локальные CSS: {match[1]}')
        return expand_css(asset, root, (*stack, path)).rstrip('\n')

    result = INCLUDE.sub(include, text)
    if '@include' in result:
        raise BuildError(f'Неверная директива @include: {path.name}')
    return result


def render(source, root=ROOT):
    root = root.resolve()
    text = expand_css(source, root)
    includes = [(source.parent / m[1]).resolve() for m in INCLUDE.finditer(source.read_text(encoding='utf-8'))]
    required = root / 'ui' / 'interactive.css'
    if not includes or includes[0] != required or includes.count(required) != 1:
        raise BuildError(f'В начале стилей нужен ui/interactive.css один раз: {source.name}')
    if not text.startswith('<!doctype html>\n') or STAMP.search(text):
        raise BuildError(f'Нужен исходный HTML с doctype без метки сборки: {source.name}')
    marker = f'<!-- Built from src/{source.name}; content-sha256: {digest(text)} -->\n'
    return text.replace('\n', '\n' + marker, 1)


def is_generated(text, filename):
    stamps = list(STAMP.finditer(text))
    if len(stamps) != 1 or stamps[0][1] != filename:
        return False
    return digest(STAMP.sub('', text, count=1)) == stamps[0][2]


def build(root=ROOT, slugs=(), check=False, out=None):
    root = root.resolve()
    if any(not SLUG.fullmatch(slug) for slug in slugs):
        raise BuildError('Укажи имя без пути и расширения: kompas-cennostej')
    sources = [root / 'src' / f'{slug}.html' for slug in slugs] if slugs else sorted((root / 'src').glob('*.html'))
    if not sources:
        raise BuildError('Нет исходников src/*.html')
    pending = []
    for source in sources:
        if not SLUG.fullmatch(source.stem):
            raise BuildError(f'Неверное имя исходника: {source.name}')
        destination = Path(out or SITE_DIR) / source.stem / 'index.html'
        expected = render(source, root)
        actual = destination.read_text(encoding='utf-8') if destination.exists() else None
        if actual == expected:
            continue
        if not check and actual is not None and not is_generated(actual, source.name):
            raise BuildError(f'{destination} изменён вручную или собран другим способом. Перенеси правки в src/; файл не перезаписан.')
        pending.append((destination, expected))
    if not check:
        for destination, expected in pending:
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_text(expected, encoding='utf-8')
    return [destination for destination, _ in pending]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('slugs', nargs='*', help='Без пути и расширения; по умолчанию все src/*.html')
    parser.add_argument('--check', action='store_true', help='Проверить актуальность, ничего не записывать')
    parser.add_argument('--out', help='Каталог для проверочной сборки вместо стандартного')
    args = parser.parse_args()
    try:
        changed = build(slugs=args.slugs, check=args.check, out=args.out)
    except (BuildError, OSError) as exc:
        parser.exit(1, f'{exc}\n')
    names = ', '.join(path.relative_to(REPO).as_posix() if path.is_relative_to(REPO) else str(path) for path in changed)
    if args.check and changed:
        parser.exit(1, 'Нужна сборка: ' + names + '\n')
    print(('Обновлены: ' + names) if changed else 'Все выпуски актуальны.')


if __name__ == '__main__':
    main()
