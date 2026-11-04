#!/usr/bin/env python3
import base64
import pathlib

root = pathlib.Path(__file__).resolve().parent
out = root / 'out'
out.mkdir(exist_ok=True)

def cover(name):
    data = (root / 'covers' / f'{name}.webp').read_bytes()
    return 'data:image/webp;base64,' + base64.b64encode(data).decode()

html = (root / 'chrome.html').read_text(encoding='utf8')
html += (root / 'mockups.css').read_text(encoding='utf8')
html += (root / 'practice-figures.css').read_text(encoding='utf8')
html += '</style>\n\n' + (root / 'board.js.html').read_text(encoding='utf8')
html = html.replace('/*__PRACTICE_VIEWS__*/', (root / 'practice-views.js').read_text(encoding='utf8'))
html = html.replace('__IMG_QUIZ__', cover('quiz')).replace('__IMG_CANVAS__', cover('canvas'))
(out / 'board.html').write_text(html, encoding='utf8')
print(out / 'board.html', len(html))
