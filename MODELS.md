# Custom Blender buildings

A project row can optionally include `model: 'models/sunrise-bakery.glb'`. The generated exterior is shown first and is replaced asynchronously when the GLB loads. A missing, unreadable or invalid model leaves the generated building in place and produces one warning in the console. Rows without `model` use the generated building normally. The Projects list and plain-link copy ignore this property.

## Coordinate and doorway conventions

- Use metres, with the **origin at ground level in the centre of the doorway**. The model is placed at its authored size: it is not rescaled.
- In exported glTF/three.js coordinates, **+Y is up, +Z faces the street, and -Z points into the building**. With Blender's glTF **+Y Up** export enabled, model the facade facing **Blender -Y**, with **Blender +Z up** and Blender +X across the facade.
- Put the facade at the doorway origin and keep the building behind it, from glTF Z = 0 to Z = -8 m. The doorway must be an actual clear opening aligned with the origin and wide enough for the lot's existing doorway. Do not fill the generated interior with solid geometry, floors, or walls: the existing one-room interior, its display, collision, door approach and click target remain in place.
- Optionally name the moving door object exactly `Door`. Its object origin must be at the hinge, with vertical rotation around the up axis; the engine swings it into the room. The geometry should extend from the hinge toward the other side of the opening. If `Door` is absent, the existing generated door stays. A helper or placeholder named `Doorway` is hidden; it is not a substitute for cutting the opening in the facade. Use a separate `Door` object rather than merging it with the building.
- Use embedded, uncompressed GLB geometry and textures with glTF PBR materials. Draco, KTX2 and Meshopt decoders are not configured. Imported meshes cast and receive shadows and use the street's environment lighting.

## Lot sizes

The lot is allocated by the generated style, not by the GLB. It is **8 m deep** for every style. Width varies by lot: the nominal width below has a deterministic 0 to less than 0.8 m variation; the layout can add up to 0.9 m more per lot to balance the two sides. The generated doorway is not necessarily in the middle of the lot. Since the GLB origin is at that doorway, the permitted horizontal bounds in three.js coordinates are `-w/2 - doorX` to `w/2 - doorX`, not necessarily `-w/2` to `w/2`. The model must also fit under the lot's height so its full facade is covered by the existing click target.

| Style | Nominal width | Depth | Lot height / click target |
| --- | ---: | ---: | ---: |
| Terrace | 7.5 m + variation | 8 m | 8.0 m or 11.05 m, depending on the generated floors |
| Gable | 7.3 m + variation | 8 m | `7.1 + 0.43 × w` m, where `w` is the actual lot width |
| Gallery | 8.9 m + variation | 8 m | 7.35 m |
| Marquee | 8.5 m + variation | 8 m | 11.6 m |

The terrace and gable doorways are 1.3 m wide; marquee is 2.5 m; the gallery doorway is one generated end bay and varies with the lot width. The exact values for a running street can be inspected in the browser console: `window.__town.sites.map(s => ({ name: s.project.name, style: s.style, width: s.w, depth: s.d, height: s.h, doorX: s.door[0], doorWidth: s.doorWidth }))`. The generated room extends behind the facade; the current collision, including its doorway width and surrounding props, does not adapt to the model.

## Export from Blender

1. Create a collection named `bld_<slug>` (for example `bld_sunrise-bakery`). Place the model and the optional `Door` and `Doorway` objects in it. Position them in the scene so the doorway centre is at the world origin, at ground level. Keep the door pivot at its hinge.
2. Select only that collection's objects. Choose **File → Export → glTF 2.0** and set **Format: glTF Binary (.glb)**, enable **Include → Selected Objects**, **Geometry → Apply Modifiers**, and **Transform → +Y Up**. Do not enable Draco or KTX2 compression. Export embedded textures with the GLB.
3. Save as `models/<slug>.glb`, for example `models/sunrise-bakery.glb`, then add the path to that row in `projects.js`. Run `node tools/sync-list.mjs` and publish the `models/` folder with the rest of the site.

The filename/collection naming is a convention for authors, not automatic discovery: a row needs its own `model` path. When using a different static host, make sure it serves the GLB and any referenced assets with appropriate access permissions. If porting the engine into a framework, keep `vendor/loaders/` and `vendor/utils/` as a sibling of `js/` so the loader's relative imports continue to resolve, and publish `models/` with the other static assets.
