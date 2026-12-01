/* Walkable City, street edition, as one React component. A starting point, not a finished design.

   Setup in a Vite + React project:
     npm i three@0.170
     copy  js/ and projects.js       ->  src/street/           (the engine and THE LIST)
     copy  fonts/ tex/ sky/ images/  ->  public/street/        (files the engine fetches while it runs)
     copy  this file                 ->  src/street/WalkableStreet.jsx
   Then render <WalkableStreet /> on a page of its own. Image paths in projects.js are read from public/street/. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createTown } from './js/town.js';
import { normalise } from './js/list.js';
import { PROJECTS, STREET } from './projects.js';

const BASE = '/street/';                                    // where the copied asset folders are served from

export default function WalkableStreet() {
  const canvas = useRef(null), town = useRef(null), stick = useRef(null);
  const [ready, setReady] = useState(false), [inside, setInside] = useState(false), [near, setNear] = useState(null), [failed, setFailed] = useState(false);
  const { projects, street } = useMemo(() => normalise(PROJECTS.map(p => ({ ...p, image: p.image && !/^(https?:)?\/\//.test(p.image) ? BASE + p.image : p.image })), STREET), []);
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  useEffect(() => {
    let gone = false, t = null;
    createTown({ canvas: canvas.current, projects, street, base: BASE, lite: touch, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, onNear: s => setNear(s ? s.project : null) })
      .then(x => { if (gone) x.dispose(); else { t = town.current = x; setReady(true); } }, () => setFailed(true));
    return () => { gone = true; town.current = null; if (t) t.dispose(); };
  }, [projects, street, touch]);

  const push = e => { const r = stick.current.getBoundingClientRect(), max = r.width / 2; let x = (e.clientX - r.left - max) / max, y = -(e.clientY - r.top - max) / max; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } town.current && town.current.setStick(x, y); };
  const rest = () => town.current && town.current.setStick(0, 0);

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#17131c', color: '#f6ecd8', fontFamily: 'Manrope, system-ui, sans-serif' }}>
      {!failed && <canvas ref={canvas} style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }} />}

      {!inside && (
        <div style={{ position: 'absolute', left: 24, right: 24, bottom: 32 }}>
          <h1 style={{ margin: 0 }}>{street.title}</h1>
          <p>{street.intro}</p>
          {!failed && <button disabled={!ready} onClick={() => { town.current.enter(); setInside(true); }}>{ready ? 'Walk in' : 'Opening the street…'}</button>}
        </div>
      )}

      {inside && near && (
        <aside style={{ position: 'absolute', right: 12, bottom: 24, maxWidth: 340, padding: 14, borderRadius: 16, background: '#f6ecd8', color: '#1d1820' }}>
          <strong>{near.name}</strong>
          {near.tagline && <p style={{ margin: '4px 0 10px' }}>{near.tagline}</p>}
          <a href={near.link} target="_blank" rel="noopener">Open project</a>
        </aside>
      )}

      {inside && touch && (
        <div ref={stick} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); push(e); }} onPointerMove={e => e.buttons && push(e)} onPointerUp={rest} onPointerCancel={rest}
          style={{ position: 'absolute', left: 20, bottom: 24, width: 124, height: 124, borderRadius: '50%', border: '1px solid rgba(246,236,216,.5)', background: 'rgba(23,19,28,.4)', touchAction: 'none' }} />
      )}

      {/* the crawlable list: one real link per project, always in the page (shown when the street cannot be drawn) */}
      <nav aria-label="Projects" style={failed || !inside ? { position: 'absolute', left: 24, top: 24 } : { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>
        <ol>{projects.map(p => (<li key={p.slug}><a href={p.link} target="_blank" rel="noopener">{p.name}</a>{inside && <button onClick={() => town.current.walkTo(p.slug)}>Walk there</button>}</li>))}</ol>
      </nav>
    </div>
  );
}
