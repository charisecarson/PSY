from pathlib import Path
from PIL import Image
import json
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
DESIGN = Path(__file__).resolve().parent
settings = json.loads((DESIGN / 'SHOULDERS.json').read_text())
for who in ['girl', 'cat']:
    source = Image.open(DESIGN / settings['accepted'][who] / f'{who}-source.png').convert('RGBA')
    destination = ROOT / 'img/movement-charge' / settings['animation']['sprites'][who]['file']
    source.save(destination, format='WEBP', lossless=True, method=6)
    actual = np.asarray(Image.open(destination).convert('RGBA'))
    expected = np.asarray(source)
    assert np.array_equal(actual[:, :, 3], expected[:, :, 3])
    visible = expected[:, :, 3] > 0
    assert np.array_equal(actual[visible], expected[visible])
    print(destination.relative_to(ROOT))
