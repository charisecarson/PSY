import hashlib
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / 'img' / 'movement-charge'
OUT.mkdir(parents=True, exist_ok=True)
index = json.loads((HERE / 'ASSETS.json').read_text())
approved = {f['name']: f for f in index['files']}
regions = json.loads((HERE / 'CROPS.json').read_text())
manifest = []

for character, phases in regions.items():
    for phase, poses in phases.items():
        cutouts = []
        for filename, *rect in poses:
            source = ROOT / approved[filename]['path']
            assert hashlib.sha256(source.read_bytes()).hexdigest() == approved[filename]['sha256']
            image = Image.open(source).convert('RGB')
            w, h = image.size
            box = tuple(round(v * (w if i % 2 == 0 else h)) for i, v in enumerate(rect))
            rgb = np.array(image).astype(np.int16)
            red, green, blue = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
            background = (red > 214) & (green > 211) & (blue > 194) & (red - blue > 5) & (red - green < 15)
            seed = ~background
            labels, count = ndimage.label(ndimage.binary_dilation(seed, iterations=3))
            objects = ndimage.find_objects(labels)
            candidates = []
            for label, area in enumerate(objects, 1):
                if area is None:
                    continue
                yy, xx = area
                cx, cy = (xx.start + xx.stop) / 2, (yy.start + yy.stop) / 2
                if box[0] <= cx < box[2] and box[1] <= cy < box[3]:
                    candidates.append((np.count_nonzero(labels[area] == label), label))
            assert candidates, (filename, box)
            selected = max(candidates)[1]
            silhouette = labels == selected
            if character == 'cat' and phase == '14':
                silhouette[:384] = False
            blue_arrows = (blue > red + 25) & (blue > green + 12)
            arrow_labels, _ = ndimage.label(ndimage.binary_dilation(blue_arrows, iterations=2))
            arrows = np.zeros_like(silhouette)
            for label, area in enumerate(ndimage.find_objects(arrow_labels), 1):
                if area is None:
                    continue
                yy, xx = area
                cx, cy = (xx.start + xx.stop) / 2, (yy.start + yy.stop) / 2
                if box[0] <= cx < box[2] and box[1] <= cy < box[3]:
                    arrows |= arrow_labels == label
            selection = silhouette | arrows
            clean = ndimage.binary_opening(seed, iterations=1) | blue_arrows
            mask = clean & selection
            alpha = (ndimage.gaussian_filter(mask.astype(float), .55) * mask * 255).astype(np.uint8)
            rgba = np.dstack((rgb.astype(np.uint8), alpha))
            cut = Image.fromarray(rgba)
            bounds = cut.getbbox()
            assert bounds, (filename, box)
            cut = cut.crop(bounds)
            body = Image.fromarray(silhouette.astype(np.uint8) * 255).getbbox()
            cutouts.append((cut, body[3] - body[1]))
        for n, (cut, body_height) in enumerate(cutouts):
            target = 510 if character == 'girl' and phase == '14' and n == 1 else 440 if character == 'girl' and phase == '10' and n == 1 else 600
            scale = min(target / body_height, 660 / cut.height, 680 / cut.width)
            cut = cut.resize((round(cut.width * scale), round(cut.height * scale)), Image.Resampling.LANCZOS)
            canvas = Image.new('RGBA', (720, 720))
            canvas.alpha_composite(cut, ((720 - cut.width) // 2, 680 - cut.height))
            if character == 'cat':
                size = 512 if phase in ['finish', 'base'] else 256
                canvas = canvas.resize((size, size), Image.Resampling.LANCZOS)
            name = f'{character}-{phase}-{n}.png'
            buffer = io.BytesIO()
            canvas.save(buffer, format='PNG', optimize=True)
            (OUT / name).write_bytes(buffer.getvalue())
            manifest.append({'asset': name, 'source': poses[n][0], 'rectangle': poses[n][1:]})

(HERE / 'CROPPED.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
print(f'{len(manifest)} transparent crops prepared from verified approved sources')
