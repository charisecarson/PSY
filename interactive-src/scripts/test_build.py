import tempfile
import unittest
from pathlib import Path

from build import BuildError, build


class BuildTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for folder in ('src', 'ui', 'out'):
            (self.root / folder).mkdir()
        (self.root / 'ui' / 'fonts.css').write_text("@font-face { font-family: 'Lora'; }\n")
        self.css = self.root / 'ui' / 'interactive.css'
        self.css.write_text("body { color: #151916; font-family: 'Lora', serif; }\n")
        self.source = self.root / 'src' / 'example.html'
        self.source.write_text('<!doctype html>\n<style>\n/* @include ../ui/fonts.css */\n/* @include ../ui/interactive.css */\n</style>\n<p>Пример</p>\n')
        self.out = self.root / 'out'
        self.target = self.out / 'example' / 'index.html'

    def run_build(self, slugs=(), **options):
        return build(self.root, slugs, out=self.out, **options)

    def test_inline_and_repeatable_build(self):
        self.assertEqual(self.run_build(), [self.target])
        result = self.target.read_text()
        self.assertIn('color: #151916', result)
        self.assertNotIn('@include', result)
        self.assertEqual(self.run_build(), [])
        self.assertEqual(self.run_build(check=True), [])
        self.assertEqual(self.target.read_text(), result)

    def test_site_target_uses_theme_fonts(self):
        self.run_build()
        result = self.target.read_text()
        self.assertNotIn('@font-face', result)
        self.assertIn("'GDPSY Lora'", result)
        self.assertNotIn("'Lora'", result)

    def test_client_target_embeds_fonts(self):
        self.run_build(target='client')
        result = (self.out / 'example.html').read_text()
        self.assertIn("@font-face { font-family: 'Lora'; }", result)
        self.assertNotIn('GDPSY', result)

    def test_shared_change_and_read_only_check(self):
        self.run_build()
        before = self.target.read_bytes()
        self.css.write_text('body { color: blue; }\n')
        self.assertEqual(self.run_build(check=True), [self.target])
        self.assertEqual(self.target.read_bytes(), before)
        self.run_build()
        self.assertIn('color: blue', self.target.read_text())

    def test_shared_ui_updates_multiple_widgets(self):
        other = self.root / 'src' / 'another.html'
        other.write_text(self.source.read_text().replace('Пример', 'Другая механика'))
        self.run_build()
        self.css.write_text('body { color: blue; }\n')
        self.assertEqual(self.run_build(), [self.out / 'another' / 'index.html', self.target])
        for name in ('another', 'example'):
            self.assertIn('color: blue', (self.out / name / 'index.html').read_text())

    def test_shared_ui_is_required(self):
        self.source.write_text('<!doctype html>\n<style>body { color: red; }</style>\n')
        with self.assertRaisesRegex(BuildError, 'В начале стилей'):
            self.run_build()
        self.assertFalse(self.target.exists())

    def test_manual_changes_are_preserved(self):
        self.run_build()
        edited = self.target.read_text().replace('Пример', 'Ручная правка')
        self.target.write_text(edited)
        self.css.write_text('body { color: blue; }\n')
        with self.assertRaisesRegex(BuildError, 'изменён вручную'):
            self.run_build()
        self.assertEqual(self.target.read_text(), edited)

    def test_unmarked_existing_html_is_preserved(self):
        self.target.parent.mkdir()
        self.target.write_text('Ручной HTML')
        with self.assertRaisesRegex(BuildError, 'не перезаписан'):
            self.run_build()
        self.assertEqual(self.target.read_text(), 'Ручной HTML')

    def test_invalid_includes_do_not_write(self):
        cases = ('../missing.css', '../../outside.css', '../ui/file.js', 'https://example.test/style.css')
        for include in cases:
            with self.subTest(include=include):
                self.source.write_text(f'<!doctype html>\n/* @include {include} */\n')
                with self.assertRaises(BuildError):
                    self.run_build()
                self.assertFalse(self.target.exists())

    def test_css_cycle_is_rejected(self):
        self.css.write_text('/* @include interactive.css */\n')
        with self.assertRaisesRegex(BuildError, 'Циклическое'):
            self.run_build()
        self.assertFalse(self.target.exists())

    def test_invalid_slug_is_rejected(self):
        with self.assertRaises(BuildError):
            self.run_build(['../outside'])


if __name__ == '__main__':
    unittest.main()
