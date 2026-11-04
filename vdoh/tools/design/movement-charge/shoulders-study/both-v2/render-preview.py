from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import hashlib
import json
import numpy as np

OUT = Path(__file__).resolve().parent
STUDY = OUT.parent
SCENE = [120, 30, 660, 600]
GROUND = 610
SUBJECTS = {
    'girl': {'folder': 'v4', 'height': 565, 'x': 350},
    'cat': {'folder': 'cat-front-v1', 'height': 190, 'x': 511},
}
font = ImageFont.truetype('DejaVuSans.ttf', 18)
timer = ImageFont.truetype('DejaVuSans.ttf', 30)
subjects = {}
centering_bounds = []
for who, settings in SUBJECTS.items():
    folder = STUDY / settings['folder']
    registration = json.loads((folder / 'registration.json').read_text())[who]
    path = folder / registration['source']
    source = Image.open(path).convert('RGBA')
    poses = []
    scale = registration['frames'][0]['scale'] * settings['height'] / registration['height']
    for i, frame in enumerate(registration['frames']):
        pose = source.crop(frame['crop'])
        mask = np.asarray(pose)[:, :, 3] >= 32
        if who == 'cat':
            mask[:, 280:] = False
        ys, xs = np.where(mask)
        left = settings['x'] + (int(xs.min()) - frame['anchor'][0]) * scale
        right = settings['x'] + (int(xs.max()) + 1 - frame['anchor'][0]) * scale
        centering_bounds.append([left, right])
        poses.append({'image': pose, **frame, 'scale': scale, 'sourceIndex': i})
    subjects[who] = {'poses': poses, 'height': settings['height'], 'source': str(path.relative_to(STUDY)), 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
left = min(b[0] for b in centering_bounds)
right = max(b[1] for b in centering_bounds)
shift = 450 - (left + right) / 2
frames = []
metadata = []
for i in range(8):
    canvas = Image.new('RGBA', (390, 430), '#f8f6f1')
    draw = ImageDraw.Draw(canvas)
    draw.text((195, 22), 'Круги плечами', font=font, anchor='mm', fill='#202020')
    stage = Image.new('RGBA', (330, 300), '#f8f6f1')
    frame_metadata = {}
    for who, subject in subjects.items():
        pose = subject['poses'][i]
        image = pose['image']
        scale = pose['scale']
        axis = SUBJECTS[who]['x'] + shift
        x = round((axis - pose['anchor'][0] * scale - SCENE[0]) * .5)
        y = round((GROUND - pose['anchor'][1] * scale - SCENE[1]) * .5)
        resized = image.resize((round(image.width * scale * .5), round(image.height * scale * .5)), Image.Resampling.LANCZOS)
        stage.alpha_composite(resized, (x, y))
        a, b, c, d = pose['bounds']
        bounds = [axis + (a - pose['anchor'][0]) * scale, GROUND + (b - pose['anchor'][1]) * scale, axis + (c - pose['anchor'][0]) * scale, GROUND + (d - pose['anchor'][1]) * scale]
        assert bounds[0] >= 120 and bounds[1] >= 30 and bounds[2] <= 780 and bounds[3] <= 630
        frame_metadata[who] = {k: v for k, v in pose.items() if k != 'image'}
        frame_metadata[who].update({'x': axis, 'ground': GROUND, 'sceneBounds': bounds})
    canvas.alpha_composite(stage, (30, 52))
    draw.text((195, 377), '0:10', font=timer, anchor='mm', fill='#202020')
    frames.append(canvas.convert('RGB'))
    metadata.append(frame_metadata)
palette_source = Image.new('RGB', (390 * 8, 430), '#f8f6f1')
sheet = Image.new('RGB', (780, 430), '#f8f6f1')
for i, frame in enumerate(frames):
    palette_source.paste(frame, (390 * i, 0))
    sheet.paste(frame.resize((195, 215), Image.Resampling.LANCZOS), ((i % 4) * 195, (i // 4) * 215))
palette_source = palette_source.quantize(colors=240)
indexed = [f.quantize(palette=palette_source, dither=Image.Dither.NONE) for f in frames]
indexed[0].save(OUT / 'shoulders-both-v2.gif', save_all=True, append_images=indexed[1:], duration=240, loop=0, optimize=True, disposal=2)
frames[0].save(OUT / 'both-poster.png')
sheet.save(OUT / 'both-phases.png')
result = {'scene': SCENE, 'ground': GROUND, 'frameSeconds': .24, 'exerciseSeconds': 10, 'directionSeconds': 5, 'centering': {'axis': 450, 'shift': shift, 'bounds': [left + shift, right + shift], 'method': 'fixed union of both body extents over eight phases; cat tail beyond source x280 excluded from centering only'}, 'subjects': {who: {k: v for k, v in subject.items() if k != 'poses'} for who, subject in subjects.items()}, 'frames': metadata}
(OUT / 'composition.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
