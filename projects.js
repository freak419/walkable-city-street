/* ─────────────────────────────────────────────────────────────────────────────
   THE LIST. This is the only file you edit.

   Every row below is one building on the street. Change a row's name, image
   or link, save, reload the page: that building's sign, its window picture
   and its door all change. Add a row and a new building appears; delete a
   row and its building goes. 1 to 12 rows fit the street.

   name     shown on the building's sign and on the card at the door
   link     where "Open project" goes (a full address: https://…)
   image    a picture for the front of the building: a file in images/
            (jpg, png or webp, about 800 x 600) or a full address that allows
            cross-site use. Leave it "" and the building paints a clean poster
            from the name and colour instead.
   tagline  optional, one short line under the name on the card
   color    optional, the shopfront's paint, like "#c9573b". Leave it out and
            the street picks one.

   Buildings stand in list order: first row front left, second front right,
   and so on up the street.

   After you change the list, run  node tools/sync-list.mjs  once before you
   publish. It copies the same rows into index.html as plain links, so search
   engines and people without JavaScript can read them too. (The town itself
   and the on-page list always read this file directly.)
   ───────────────────────────────────────────────────────────────────────────── */

export const STREET = {
  title: 'Maker Street',                                      // on the gate, the page title and the browser tab
  intro: 'A small street where every building is a project. Walk up to a door to open it.',
  by: 'The Bailey Perspective',                               // optional: your name or studio, shown beside the title
  byLink: 'https://thebaileyperspective.com/',                // optional: your own site
};

export const PROJECTS = [
  // Optional example for any row: model: 'models/sunrise-bakery.glb',
  { name: 'Sunrise Bakery',       link: 'https://example.com/sunrise-bakery',  image: 'images/bakery.webp',   tagline: 'Bread and pastry, baked every morning',     color: '#c9573b', model: 'models/sunrise-bakery.glb' },
  { name: 'Paper Lantern Books',  link: 'https://example.com/paper-lantern',   image: 'images/bookshop.webp', tagline: 'An independent bookshop with a reading club', color: '#2f7d6b', model: 'models/paper-lantern-books.glb' },
  { name: 'North Light Gallery',  link: 'https://example.com/north-light',     image: 'images/gallery.webp',  tagline: 'Contemporary prints and small sculpture',    color: '#4f5fc4', model: 'models/north-light-gallery.glb' },
  { name: 'Corner Cup',           link: 'https://example.com/corner-cup',      image: 'images/cafe.webp',     tagline: 'Coffee, cake and a table by the window',     color: '#d8a531', model: 'models/corner-cup.glb' },
  { name: 'Oak and Iron',         link: 'https://example.com/oak-and-iron',    image: 'images/workshop.webp', tagline: 'Furniture made to order',                    color: '#8a5a3c', model: 'models/oak-and-iron.glb' },
  { name: 'Field Studio',         link: 'https://example.com/field-studio',    image: 'images/studio.webp',   tagline: 'Photography for people who make things',     color: '#b0457a', model: 'models/field-studio.glb' },
];
