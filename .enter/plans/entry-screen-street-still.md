# Maker Street: a real street behind the entry screen

## The outcome

Today the opening screen shows a dark gradient while the 3D street loads, then the street appears. This change puts the
actual street behind the opening instead: the existing `cover.jpg` frame — the same view the live camera opens on, from
the gate, with the green MAKER STREET sign centred — becomes the entry screen. When the street is ready it dissolves into
the live scene at the same framing, so the sign and buildings stay where they are and the photograph simply starts
moving.

On wide (16:9 and similar) screens the entry screen becomes: the sign at the top, the street below it, and the title,
one line, the two actions with the new line beside them, and the loading line in the lower left. Everything the street
does — six model buildings, walking, doors, the directory — is untouched.

## What the visitor sees

- [ ] Before the 3D engine has loaded, a landscape screen shows the street still instead of a flat gradient: the gate
      sign, the shopfronts and the cobbles, with the title, the actions and the loading line over the lower part.
- [ ] The green MAKER STREET sign stays fully visible and legible at every window shape from 4:3 to ultrawide: nothing
      is drawn over it and no scrim reaches it. Where the window is wider than the still, the extra side space is filled
      with a soft, darkened blur of the same photograph, so the image has no hard edge.
- [ ] When the street is ready it dissolves into the live scene, which opens on the same camera and field of view: the
      sign stays in place, the buildings stay in place, and the street begins to drift and respond. No zoom, no jump, no
      duplicated street name sliding into a different position.
- [ ] The still is dropped from the page once the dissolve finishes, so it costs nothing for the rest of the visit.
- [ ] If the photograph cannot load (blocked or offline), the entry screen falls back to today's gradient with no broken
      image and no delay.
- [ ] Portrait and other tall windows keep today's gradient entry screen, because there the camera deliberately opens
      past the gate and the still would not line up. The loading and entry behaviour there is otherwise unchanged.
- [ ] "Every building opens a project." sits beside Walk in and See the list as a quiet single line with a thin enamel
      rule, aligned to the buttons on a wide screen and wrapping under them on a narrow one. It is never truncated or
      covered by the buttons.
- [ ] The paragraph above the buttons no longer repeats that sentence word for word: it becomes "Walk up to a door to
      open it." The plain no-JavaScript page keeps the fuller explanation, since there it introduces the list of links
      rather than the street.
- [ ] At 16:9 the title reads as a street-level nameplate rather than a second, larger green sign directly under the one
      in the photograph; the full-size plate returns on narrow and portrait screens, where the still is not shown.
- [ ] The loading bar and the remembered "Walk in" click stay readable on the photograph; progress, the busy state and
      the "Walk in at <building>" label when the address points at a door are unchanged.

## What stays exactly as it is

- The street itself: layout, all six model buildings and the order and timing in which they are attached, the generated
  buildings, lights, fountain, sky and post-processing.
- Movement and interaction: the opening camera drift (it starts as it does now), keyboard, drag, joystick, tapping a
  building to be walked to its door, the card at a door, Enter to open, the address hash for each building, and the
  directory drawer with "Walk there".
- Every fallback: no WebGL, no JavaScript, a lost graphics context, `?lite`, `?touch`, `?full`, `?nogl`, `?nopost` and
  `?rows=` behave as today.
- The project list and its tooling: `projects.js` stays the single list, the saved links in `index.html` are not
  re-synchronised, and the static page and metadata are unchanged.

## Decisions taken (change any of these and I will adjust)

- Use `cover.jpg` as it is: it is already a 1600 × 900 frame of the opening camera, so no new image is generated or
  converted. It is added to the file list the build copies, so `npm run build` output keeps working.
- Show the still only where the live opening camera is the gate view — a landscape window at least 480 px tall. This is
  the same condition the engine already uses for its opening pose, so the framing and field of view match exactly; the
  photograph is scaled by height and centred, which keeps the sign fixed at any width from 4:3 to ultrawide.
- The dissolve keeps the existing fade of the street over what is behind it, with the photograph as that layer.
  Visitors who ask for reduced motion get an instant swap, as all transitions are already off for them.
- One short sentence of the existing introduction is reworded so it does not repeat the new line; it stays editable in
  `projects.js` like the rest of the street's words.

## Out of scope

No new photography, 3D scene or building change, no new fonts or colours beyond the existing enamel palette, no new
library, no backend, database, accounts, payments or analytics, no change to the directory, door cards or links, and no
change to how the site is built, published or indexed.

## Checks before I call it done

- Photograph the entry screen at 1440 × 810, 1600 × 900 and 21:9: the sign is legible, the new line sits beside the
  actions, and no text or scrim crosses the sign.
- Render the live opening frame at 1600 × 900 and compare it with the still: sign position and size agree, so the
  dissolve cannot jump.
- Check a portrait phone width and `?nogl`: both keep the current gradient entry screen and plain list.
- Walk to a door, open a project, open the directory and walk from the list: all unchanged.
- Run the project's existing checks (syntax, list sync, and the browser walk and directory checks) and confirm the build
  copy includes the still.
