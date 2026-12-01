"""Run with ordinary Python before Blender: turns the street's WebP pictures into JPEG and its WOFF2 fonts into TTF
in work/, because Blender reads neither.  python prep.py"""
import os, glob
from PIL import Image
from fontTools.ttLib import TTFont

here = os.path.dirname(os.path.abspath(__file__)); repo = os.path.dirname(here); work = os.path.join(here, 'work')
os.makedirs(work, exist_ok=True)
for src in glob.glob(os.path.join(repo, 'tex', '*.webp')) + glob.glob(os.path.join(repo, 'images', '*.webp')):
    name = os.path.splitext(os.path.basename(src))[0]
    Image.open(src).convert('RGB').save(os.path.join(work, name + '.jpg'), quality=92)
for f in ('dmserif', 'bebas', 'pacifico'):
    t = TTFont(os.path.join(repo, 'fonts', f + '.woff2')); t.flavor = None; t.save(os.path.join(work, f + '.ttf'))
print('prep done:', len(os.listdir(work)), 'files in work/')
