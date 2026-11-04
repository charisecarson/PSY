from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
import numpy as np

OUT = Path(__file__).resolve().parent
font = ImageFont.truetype('DejaVuSans.ttf', 18)
timer = ImageFont.truetype('DejaVuSans.ttf', 30)
registered = {}

for who, target_height in [('girl', 565)]:
    source = Image.open(OUT / f'{who}-source.png').convert('RGBA')
    poses = []
    for i in range(8):
        crop = ((i % 4) * 384, (i // 4) * 512, (i % 4 + 1) * 384, (i // 4 + 1) * 512)
        image = source.crop(crop)
        mask = np.asarray(image)[:, :, 3] >= 32
        ys, xs = np.where(mask)
        bounds = [int(xs.min()), int(ys.min()), int(xs.max() + 1), int(ys.max() + 1)]
        start = bounds[3] - 100 if who == 'cat' else 320
        axes = []
        for y in range(start, start + 30):
            row = np.where(mask[y])[0]
            if len(row):
                axes.append((int(row.min()) + int(row.max())) / 2)
        poses.append({'image': image, 'crop': list(crop), 'bounds': bounds, 'anchor': [float(np.median(axes)), bounds[3]]})
    scale = target_height / max(p['bounds'][3] - p['bounds'][1] for p in poses)
    frames = []
    metadata = []
    for p in poses:
        canvas = Image.new('RGBA', (390, 430), '#f8f6f1')
        d = ImageDraw.Draw(canvas)
        d.text((195, 22), 'Круги плечами', font=font, anchor='mm', fill='#202020')
        stage = Image.new('RGBA', (330, 300), '#f8f6f1')
        image = p['image'].resize((round(384 * scale * .5), round(512 * scale * .5)), Image.Resampling.LANCZOS)
        x = round((450 - p['anchor'][0] * scale - 120) * .5)
        y = round((610 - p['anchor'][1] * scale - 30) * .5)
        stage.alpha_composite(image, (x, y))
        canvas.alpha_composite(stage, (30, 52))
        d.text((195, 377), '0:10', font=timer, anchor='mm', fill='#202020')
        rgb = canvas.convert('RGB')
        frames.append(rgb)
        meta = {k: v for k, v in p.items() if k != 'image'}
        meta['scale'] = scale
        metadata.append(meta)
    palette_source = Image.new('RGB', (390 * 8, 430), '#f8f6f1')
    for i, f in enumerate(frames):
        palette_source.paste(f, (390 * i, 0))
    palette_source = palette_source.quantize(colors=240)
    frames = [f.quantize(palette=palette_source, dither=Image.Dither.NONE) for f in frames]
    frames[0].save(OUT / f'shoulders-{who}-v4.gif', save_all=True, append_images=frames[1:], duration=240, loop=0, optimize=True, disposal=2)
    frames[0].convert('RGB').save(OUT / f'{who}-poster.png')
    registered[who] = {'source': f'{who}-source.png', 'frameSeconds': .24, 'exerciseSeconds': 10, 'directionSeconds': 5, 'height': target_height, 'axis': 'lower torso, tail excluded' if who == 'cat' else 'hips', 'frames': metadata}

(OUT / 'registration.json').write_text(json.dumps(registered, ensure_ascii=False, indent=2) + '\n')
