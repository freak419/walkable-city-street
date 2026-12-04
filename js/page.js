/* Walkable City, street edition: the page around the street.
   Reads the list, prints it as plain links, and (when the browser can draw 3D) starts the street and wires the
   opening screen, the card at a door, the directory drawer, the joystick and the address of each building. */
import { STREET, PROJECTS } from '../projects.js';
window.__street = 1;                                       // tells the page's head script that this file started
import { normalise, listHTML, esc, initials } from './list.js';

const $ = q => document.querySelector(q), Q = new URLSearchParams(location.search), root = document.documentElement;
const V = new URL(import.meta.url).searchParams.get('v') || '';
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M8 16L17 7M9.5 7H17v7.5"/></svg>';

/* ---------- remixing help ---------- */
const help = $('#remix-help');
for (const button of document.querySelectorAll('.help-open')) {
  button.hidden = false;
  button.addEventListener('click', () => help.showModal());
}
$('#help-close').addEventListener('click', () => help.close());
help.addEventListener('keydown', e => e.stopPropagation()); // keep street shortcuts out of the dialog

/* ---------- the list ---------- */
let rows = PROJECTS;
if (Q.has('rows')) { const n = Math.max(0, Math.min(12, parseInt(Q.get('rows'), 10) || 0)); rows = Array.from({ length: n }, (_, i) => PROJECTS[i % Math.max(1, PROJECTS.length)]).filter(Boolean); }   // ?rows=9 previews the street with nine rows by repeating the list
const data = normalise(rows, STREET), { street, projects } = data;
if (data.dropped) console.warn(`Walkable City: the street holds 12 buildings; ${data.dropped} more ${data.dropped === 1 ? 'row was' : 'rows were'} left out.`);

const list = $('#list'), html = listHTML(projects, V), norm = s => s.replace(/<!--.*?-->/gs, '').replace(/\s+/g, ' ').replace(/> </g, '><').trim();
if (norm(list.innerHTML) !== norm(html)) list.innerHTML = html;                       // the saved copy in index.html is behind the list: show the list
document.title = `${street.title}: a walkable street of projects`;
$('#title').textContent = street.title; $('#hud-title').textContent = street.title; $('#lede').textContent = street.intro; $('#count').textContent = projects.length;
$('#dir-sub').textContent = projects.length ? `${projects.length === 1 ? 'One building, one project' : `${projects.length} buildings, ${projects.length} projects`}${street.by ? ', by ' + street.by : ''}. Each name opens that project directly.` : 'No projects on the street yet. Add a row to projects.js.';
const bySlug = Object.fromEntries(projects.map(p => [p.slug, p]));

/* ---------- can this browser draw the street? ---------- */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches || Q.has('touch');
const lite = Q.has('full') ? false : Q.has('lite') || (touch && !matchMedia('(any-pointer: fine)').matches) || (navigator.hardwareConcurrency || 8) <= 2;
const canGL = (() => { if (Q.has('nogl')) return false; try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return false; g.getExtension('WEBGL_lose_context')?.loseContext(); return true; } catch (e) { return false; } })();
const note = t => { const n = $('#note'); n.textContent = t; n.hidden = false; n.style.display = 'block'; };

const asList = why => { root.classList.remove('town', 'live', 'touch'); document.querySelectorAll('#list .walk').forEach(b => b.remove()); $('#directory').classList.remove('open'); $('#shade').classList.remove('on'); for (const q of ['#intro', '#directory', '.by']) $(q).inert = false; for (const q of ['#hud', '#card', '#stick']) $(q).hidden = true; $('#intro').hidden = false; $('#intro').classList.remove('out'); $('#intro').inert = false; note(why); const row = document.getElementById('p-' + decodeURIComponent(location.hash.slice(1))); if (row) row.scrollIntoView({ block: 'center' }); };
if (!canGL) asList('This browser cannot draw the 3D street, so here is the same street as a list.');
else start().catch(e => { console.error(e); asList('The 3D street could not start here, so here is the same street as a list.'); });

async function start() {
  root.classList.add('town'); if (touch) { root.classList.add('touch'); $('#how-desk').hidden = true; $('#how-touch').hidden = false; }
  const canvas = $('#scene'), intro = $('#intro'), enterB = $('#enter'), card = $('#card'), dir = $('#directory'), shade = $('#shade'), hint = $('#hint'), stickEl = $('#stick'), bar = $('#load i'), loadEl = $('#load');
  const hashSlug = () => { const h = decodeURIComponent(location.hash.replace(/^#/, '')); return bySlug[h] ? h : ''; };
  let town = null, wantIn = false, entered = false;

  /* the opening */
  const startAt = hashSlug();
  if (startAt) enterB.dataset.at = startAt;
  enterB.disabled = false; enterB.setAttribute('aria-busy', 'true');                 // a click before the street is ready is remembered
  enterB.addEventListener('click', () => { if (!town) { wantIn = true; enterB.textContent = 'One moment…'; return; } walkIn(); });
  $('#browse').addEventListener('click', e => { e.preventDefault(); openDir(); });

  /* the directory drawer */
  let lastFocus = null;
  function openDir() { lastFocus = document.activeElement; dir.classList.add('open'); shade.classList.add('on'); dir.setAttribute('role', 'dialog'); dir.setAttribute('aria-modal', 'true'); for (const e of [intro, $('#hud'), card, canvas, $('.by')]) e.inert = true; $('#dir-close').focus({ preventScroll: true }); }
  function closeDir(refocus = true) { if (!dir.classList.contains('open')) return; dir.classList.remove('open'); shade.classList.remove('on'); dir.removeAttribute('role'); dir.removeAttribute('aria-modal'); for (const e of [intro, $('#hud'), card, canvas, $('.by')]) e.inert = false; if (refocus && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); }
  $('#dir-open').addEventListener('click', openDir); $('#dir-close').addEventListener('click', () => closeDir()); shade.addEventListener('click', () => closeDir());
  for (const li of list.children) { const p = bySlug[li.dataset.slug]; if (!p) continue; const b = document.createElement('button'); b.type = 'button'; b.className = 'walk'; b.textContent = 'Walk there'; b.setAttribute('aria-label', `Walk to ${p.name}`); li.querySelector('.t').append(b);
    b.addEventListener('click', () => { closeDir(false); if (!town) { enterB.dataset.at = p.slug; wantIn = true; return; } if (!entered) walkIn(p.slug); else { town.walkTo(p.slug); toast(`Walking to ${p.name}`); } canvas.focus({ preventScroll: true }); }); }

  /* the card at a door */
  let shown = null;
  function showCard(p) {
    if (p === shown) return; shown = p;
    if (!p) { card.hidden = true; card.innerHTML = ''; return; }
    card.style.setProperty('--tint', p.color);
    card.innerHTML = (p.image ? `<img src="${esc(p.image + (V && !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(p.image) ? '?v=' + V : ''))}" alt="">` : `<span class="ph" aria-hidden="true">${esc(initials(p.name))}</span>`) + `<div><p class="name">${esc(p.name)}</p>${p.tagline ? `<p class="tag">${esc(p.tagline)}</p>` : ''}</div>` +
      `<a class="btn" id="open" href="${esc(p.link)}" target="_blank" rel="noopener" data-slug="${esc(p.slug)}">Open project ${ARROW}<kbd>Enter</kbd></a>`;
    const im = card.querySelector('img'); if (im) im.onerror = () => { const s = document.createElement('span'); s.className = 'ph'; s.textContent = initials(p.name); im.replaceWith(s); };
    card.hidden = false;
    try { history.replaceState(null, '', '#' + p.slug); } catch (e) {}
  }
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeDir(); return; }
    if (dir.classList.contains('open') || e.metaKey || e.ctrlKey || e.altKey) return;
    const onControl = e.target.closest && e.target.closest('a,button,input,textarea,select');
    if (e.key === 'Enter' && shown && entered && !onControl) { e.preventDefault(); $('#open').click(); }
    if ((e.key === 'm' || e.key === 'M' || e.key === 'l' || e.key === 'L') && entered && !onControl) openDir();
  });

  /* small notices */
  let toastT = 0;
  function toast(t, ms = 3200) { hint.textContent = t; hint.classList.remove('gone'); clearTimeout(toastT); toastT = setTimeout(() => hint.classList.add('gone'), ms); }

  /* the joystick */
  let stick = null;
  const moveStick = e => { const r = stickEl.getBoundingClientRect(), max = r.width / 2 - 10; let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const m = Math.hypot(dx, dy); if (m > max) { dx *= max / m; dy *= max / m; } stickEl.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; town && town.setStick(dx / max, -dy / max); };
  const endStick = e => { if (!stick || e.pointerId !== stick) return; stick = null; stickEl.firstElementChild.style.transform = ''; town && town.setStick(0, 0); };
  stickEl.addEventListener('pointerdown', e => { stick = e.pointerId; try { stickEl.setPointerCapture(e.pointerId); } catch (err) {} moveStick(e); });
  stickEl.addEventListener('pointermove', e => { if (stick === e.pointerId) moveStick(e); });
  stickEl.addEventListener('pointerup', endStick); stickEl.addEventListener('pointercancel', endStick);

  function walkIn(slug) {
    if (entered || !town) return; entered = true; const at = slug || enterB.dataset.at || '';
    intro.classList.add('out'); intro.inert = true; setTimeout(() => { intro.hidden = true; }, 600);
    $('#hud').hidden = false; if (touch) stickEl.hidden = false;
    town.enter(at || undefined); canvas.focus({ preventScroll: true });
    toast(touch ? 'Joystick to walk · drag to look · tap a building' : 'W A S D to walk · drag to look · click a building', 8000);
  }
  $('#home').addEventListener('click', () => { if (!town) return; town.enter(); showCard(null); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} toast('Back at the gate'); canvas.focus({ preventScroll: true }); });
  addEventListener('hashchange', () => { const s = hashSlug(); if (s && town && entered && (!shown || shown.slug !== s)) town.walkTo(s); });

  /* the street */
  const { createTown } = await import(`./town.js${V ? '?v=' + V : ''}`);
  town = await createTown({
    canvas, projects, street, lite, reduced, version: V, post: !Q.has('nopost'), antialias: lite && touch,
    onLost: () => { try { town && town.dispose(); } catch (e) {} town = null; asList('The 3D street stopped on this device, so here is the same street as a list.'); },
    onProgress: f => { bar.style.width = Math.round(f * 100) + '%'; loadEl.setAttribute('aria-valuenow', Math.round(f * 100)); },
    onNear: s => showCard(s ? s.project : null),
    onArrive: s => { const o = $('#open'); if (o && document.activeElement !== o && !touch && shown === s.project && (document.activeElement === canvas || document.activeElement === document.body)) { /* keep the keys on the street; Enter opens the door */ } },
  });
  window.__town = town; window.__projects = projects;
  root.classList.add('live'); intro.classList.add('ready'); enterB.removeAttribute('aria-busy');
  const still = $('#still'); if (still) setTimeout(() => still.remove(), reduced ? 0 : 1600);   // the live street has dissolved in over the photograph; it is no longer needed
  const at = enterB.dataset.at && bySlug[enterB.dataset.at];
  enterB.innerHTML = at ? `Walk in at ${esc(at.name)}` : 'Walk in';
  if (wantIn) walkIn();
}
