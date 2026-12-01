"""Build one building's GLB for the Walkable City street.

    python prep.py                                   (once, and again if the street's pictures change)
    blender -b -P build.py -- sunrise-bakery         (or any slug below, or "all")

Lot sizes and door positions are read from the running street (see MODELS.md):
    window.__town.sites.map(s => ({ slug: s.slug, style: s.style, w: s.w, h: s.h, doorX: s.door[0], doorWidth: s.doorWidth }))
If projects.js changes (names, order, number of rows), read them again: the lots move.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wcb

SITES = {
    'sunrise-bakery': dict(style='terrace', name='Sunrise Bakery', color='#c9573b', image='bakery', w=7.834, doorX=-2.717, floors=1,
                           display='bread', emblem='sun', board=[('Fresh', .11), ('bread', .11), ('daily', .075)]),
    'field-studio': dict(style='terrace', name='Field Studio', color='#b0457a', image='studio', w=7.915, doorX=-2.757, floors=2,
                         display='camera', emblem='lens', brick='#e6d3cf', tub='cone', board=[('Portraits', .085), ('& prints', .085), ('open', .075)]),
    'paper-lantern-books': dict(style='gable', name='Paper Lantern Books', color='#2f7d6b', image='bookshop', w=7.47, doorX=-.835, variant='books'),
    'oak-and-iron': dict(style='gable', name='Oak and Iron', color='#8a5a3c', image='workshop', w=7.319, doorX=-.759, variant='oak'),
    'north-light-gallery': dict(style='gallery', name='North Light Gallery', color='#4f5fc4', image='gallery', w=9.037, doorX=3.014, doorWidth=2.009),
    'corner-cup': dict(style='marquee', name='Corner Cup', color='#d8a531', image='cafe', w=8.804, doorX=0.0),
}


def build(slug):
    cfg = dict(SITES[slug], slug=slug); wcb.start()
    if cfg['style'] == 'terrace': from terrace import terrace as make
    elif cfg['style'] == 'gable': from gable import gable as make
    elif cfg['style'] == 'gallery': from gallery import gallery as make
    else: from marquee import marquee as make
    make(cfg)


args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
for slug in (list(SITES) if args[:1] == ['all'] else args): build(slug)
