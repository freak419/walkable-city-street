# Walkable City: the small street

![A cobbled street at dusk under a green sign that reads Maker Street, with lit shopfronts and strings of lights](cover.jpg)

A small 3D street you can walk on a phone or a computer. Every building is one project from a list.
Walk up to a door and a card offers to open that project. Change a row in the list and that building changes.

- **It is a static page.** The entry file is `index.html`. There is no build step, no server code and nothing to install. About 1.7 MB in total.
- **To make it yours, edit one file:** `projects.js`. One row is one building: its name, its link, its picture.
- **Before you publish, run `node tools/sync-list.mjs`.** It writes the same rows into `index.html` as plain links, so search engines can read every project.

## Importing it somewhere (Enter, or any host)

The repository runs as it is on anything that serves static files: point the host at the repository root, entry `index.html`.

If the host or editor expects an npm project, `package.json` has the usual commands and needs no packages:

| The host asks for | Use |
|---|---|
| a dev or start command | `npm run dev` (or `npm start`): a small static server from `tools/serve.mjs`, on `PORT` or 5173 |
| a build command | `npm run build`: refreshes the links in `index.html` and copies the static files to `dist/` |
| an output directory | `dist` (after a build) or the repository root (without one) |
| a framework | none: plain HTML and JavaScript modules, three.js from one file in `vendor/` |

To put the street inside a React app instead, see `PORTING.md` and `react/WalkableStreet.jsx`.

## Run it on your own computer

    npm start          (or)          npx serve .          (or)          python3 -m http.server 8080

Opening `index.html` straight from the disk does not work, because browsers do not load JavaScript modules from `file://`.

## Change the street: edit `projects.js`

`projects.js` is the only file you edit. One row is one building:

    { name: 'Sunrise Bakery', link: 'https://example.com/sunrise-bakery', image: 'images/bakery.webp', tagline: 'Bread and pastry, baked every morning', color: '#c9573b' },

| Field | What it does |
|---|---|
| `name` | On the building's sign and on the card at its door. |
| `link` | Where "Open project" goes. |
| `image` | The picture on the front of the building. A file in `images/` (jpg, png or webp, about 800 x 600), or a full address on a server that allows cross-site use. Leave it `''` and the building paints a poster from the name and colour. A picture that fails to load gets the same poster. |
| `tagline` | Optional. One short line on the card and in the list. |
| `color` | Optional. The shopfront's paint. |
| `style` | Optional. `'terrace'`, `'gable'`, `'gallery'` or `'marquee'`. Left out, the street alternates them. |

Save and reload: the sign, the picture and the door link of that building have changed. Add a row and a building is added;
delete one and it goes. The street holds 1 to 12 buildings and lays itself out for any count (an odd count gets a small garden).
Buildings stand in list order: first row front left, second front right, and so on up the street.

`STREET` at the top of the same file holds the name on the gate and the one-line introduction.

Preview other counts without editing: add `?rows=9` to the address and the list is repeated to nine rows.

### The still behind the opening screen

On a landscape screen the opening screen shows the street itself — the gate, the sign, the shopfronts — and dissolves into
the live street when it is ready. That picture is `images/street-entry.webp`: the street exactly as the opening camera sees
it (standing at the gate, looking up the lane). If you change the buildings or the number of rows, the street will still be
right; only that first picture keeps the sample buildings, so it is worth taking a new one from the same spot before you
publish. Portrait phones and tablets keep the plain gradient, because there the camera opens further up the lane.

### One more step before you publish

    node tools/sync-list.mjs

This copies the same rows into `index.html` as plain `<a href>` links (and a schema.org list), so that search engines and
visitors without JavaScript or WebGL can read every project. The town and the on-page list read `projects.js` directly, so
they are always current; this step only refreshes the copy saved in the HTML. `node tools/sync-list.mjs --check` tells you
whether it is needed. Node 18 or newer, no packages.

## What a visitor gets

- Desktop: `W A S D` or the arrow keys to walk, drag to look, click a building to be walked to its door, `Enter` at a door to open the project, `M` for the list.
- Phone: a joystick to walk, drag to look, tap a building to be walked to its door.
- At a door: a card with the name, the tagline and "Open project" (opens in a new tab).
- "Projects" opens the list. Each name is a direct link to that project; "Walk there" takes you to its door.
- Every building has its own address: `index.html#sunrise-bakery` starts the visitor at that door.
- No WebGL or no JavaScript: the page is the same list of links.
- People who ask their device for reduced motion are placed at a door instead of being walked there.

## Files

    index.html           the page: styles, the list as plain links, nothing to edit
    projects.js          THE LIST
    js/list.js           reads the list, fills in what a row leaves out, prints the links
    js/page.js           the page around the street: opening screen, card, list drawer, joystick
    js/town.js           the engine: createTown({ canvas, projects, street, ... })
    js/street.js         layout, ground, gate, square, lamps, trees, strings of lights
    js/buildings.js      the four storefront styles, drawn in code from one row
    js/kit.js            shared pieces: geometry batching, materials, painted signs and posters
    js/post.js           glow and edge smoothing (desktop only)
    vendor/              three.js r170, one file
    fonts/ tex/ sky/     four small fonts, eight ground and wall textures, the sky
    images/              six sample pictures and the still behind the opening screen
    tools/sync-list.mjs  writes the list into index.html
    tools/serve.mjs      a small static server (npm start)
    tools/build.mjs      sync + copy to dist/ (npm run build), for hosts that want a build
    package.json         the commands above; no packages

three.js comes from `vendor/three.module.min.js` through the import map in `index.html`. To load it from a CDN instead,
change that one line to `{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js"}}`.

The engine does not touch the page. `createTown()` takes a `<canvas>` and the rows and calls back when the visitor stands
at a door, so it can sit inside React, Vue or anything else. `PORTING.md` has the notes and `react/WalkableStreet.jsx` is a
starting point.

## Checks

The checks in `tools/` drive a real browser with [Playwright](https://playwright.dev) (`npm i --no-save playwright && npx playwright install chromium`).
Start the server on the port they expect, `node tools/serve.mjs 8741`, then:

    node tools/walktest.mjs          every building, desktop and phone: click or tap it, walk to its door, open ITS link
    node tools/uicheck.mjs out/      the list without WebGL and without JavaScript, phone widths, the drawer, addresses
    node tools/rows.mjs              the street with 0 to 12 rows
    node tools/rowedit.mjs out/      edits one row in a private copy and proves the town and the links both change

## Credits and licence

Code, building designs, sample pictures and the sky: The Bailey Perspective, MIT licence (see `LICENSE`).
[three.js](https://threejs.org) r170, MIT. Textures in `tex/` from [Poly Haven](https://polyhaven.com), CC0
(cobblestone_floor_08, red_brick_03, roof_tiles_14, stone_wall_04, weathered_planks, aerial_grass_rock), downscaled.
Fonts in `fonts/` under the SIL Open Font License (see `fonts/LICENSE.txt`).
The sample businesses are invented and their links go to example.com.

Made by [The Bailey Perspective](https://thebaileyperspective.com/).
