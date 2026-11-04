from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
import numpy as np

OUT = Path(__file__).resolve().parent
source = Image.open(OUT / 'cat-source.png').convert('RGBA')
font = ImageFont.truetype('DejaVuSans.ttf', 18)
timer = ImageFont.truetype('DejaVuSans.ttf', 30)
poses = []
for i in range(8):
    crop = ((i % 4) * 384, (i // 4) * 512, (i % 4 + 1) * 384, (i // 4 + 1) * 512)
    image = source.crop(crop)
    pixels = np.asarray(image)
    ys, xs = np.where(pixels[:, :, 3] >= 32)
    bounds = [int(xs.min()), int(ys.min()), int(xs.max() + 1), int(ys.max() + 1)]
    white = (pixels[:, :, :3] >= 220).all(axis=2) & (pixels[:, :, 3] >= 128)
    axes = []
    for y in range(340, 366):
        row = np.where(white[y, 130:230])[0] + 130
        if len(row):
            axes.append((int(row.min()) + int(row.max())) / 2)
    poses.append({'image': image, 'crop': list(crop), 'bounds': bounds, 'anchor': [float(np.median(axes)), bounds[3]]})
scale = 561 / max(p['bounds'][3] - p['bounds'][1] for p in poses)
frames = []
metadata = []
for p in poses:
    canvas = Image.new('RGBA', (390, 430), '#f8f6f1')
    d = ImageDraw.Draw(canvas)
    d.text((195, 22), 'Круги плечами', font=font, anchor='mm', fill='#202020')
    stage = Image.new('RGBA', (330, 300), '#f8f6f1')
    pose = p['image'].resize((round(384 * scale * .5), round(512 * scale * .5)), Image.Resampling.LANCZOS)
    x = round((450 - p['anchor'][0] * scale - 120) * .5)
    y = round((610 - p['anchor'][1] * scale - 30) * .5)
    stage.alpha_composite(pose, (x, y))
    canvas.alpha_composite(stage, (30, 52))
    d.text((195, 377), '0:10', font=timer, anchor='mm', fill='#202020')
    frames.append(canvas.convert('RGB'))
    metadata.append({**{k: v for k, v in p.items() if k != 'image'}, 'scale': scale})

palette_source = Image.new('RGB', (390 * 8, 430), '#f8f6f1')
sheet = Image.new('RGB', (780, 430), '#f8f6f1')
for i, frame in enumerate(frames):
    palette_source.paste(frame, (390 * i, 0))
    sheet.paste(frame.resize((195, 215), Image.Resampling.LANCZOS), ((i % 4) * 195, (i // 4) * 215))
palette_source = palette_source.quantize(colors=240)
indexed = [f.quantize(palette=palette_source, dither=Image.Dither.NONE) for f in frames]
indexed[0].save(OUT / 'shoulders-cat-front-v1.gif', save_all=True, append_images=indexed[1:], duration=240, loop=0, optimize=True, disposal=2)
frames[0].save(OUT / 'cat-poster.png')
sheet.save(OUT / 'cat-phases.png')
registration = {'cat': {'source': 'cat-source.png', 'frameSeconds': .24, 'exerciseSeconds': 10, 'directionSeconds': 5, 'height': 561, 'axis': 'median white torso centre at source y340..365, x130..229; tail excluded', 'scene': [120, 30, 660, 600], 'ground': 610, 'frames': metadata}}
(OUT / 'registration.json').write_text(json.dumps(registration, ensure_ascii=False, indent=2) + '\n')
