#!/usr/bin/env python3
import pathlib
import re

root = pathlib.Path(__file__).resolve().parent
src = root.parents[1] / 'src'
html = (src / 'dyhatelnaya-pauza.html').read_text(encoding='utf8')
css = (src / 'dyhatelnaya-pauza.css').read_text(encoding='utf8')


def array(name):
    i = html.index('            const %s = [' % name)
    end = '\n            ];'
    j = html.index(end, i) + len(end)
    return html[i:j]


a = html.index('            const clamp01 =')
b = html.index('            let view = null, viewKind')
js = ('/* Сгенерировано sync_practice.py из src/dyhatelnaya-pauza.html. Не править руками. */\n'
      'const PV = (() => {\n' + array('VISUALS') + '\n' + array('SOUNDS') + '\n' + html[a:b] +
      '\n            return {VIEWS, VISUALS, SOUNDS};\n})();\n')
(root / 'practice-views.js').write_text(js, encoding='utf8')


def blocks(text):
    i, n = 0, len(text)
    while i < n:
        j = text.find('{', i)
        if j < 0:
            break
        depth, k = 1, j + 1
        while depth:
            c = text[k]
            depth += (c == '{') - (c == '}')
            k += 1
        yield text[i:j].strip(), text[j + 1:k - 1]
        i = k


def prefix(sel):
    return ', '.join('.m3 ' + s.strip() for s in sel.split(','))


def convert(text):
    out = []
    for sel, body in blocks(text):
        if sel.startswith('@keyframes'):
            out.append(sel + '{' + body.strip() + '}')
        elif sel.startswith('@media'):
            out.append(sel.replace('@media (max-width: 760px)', '@container (max-width:760px)') + '{\n' + convert(body) + '\n}')
        else:
            out.append(prefix(sel) + '{' + ' '.join(body.split()) + '}')
    return '\n'.join(out)


header = '/* Сгенерировано sync_practice.py из src/dyhatelnaya-pauza.css. Не править руками. */\n'
(root / 'practice-figures.css').write_text(header + convert(css) + '\n', encoding='utf8')
print('ok')
