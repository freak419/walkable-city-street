// Draws the six sample pictures in images/ (flat illustrations written here as SVG, so they are ours to give away)
// and saves each as a small WebP. Needs Playwright and cwebp; only run when the samples change.
//   WC_NODE_PATH=/path/with/playwright node tools/make-samples.mjs
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import { mkdirSync, writeFileSync, rmSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(process.env.WC_NODE_PATH || import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = path.join(root, '.samples-tmp'); mkdirSync(tmp, { recursive: true });

const grain = `<filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .07 0"/></filter>`;
const wrap = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"><defs>${grain}</defs>${body}<rect width="800" height="600" filter="url(#g)"/></svg>`;

const S = {
  bakery: wrap(`
    <rect width="800" height="600" fill="#f6e2c2"/>
    <circle cx="400" cy="430" r="250" fill="#f0b45a"/><circle cx="400" cy="430" r="190" fill="#f6c873"/>
    ${[...Array(11)].map((_, i) => { const a = Math.PI * (i + .5) / 11; return `<path d="M${400 - Math.cos(a) * 275} ${430 - Math.sin(a) * 275}L${400 - Math.cos(a) * 335} ${430 - Math.sin(a) * 335}" stroke="#e9a04a" stroke-width="12" stroke-linecap="round"/>`; }).join('')}
    <rect y="430" width="800" height="170" fill="#c9573b"/><rect y="430" width="800" height="14" fill="#a94530"/>
    <g transform="translate(400 392)"><path d="M-190 40C-190 -50 -110 -92 0 -92S190 -50 190 40Q190 62 168 62H-168Q-190 62 -190 40Z" fill="#c98442"/>
      <path d="M-190 40C-190 -50 -110 -92 0 -92S190 -50 190 40" fill="none" stroke="#a9652c" stroke-width="8"/>
      ${[-110, -40, 30, 100].map(x => `<path d="M${x - 24} -52Q${x + 6} -30 ${x + 26} 10" stroke="#f3d7a2" stroke-width="13" stroke-linecap="round" fill="none"/>`).join('')}</g>
    <g transform="translate(150 500) rotate(-24)"><rect x="-120" y="-20" width="240" height="40" rx="20" fill="#e2a85c"/>${[-70, -25, 20, 65].map(x => `<path d="M${x} -12l14 24" stroke="#b9772f" stroke-width="6" stroke-linecap="round"/>`).join('')}</g>
    <g transform="translate(650 498)"><path d="M-78 22C-70 -30 -30 -52 0 -52S70 -30 78 22Q40 40 0 12Q-40 40 -78 22Z" fill="#e2a85c"/><path d="M-38 -34Q-20 -8 -26 18M0 -50V8M38 -34Q20 -8 26 18" stroke="#b9772f" stroke-width="6" fill="none" stroke-linecap="round"/></g>`),

  bookshop: wrap(`
    <rect width="800" height="600" fill="#215e51"/><rect y="0" width="800" height="600" fill="url(#bg)"/>
    <defs><radialGradient id="bg" cx=".5" cy=".3" r=".7"><stop offset="0" stop-color="#3f9a84" stop-opacity=".9"/><stop offset="1" stop-color="#215e51" stop-opacity="0"/></radialGradient></defs>
    <path d="M400 0V120" stroke="#143d35" stroke-width="5"/>
    <g transform="translate(400 215)"><ellipse rx="150" ry="150" fill="#ffe7a3" opacity=".22"/><ellipse rx="96" ry="104" fill="#ffd772"/><ellipse rx="96" ry="104" fill="none" stroke="#e9a93c" stroke-width="6"/>
      ${[-60, -20, 20, 60].map(y => `<path d="M${-Math.sqrt(1 - (y / 104) ** 2) * 96} ${y}Q0 ${y + 16} ${Math.sqrt(1 - (y / 104) ** 2) * 96} ${y}" fill="none" stroke="#e9a93c" stroke-width="4"/>`).join('')}
      <rect x="-30" y="-116" width="60" height="16" rx="5" fill="#143d35"/><rect x="-30" y="100" width="60" height="16" rx="5" fill="#143d35"/><path d="M0 116v40" stroke="#c9573b" stroke-width="6"/><circle cy="162" r="9" fill="#c9573b"/></g>
    <rect y="548" width="800" height="52" fill="#143d35"/>
    ${(() => { const cols = ['#c9573b', '#f1dcae', '#d8a531', '#8a5a3c', '#e8efe9', '#b0457a', '#4f5fc4', '#f1dcae', '#c9573b', '#2f9a8a', '#d8a531', '#e8efe9', '#8a5a3c', '#c9573b', '#f1dcae', '#4f5fc4', '#d8a531', '#b0457a', '#e8efe9', '#8a5a3c']; let x = 34, out = ''; cols.forEach((c, i) => { const w = 26 + (i * 37 % 22), h = 120 + (i * 53 % 80); if (x + w > 770) return; const lean = i === 6 || i === 13 ? ` transform="rotate(${i === 6 ? 9 : -8} ${x + w / 2} 548)"` : ''; out += `<g${lean}><rect x="${x}" y="${548 - h}" width="${w}" height="${h}" rx="3" fill="${c}"/><rect x="${x + 5}" y="${548 - h + 18}" width="${w - 10}" height="5" fill="#143d35" opacity=".5"/><rect x="${x + 5}" y="${548 - 30}" width="${w - 10}" height="5" fill="#143d35" opacity=".5"/></g>`; x += w + 6 + (lean ? 12 : 0); }); return out; })()}`),

  gallery: wrap(`
    <rect width="800" height="600" fill="#e9e4f4"/><rect y="470" width="800" height="130" fill="#4f5fc4"/><rect y="470" width="800" height="10" fill="#3d4ba6"/>
    ${[[150, 0], [400, 1], [650, 2]].map(([x, k]) => `<path d="M${x - 14} 0L${x - 120} 470H${x + 120}L${x + 14} 0Z" fill="#fff" opacity=".45"/>`).join('')}
    <g transform="translate(150 255)"><rect x="-92" y="-122" width="184" height="244" fill="#1f2340"/><rect x="-78" y="-108" width="156" height="216" fill="#f7efe1"/><circle cy="-22" r="52" fill="#c9573b"/><rect x="-78" y="42" width="156" height="66" fill="#4f5fc4"/></g>
    <g transform="translate(400 240)"><rect x="-118" y="-150" width="236" height="300" fill="#1f2340"/><rect x="-104" y="-136" width="208" height="272" fill="#f1dcae"/><path d="M-70 136V-10a70 70 0 0 1 140 0V136Z" fill="#2f7d6b"/><circle cx="52" cy="-86" r="26" fill="#d8a531"/></g>
    <g transform="translate(650 255)"><rect x="-92" y="-122" width="184" height="244" fill="#1f2340"/><rect x="-78" y="-108" width="156" height="216" fill="#f7efe1"/>${[0, 1, 2, 3, 4].map(i => `<rect x="-78" y="${-108 + i * 44}" width="156" height="22" fill="${['#b0457a', '#4f5fc4', '#d8a531', '#2f7d6b', '#c9573b'][i]}"/>`).join('')}</g>
    <g transform="translate(400 520)"><rect x="-90" y="-8" width="180" height="16" rx="4" fill="#1f2340"/><rect x="-74" y="8" width="12" height="46" fill="#1f2340"/><rect x="62" y="8" width="12" height="46" fill="#1f2340"/></g>`),

  cafe: wrap(`
    <rect width="800" height="600" fill="#f0c453"/><circle cx="640" cy="130" r="210" fill="#f6d67c"/>
    <g fill="none" stroke="#fff6dc" stroke-width="16" stroke-linecap="round" opacity=".95"><path d="M330 250q-44-52 0-104t0-104"/><path d="M410 262q-44-58 0-116t0-116"/><path d="M490 250q-44-52 0-104t0-104"/></g>
    <rect y="470" width="800" height="130" fill="#7a4a22"/><rect y="470" width="800" height="12" fill="#5f3817"/>
    <ellipse cx="400" cy="478" rx="250" ry="34" fill="#fff6dc"/><ellipse cx="400" cy="474" rx="250" ry="30" fill="#fffaf0"/><ellipse cx="400" cy="474" rx="150" ry="16" fill="#e8dcc0"/>
    <path d="M250 290H550V360Q550 470 400 470T250 360Z" fill="#fffaf0"/><path d="M250 290H550V318H250Z" fill="#e8dcc0"/><ellipse cx="400" cy="292" rx="150" ry="22" fill="#5f3817"/><ellipse cx="400" cy="290" rx="132" ry="15" fill="#8a5a2e"/>
    <path d="M362 290q18-14 38 0t38 0" fill="none" stroke="#f0d9b0" stroke-width="6" stroke-linecap="round"/>
    <path d="M548 320q86-6 86 54t-104 60" fill="none" stroke="#fffaf0" stroke-width="28" stroke-linecap="round"/>
    <path d="M290 372h220" stroke="#d8a531" stroke-width="10" stroke-linecap="round"/><path d="M300 396h200" stroke="#d8a531" stroke-width="10" stroke-linecap="round" opacity=".6"/>`),

  workshop: wrap(`
    <rect width="800" height="600" fill="#ead9bf"/>
    ${[40, 80, 120, 160, 200, 240].map((r, i) => `<circle cx="640" cy="170" r="${r}" fill="none" stroke="#c9a877" stroke-width="${i % 2 ? 10 : 5}" opacity=".7"/>`).join('')}
    <rect y="486" width="800" height="114" fill="#8a5a3c"/><rect y="486" width="800" height="12" fill="#6e452c"/>
    <g fill="#3a2a1e"><rect x="208" y="150" width="26" height="340" rx="6"/><rect x="390" y="150" width="26" height="340" rx="6"/>
      ${[170, 222, 274].map(y => `<rect x="208" y="${y}" width="208" height="20" rx="6"/>`).join('')}
      <path d="M170 330H520Q540 330 540 350V364H170Z"/><rect x="176" y="360" width="26" height="130" rx="6"/><rect x="500" y="360" width="26" height="130" rx="6"/><rect x="176" y="430" width="350" height="14" rx="5"/></g>
    <path d="M170 330H520Q540 330 540 350V364H170Z" fill="#b9814f"/><path d="M184 340H520" stroke="#d9a877" stroke-width="5" stroke-linecap="round"/>
    <g transform="translate(640 440) rotate(-18)"><rect x="-100" y="-12" width="150" height="24" fill="#c7ccd1"/><path d="M-100 12l10 12 10-12 10 12 10-12 10 12 10-12 10 12 10-12 10 12 10-12 10 12 10-12 10 12 10-12 10 12Z" fill="#c7ccd1"/><rect x="50" y="-26" width="70" height="52" rx="14" fill="#c9573b"/><rect x="66" y="-10" width="38" height="20" rx="9" fill="#ead9bf"/></g>
    ${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${90 + i * 22} ${500 - (i % 3) * 5}q10-8 20 0" fill="none" stroke="#e7c79b" stroke-width="5" stroke-linecap="round"/>`).join('')}`),

  studio: wrap(`
    <rect width="800" height="600" fill="#b0457a"/><circle cx="400" cy="300" r="330" fill="#bd5687"/><circle cx="400" cy="300" r="235" fill="#c96a97"/>
    <g transform="translate(400 318)"><rect x="-80" y="-176" width="120" height="50" rx="12" fill="#2a1a26"/><rect x="74" y="-150" width="60" height="24" rx="8" fill="#f1dcae"/>
      <rect x="-230" y="-134" width="460" height="290" rx="34" fill="#f6ecd8"/><rect x="-230" y="-134" width="460" height="74" rx="34" fill="#2a1a26"/><rect x="-230" y="-96" width="460" height="40" fill="#2a1a26"/>
      <circle r="118" cy="30" fill="#2a1a26"/><circle r="92" cy="30" fill="#3c2a3a"/><circle r="64" cy="30" fill="#2f7d6b"/><circle r="34" cy="30" fill="#17131c"/><circle cx="-24" cy="6" r="14" fill="#fff" opacity=".75"/>
      <circle cx="176" cy="-22" r="16" fill="#d8a531"/><rect x="-196" y="-36" width="60" height="26" rx="6" fill="#c9573b"/></g>`),
};

const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
for (const [name, svg] of Object.entries(S)) {
  await p.setContent(`<body style="margin:0">${svg}</body>`); const png = path.join(tmp, name + '.png'); await p.screenshot({ path: png });
  execFileSync('cwebp', ['-quiet', '-q', '80', '-m', '6', png, '-o', path.join(root, 'images', name + '.webp')]);
  writeFileSync(path.join(tmp, name + '.svg'), svg);
}
await b.close(); rmSync(tmp, { recursive: true, force: true }); console.log('images written:', Object.keys(S).join(', '));
