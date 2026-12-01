# Using the street somewhere else

## Any static host (the simple case)

Upload the folder as it is. Everything is a static file and every path is relative, so it runs from any folder on any
host. No server code, no build step, no environment variables, no cookies, no network calls except its own files.

## Inside another page or a framework

The engine is `js/town.js`. It needs a `<canvas>` and the rows of the list, and it touches nothing else on the page:

    import { createTown } from './js/town.js';
    import { normalise } from './js/list.js';
    import { PROJECTS, STREET } from './projects.js';

    const { projects, street } = normalise(PROJECTS, STREET);
    const town = await createTown({
      canvas,                      // a <canvas> you made; the engine sizes its picture to the canvas's CSS size
      projects, street,
      base: './',                  // where fonts/ tex/ sky/ live, ending in a slash
      lite: false,                 // true on phones: no shadows, no glow pass, smaller sky
      reduced: false,              // true = no camera rides (prefers-reduced-motion)
      onNear: site => {},          // the visitor reached a door (site.project is the row) or left it (null)
      onProgress: fraction => {},  // 0 to 1 while loading
    });

    town.enter();                  // hand over the controls at the gate; town.enter('sunrise-bakery') starts at that door
    town.walkTo('corner-cup');     // walk to a building (slug, row number or site)
    town.setStick(x, y);           // a joystick you draw yourself, each axis -1 to 1
    town.resize();                 // call if the canvas changes size without a window resize
    town.dispose();                // free everything (also right for React's effect clean-up)

Keyboard, mouse and touch-drag on the canvas are handled by the engine. The opening screen, the card at a door, the list
and the joystick are ordinary page elements: `js/page.js` is this project's version of them, about 90 lines.

## React and Vite

`react/WalkableStreet.jsx` is the same wiring as one component, with setup steps in its first comment. What changes:

1. `three` comes from npm (`npm i three@0.170`) instead of `vendor/`; the engine files already import it by name.
2. `js/` and `projects.js` go into `src/`, the folders the engine fetches while it runs (`fonts/ tex/ sky/ images/`) go into `public/`.
3. The crawlable list is rendered by the component from the same `PROJECTS`. A client-rendered React app has no links in
   its first HTML, so for crawlers without JavaScript the app needs pre-rendering (for example `vite-plugin-ssg` or the
   host's own static rendering). The plain version in this folder does not have that problem: `tools/sync-list.mjs`
   writes the links into `index.html`.
4. In development React mounts effects twice; the component disposes the first town, which is what `dispose()` is for.

## If the host only accepts code typed into its own editor

The whole project is nine text files (`index.html`, `projects.js`, seven in `js/`) plus binary assets. The text files can
be pasted. The assets cannot, so they need to come from addresses:

- three.js: use the CDN line in `index.html`'s comment.
- `fonts/ tex/ sky/ images/`: host them anywhere that serves files with cross-site access allowed, then pass that address
  as `base` to `createTown()` and use full addresses for `image` in the list.
