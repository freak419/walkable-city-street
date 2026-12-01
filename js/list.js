/* Reads the rows of projects.js and fills in whatever a row leaves out, so the town never has to guess.
   Used by the town, by the page and by tools/sync-list.mjs (it runs in Node too: no DOM in here). */

export const MAX_ROWS = 12;
export const PALETTE = ['#c9573b', '#2f7d6b', '#4f5fc4', '#d8a531', '#8a5a3c', '#b0457a', '#3f8fb5', '#7a8f3a', '#d0703a', '#8a5fb8', '#c24a4a', '#2f9a8a'];

const str = (v, d = '') => (typeof v === 'string' && v.trim() ? v.trim() : d);
const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v.toLowerCase() : /^#[0-9a-f]{3}$/i.test(v || '') ? '#' + v.slice(1).replace(/./g, c => c + c).toLowerCase() : d);
/* A link is kept only if it is a web, mail or phone address or a path on this site; "example.com/x" gets https:// in front. */
export const safeLink = v => { const s = str(v); if (!s) return '#'; if (/^(https?:|mailto:|tel:)/i.test(s) || /^(\/|\.\/|\.\.\/|#)/.test(s)) return s; if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '#'; return 'https://' + s; };
export const slugOf = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'project';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function normalise(rows, street = {}) {
  const list = (Array.isArray(rows) ? rows : []).filter(r => r && typeof r === 'object');
  const used = new Set();
  const projects = list.slice(0, MAX_ROWS).map((r, i) => {
    const name = str(r.name, 'Project ' + (i + 1));
    let slug = slugOf(name), n = 2; while (used.has(slug)) slug = slugOf(name) + '-' + n++; used.add(slug);
    return { index: i, slug, name, link: safeLink(r.link ?? r.url), image: str(r.image), model: str(r.model), tagline: str(r.tagline), color: hex(r.color, PALETTE[i % PALETTE.length]) };
  });
  return {
    street: { title: str(street.title, 'Maker Street'), intro: str(street.intro, 'A small street where every building is a project. Walk up to a door to open it.'), by: str(street.by), byLink: street.byLink ? safeLink(street.byLink) : '' },
    projects, dropped: Math.max(0, list.length - MAX_ROWS),
  };
}

/* The crawlable list: one <li> per project with a real <a href>. The page and sync-list.mjs both print it with this function,
   so the copy saved in index.html and the copy drawn in the browser are the same text. */
export function listHTML(projects, v = '') {
  const src = u => (v && !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(u) ? u + (u.includes('?') ? '&' : '?') + 'v=' + v : u);
  return projects.map(p =>
    `<li id="p-${esc(p.slug)}" data-slug="${esc(p.slug)}" style="--tint:${esc(p.color)}">` +
    (p.image ? `<img src="${esc(src(p.image))}" alt="" width="120" height="90" loading="lazy" decoding="async">` : `<span class="ph" aria-hidden="true">${esc(initials(p.name))}</span>`) +
    `<div class="t"><a class="plink" href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.name)}</a>` +
    (p.tagline ? `<span class="tag">${esc(p.tagline)}</span>` : '') + `</div></li>`).join('\n      ');
}
export const initials = name => { const w = String(name).replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(x => x && !/^(and|the|of|a|an|&)$/i.test(x)); return ((w[0]?.[0] || 'P') + (w[1]?.[0] || '')).toUpperCase(); };
