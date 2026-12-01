# The sample buildings, made in Blender

The six `.glb` files in [models/](../models/) are built by these scripts. Nothing here runs on the website: it is the
workshop the models came from, kept so you can change them or make your own. The rules a model has to follow
(size, where the doorway goes, how the door swings) are in [MODELS.md](../MODELS.md).

## Build

You need Blender 4.2 or newer (made with 5.1) and Python 3 with `Pillow`, `fonttools` and `brotli`.

```
python blender/prep.py                              # once: turns the street's WebP pictures and WOFF2 fonts into files Blender can read
blender -b -P blender/build.py -- sunrise-bakery    # one building
blender -b -P blender/build.py -- all               # all six, about a minute each
```

Each run writes `models/<slug>.glb` and keeps the Blender file in `blender/work/`, so you can open it and look.

## What is in a model

| Object | What it is |
| --- | --- |
| `Facade` | Everything with baked shading. All flat colours share one 2048 px atlas picture; brick and stone keep their repeating textures and take the baked shadows on a second set of texture coordinates. |
| `Extras` | Lit window panes, lamps, neon, awning cloth, the project picture. Not baked. |
| `Glass` | See-through panes. |
| `Shell` | The side walls, back wall and roof. |
| `Door` | One leaf with its origin at the hinge. The street swings it. A lot with double doors (the marquee) has no `Door` and keeps the street's own. |

## The files

- `wcb.py`: the kit. Boxes, cylinders, prisms, tubes, raised lettering, windows, lamps, planters, the bake and the export.
- `terrace.py`, `gable.py`, `gallery.py`, `marquee.py`: one recipe per lot style.
- `build.py`: the list of buildings with each lot's width and door position.

## If you change the list

The street lays its lots out from `projects.js`. A lot's width and door position depend on the project's name and
its place in the list, so after you rename, reorder, add or remove rows, read the new numbers from the running
street (the line to paste into the browser console is at the top of `build.py`), put them in `build.py`, and build
again. A model made for one lot will not fit another.

Phones and other light devices do not load the models: they keep the street's generated buildings, which are
quick. Add `?full` to the address to load the models anyway.
