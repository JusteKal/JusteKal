// Génère les planches SVG du profil GitHub dans la D.A. « plan d'architecte » de Justekal.
// Usage : GH_TOKEN=xxx node scripts/generate.mjs   (lancé chaque jour par .github/workflows/blueprint.yml)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, '..');
const OUT = path.join(ROOT, 'assets', 'generated');
const LOGIN = process.env.GH_LOGIN || 'JusteKal';
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
const NB_CHANTIERS = 6;

const C = { plan: '#164a9c', fonce: '#0f3a7d', trait: '#eaf2ff' };

/* ───────────── polices embarquées (une image SVG ne peut pas charger de police externe) ───────────── */
const FONT_FILES = {
  u700: ['unbounded', 'unbounded-latin-700-normal.woff2', 'U', 700],
  d400: ['dm-sans', 'dm-sans-latin-400-normal.woff2', 'D', 400],
  d500: ['dm-sans', 'dm-sans-latin-500-normal.woff2', 'D', 500],
  m400: ['courier-prime', 'courier-prime-latin-400-normal.woff2', 'M', 400],
  m700: ['courier-prime', 'courier-prime-latin-700-normal.woff2', 'M', 700],
};
const fontCache = {};
function fontCss(keys) {
  return keys.map((k) => {
    const [pkg, file, fam, w] = FONT_FILES[k];
    fontCache[k] ??= fs.readFileSync(path.join(DIR, 'node_modules', '@fontsource', pkg, 'files', file)).toString('base64');
    return `@font-face{font-family:${fam};font-weight:${w};src:url(data:font/woff2;base64,${fontCache[k]}) format('woff2')}`;
  }).join('');
}

/* ───────────── utilitaires ───────────── */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const nb = (n) => (n >= 10000 ? (n / 1000).toFixed(1).replace('.', ',') + 'k' : n.toLocaleString('fr-FR').replace(/\s/g, ' '));
const dateCourte = (d) => { const x = new Date(d); return `${String(x.getUTCDate()).padStart(2, '0')}.${String(x.getUTCMonth() + 1).padStart(2, '0')}.${String(x.getUTCFullYear()).slice(2)}`; };
const MOIS = ['JANV', 'FÉVR', 'MARS', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEPT', 'OCT', 'NOV', 'DÉC'];
const monoW = (s, size, ls) => s.length * (size * 0.6 + ls); // largeur approx. d'un texte mono

function wrap(text, max, lines) {
  const out = []; let cur = '';
  for (const w of text.split(/\s+/)) {
    if ((cur + ' ' + w).trim().length > max) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) out.push(cur);
  if (out.length > lines) { out.length = lines; out[lines - 1] = cut(out[lines - 1] + ' …', max); }
  return out;
}

/* ───────────── squelette d'une planche ───────────── */
function svgDoc(w, h, fonts, body, extraCss = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<defs>
<style>${fontCss(fonts)}
.u{font-family:U,'Arial Black',sans-serif;font-weight:700}
.d{font-family:D,'Segoe UI',Helvetica,sans-serif}
.m{font-family:M,'Courier New',monospace}
text{fill:${C.trait}}
${extraCss}</style>
<pattern id="g1" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#fff" stroke-opacity=".07"/></pattern>
<pattern id="g2" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M80 0H0V80" fill="none" stroke="#fff" stroke-opacity=".16"/></pattern>
</defs>
<rect width="${w}" height="${h}" rx="6" fill="${C.plan}"/>
<rect width="${w}" height="${h}" rx="6" fill="url(#g1)"/>
<rect width="${w}" height="${h}" rx="6" fill="url(#g2)"/>
${body}
</svg>`;
}

// Cartouche (bloc de titre) en bas à droite, comme sur les planches de stream
function cartouche(w, h, cells, { size = 10, ls = 2, ch = 24 } = {}) {
  const widths = cells.map((c) => monoW(c, size, c === cells.at(-1) ? ls * 2.2 : ls) + 22);
  let x = w - 6 - widths.reduce((a, b) => a + b, 0);
  const y = h - 6 - ch;
  let s = `<g><rect x="${x}" y="${y}" width="${w - 6 - x}" height="${ch}" fill="${C.plan}"/>`;
  s += `<path d="M${x} ${y + ch}V${y}H${w - 6}" fill="none" stroke="${C.trait}" stroke-width="2"/>`;
  cells.forEach((c, i) => {
    const last = i === cells.length - 1;
    s += `<text class="m" x="${x + widths[i] / 2}" y="${y + ch / 2 + size * 0.35}" font-size="${size}" letter-spacing="${last ? ls * 2.2 : ls}" text-anchor="middle"${last ? ' font-weight="700"' : ''}>${esc(c)}</text>`;
    x += widths[i];
    if (!last) s += `<path d="M${x} ${y}V${y + ch}" stroke="${C.trait}" stroke-width="1.5"/>`;
  });
  return s + '</g>';
}

function card(w, h, { num, annot, titre }, body, fonts = ['u700', 'd400', 'd500', 'm400', 'm700'], extraCss = '') {
  const head = `
<rect x="6" y="6" width="${w - 12}" height="${h - 12}" fill="none" stroke="${C.trait}" stroke-width="1.5"/>
<text class="m" x="24" y="34" font-size="11" letter-spacing="2.5" opacity=".85">// VUE ${num} — ${esc(annot)}</text>
<text class="u" x="24" y="64" font-size="20" letter-spacing="-.5">${esc(titre)}</text>`;
  return svgDoc(w, h, fonts, head + body + cartouche(w, h, [`JK-04${num}`, 'JUSTEKAL']), extraCss);
}

// Ligne de cote horizontale avec flèches et étiquette centrale
function cote(x1, x2, y, label) {
  const mid = (x1 + x2) / 2, lw = monoW(label, 10, 1.5) + 16;
  return `<g stroke="${C.trait}" fill="none" stroke-width="1.2">
<path d="M${x1} ${y}H${x2}M${x1} ${y - 6}V${y + 6}M${x2} ${y - 6}V${y + 6}M${x1 + 9} ${y - 3.5}L${x1} ${y}L${x1 + 9} ${y + 3.5}M${x2 - 9} ${y - 3.5}L${x2} ${y}L${x2 - 9} ${y + 3.5}"/></g>
<rect x="${mid - lw / 2}" y="${y - 8}" width="${lw}" height="16" fill="${C.plan}"/>
<text class="m" x="${mid}" y="${y + 3.5}" font-size="10" letter-spacing="1.5" text-anchor="middle">${esc(label)}</text>`;
}

/* ───────────── données GitHub ───────────── */
async function gql(query, variables = {}) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'blueprint-profile' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

async function fetchData() {
  const { user } = await gql(`query($login:String!){ user(login:$login){
    createdAt followers{totalCount}
    repos: repositories(ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC, first:100, orderBy:{field:PUSHED_AT,direction:DESC}){
      totalCount nodes{ name description url stargazerCount pushedAt isArchived primaryLanguage{name}
        languages(first:10, orderBy:{field:SIZE,direction:DESC}){ edges{ size node{name} } } } }
    prs: pullRequests(first:30, orderBy:{field:CREATED_AT,direction:DESC}){ totalCount
      nodes{ title number state merged createdAt url repository{ nameWithOwner isPrivate } } }
    prsMerged: pullRequests(states:MERGED){ totalCount }
    prsOpen: pullRequests(states:OPEN){ totalCount }
    issues{ totalCount }
    contributedTo: repositoriesContributedTo(contributionTypes:[COMMIT,PULL_REQUEST,ISSUE,REPOSITORY], includeUserRepositories:false){ totalCount }
    contributionsCollection{ totalCommitContributions restrictedContributionsCount
      contributionCalendar{ totalContributions weeks{ contributionDays{ date weekday contributionCount contributionLevel } } } }
  } }`, { login: LOGIN });

  // Tout l'historique (pour les séries) : une requête par année depuis la création du compte
  const first = new Date(user.createdAt).getUTCFullYear(), now = new Date().getUTCFullYear();
  const parts = [];
  for (let y = first; y <= now; y++) parts.push(`y${y}: contributionsCollection(from:"${y}-01-01T00:00:00Z", to:"${y}-12-31T23:59:59Z"){ contributionCalendar{ weeks{ contributionDays{ date contributionCount } } } }`);
  const hist = (await gql(`query($login:String!){ user(login:$login){ ${parts.join('\n')} } }`, { login: LOGIN })).user;
  const days = new Map();
  for (const k of Object.keys(hist)) for (const w of hist[k].contributionCalendar.weeks) for (const d of w.contributionDays) days.set(d.date, d.contributionCount);
  const today = new Date().toISOString().slice(0, 10);
  const allDays = [...days.entries()].filter(([d]) => d <= today).sort(([a], [b]) => a.localeCompare(b));

  return { user, allDays, first };
}

function computeStreaks(allDays) {
  let longest = { n: 0, from: null, to: null }, run = { n: 0, from: null };
  for (const [d, c] of allDays) {
    if (c > 0) { run = run.n ? { n: run.n + 1, from: run.from } : { n: 1, from: d }; if (run.n > longest.n) longest = { n: run.n, from: run.from, to: d }; }
    else run = { n: 0, from: null };
  }
  // série en cours : aujourd'hui peut encore être à 0 sans casser la série
  let i = allDays.length - 1;
  if (i >= 0 && allDays[i][1] === 0) i--;
  let cur = { n: 0, from: null, to: i >= 0 ? allDays[i][0] : null };
  while (i >= 0 && allDays[i][1] > 0) { cur.n++; cur.from = allDays[i][0]; i--; }
  const total = allDays.reduce((a, [, c]) => a + c, 0);
  return { cur, longest, total };
}

/* ───────────── planches ───────────── */
function planStats(u) {
  const W = 495, H = 270, x0 = 24, y0 = 84, cw = (W - 48) / 4, rh = 60;
  const year = new Date().getUTCFullYear();
  const cal = u.contributionsCollection;
  const items = [
    [`COMMITS ${year}`, cal.totalCommitContributions + cal.restrictedContributionsCount],
    ['PULL REQUESTS', u.prs.totalCount], ['FUSIONNÉES', u.prsMerged.totalCount], ['ISSUES', u.issues.totalCount],
    ['ÉTOILES', u.repos.nodes.reduce((a, r) => a + r.stargazerCount, 0)], ['DÉPÔTS', u.repos.totalCount],
    ['CONTRIBUÉ À', u.contributedTo.totalCount], ['ABONNÉS', u.followers.totalCount],
  ];
  let b = `<g fill="none" stroke="${C.trait}" stroke-width="1.2">
<rect x="${x0}" y="${y0}" width="${W - 48}" height="${rh * 2}"/><path d="M${x0} ${y0 + rh}H${W - 24}"/>`;
  for (let c = 1; c < 4; c++) b += `<path d="M${x0 + cw * c} ${y0}V${y0 + rh * 2}"/>`;
  b += '</g>';
  items.forEach(([label, val], i) => {
    const x = x0 + cw * (i % 4) + 11, y = y0 + rh * Math.floor(i / 4);
    b += `<text class="m" x="${x}" y="${y + 19}" font-size="9.5" letter-spacing="1.2" opacity=".8">${esc(label)}</text>
<text class="u" x="${x}" y="${y + 47}" font-size="21">${nb(val)}</text>`;
  });
  b += cote(x0, x0 + 250, 230, `${nb(cal.contributionCalendar.totalContributions)} CONTRIB. SUR 1 AN`);
  return card(W, H, { num: 'A', annot: 'RELEVÉ GÉNÉRAL', titre: 'Statistiques' }, b);
}

function planStreak(s, first) {
  const W = 495, H = 270, cx = 112, cy = 160, r = 64;
  let ticks = '';
  for (let a = 0; a < 360; a += 6) {
    const long = a % 30 === 0, rad = ((a - 90) * Math.PI) / 180, r1 = r + 4, r2 = r + (long ? 14 : 9);
    ticks += `M${(cx + r1 * Math.cos(rad)).toFixed(1)} ${(cy + r1 * Math.sin(rad)).toFixed(1)}L${(cx + r2 * Math.cos(rad)).toFixed(1)} ${(cy + r2 * Math.sin(rad)).toFixed(1)}`;
  }
  const frac = s.longest.n ? Math.min(1, s.cur.n / s.longest.n) : 0;
  const circ = 2 * Math.PI * (r - 9);
  let b = `<g fill="none" stroke="${C.trait}">
<path d="${ticks}" stroke-width="1.2" opacity=".9"/>
<circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="1.5"/>
<circle cx="${cx}" cy="${cy}" r="${r - 18}" stroke-dasharray="3 4" opacity=".6"/>
<path d="M${cx - r - 22} ${cy}H${cx + r + 22}M${cx} ${cy - r - 22}V${cy + r + 22}" stroke-dasharray="12 4 2 4" opacity=".45"/>
<circle class="arc" cx="${cx}" cy="${cy}" r="${r - 9}" stroke-width="5" stroke-dasharray="${(circ * frac).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>
</g>
<rect x="${cx - 34}" y="${cy - 24}" width="68" height="44" fill="${C.plan}"/>
<text class="u" x="${cx}" y="${cy + 6}" font-size="28" text-anchor="middle">${s.cur.n}</text>
<text class="m" x="${cx}" y="${cy + 19}" font-size="9" letter-spacing="2" text-anchor="middle">JOURS</text>`;
  const x0 = 214, x1 = 471, y0 = 84, rh = 42;
  const rows = [
    ['SÉRIE ACTUELLE', `${s.cur.n} jour${s.cur.n > 1 ? 's' : ''}`, s.cur.n ? `${dateCourte(s.cur.from)} → ${dateCourte(s.cur.to)}` : '— EN PAUSE —'],
    ['RECORD', `${s.longest.n} jour${s.longest.n > 1 ? 's' : ''}`, s.longest.n ? `${dateCourte(s.longest.from)} → ${dateCourte(s.longest.to)}` : '—'],
    ['TOTAL', nb(s.total), `DEPUIS ${first}`],
  ];
  b += `<g fill="none" stroke="${C.trait}" stroke-width="1.2"><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${rh * 3}"/><path d="M${x0} ${y0 + rh}H${x1}M${x0} ${y0 + rh * 2}H${x1}"/></g>`;
  rows.forEach(([l, v, d], i) => {
    const y = y0 + rh * i;
    b += `<text class="m" x="${x0 + 11}" y="${y + 16}" font-size="9.5" letter-spacing="1.2" opacity=".8">${l}</text>
<text class="u" x="${x0 + 11}" y="${y + 35}" font-size="15">${esc(v)}</text>
<text class="m" x="${x1 - 11}" y="${y + 35}" font-size="10" letter-spacing="1" text-anchor="end">${esc(d)}</text>`;
  });
  const css = `.arc{animation:arc 1.6s ease-out both}@keyframes arc{from{stroke-dasharray:0 ${circ.toFixed(1)}}}`;
  return card(W, H, { num: 'B', annot: 'CONTINUITÉ', titre: 'Série' }, b, undefined, css);
}

function planLangs(repos) {
  const W = 495, H = 270;
  const tot = {};
  for (const r of repos) if (r.name !== LOGIN) for (const e of r.languages.edges) tot[e.node.name] = (tot[e.node.name] || 0) + e.size;
  const sum = Object.values(tot).reduce((a, b) => a + b, 0) || 1;
  let list = Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([n, v]) => [n, (v / sum) * 100]);
  if (list.length > 6) list = [...list.slice(0, 5), ['Autres', list.slice(5).reduce((a, [, p]) => a + p, 0)]];
  const max = Math.max(...list.map(([, p]) => p), 1), bx = 140, bw = 270;
  let b = '';
  list.forEach(([n, p], i) => {
    const y = 96 + i * 22, w = Math.max(2, (p / max) * bw);
    b += `<text class="d" x="24" y="${y + 4}" font-size="12.5" font-weight="500">${esc(cut(n, 16))}</text>
<path d="M${bx} ${y}H${bx + bw}" stroke="${C.trait}" stroke-dasharray="2 4" opacity=".35"/>
<rect class="bar" x="${bx}" y="${y - 4}" width="${w.toFixed(1)}" height="8" fill="${C.trait}" style="animation-delay:${i * 0.08}s"/>
<path d="M${bx} ${y - 7}V${y + 7}" stroke="${C.trait}" stroke-width="1.2"/>
<text class="m" x="471" y="${y + 4}" font-size="11" letter-spacing="1" text-anchor="end">${p.toFixed(1).replace('.', ',')} %</text>`;
  });
  if (!list.length) b += `<text class="m" x="24" y="120" font-size="11">AUCUNE DONNÉE</text>`;
  b += cote(bx, bx + bw, 236, 'PART DU CODE');
  const css = `.bar{transform-box:fill-box;transform-origin:left;animation:grow 1s ease-out both}@keyframes grow{from{transform:scaleX(0)}}`;
  return card(W, H, { num: 'C', annot: 'MATÉRIAUX', titre: 'Langages' }, b, undefined, css);
}

function planPRs(u) {
  const W = 495, H = 270;
  const prs = u.prs.nodes.filter((p) => !p.repository.isPrivate).slice(0, 3);
  let b = `<text class="m" x="471" y="62" font-size="10" letter-spacing="1.2" text-anchor="end" opacity=".85">${u.prs.totalCount} AU TOTAL</text>`;
  if (!prs.length) b += `<text class="d" x="24" y="110" font-size="13">Aucune pull request publique pour l'instant.</text>`;
  prs.forEach((p, i) => {
    const y = 74 + i * 32;
    const etat = p.merged ? 'FUSIONNÉE' : p.state === 'OPEN' ? 'OUVERTE' : 'FERMÉE';
    const sw = monoW(etat, 9, 1.4) + 12, sx = 471 - sw;
    b += `<path d="M24 ${y}H471" stroke="${C.trait}" stroke-width="${i ? 0.8 : 1.2}" opacity="${i ? 0.4 : 1}"/>
<text class="m" x="24" y="${y + 12}" font-size="9" letter-spacing=".8" opacity=".75">${esc(cut(p.repository.nameWithOwner, 34))} #${p.number} · ${dateCourte(p.createdAt)}</text>
<text class="d" x="24" y="${y + 26}" font-size="12.5">${esc(cut(p.title, 46))}</text>
<g transform="rotate(-4 ${sx + sw / 2} ${y + 15})"${p.merged || p.state === 'OPEN' ? '' : ' opacity=".6"'}>
<rect x="${sx}" y="${y + 7}" width="${sw}" height="16" fill="none" stroke="${C.trait}" stroke-width="1.5"/>
<text class="m" x="${sx + sw / 2}" y="${y + 18.5}" font-size="9" font-weight="700" letter-spacing="1.4" text-anchor="middle">${etat}</text></g>`;
  });
  // bilan : ouvertes / fusionnées / fermées (compte aussi les dépôts privés, sans rien en dévoiler)
  const fermees = u.prs.totalCount - u.prsMerged.totalCount - u.prsOpen.totalCount;
  const bil = [['OUVERTES', u.prsOpen.totalCount], ['FUSIONNÉES', u.prsMerged.totalCount], ['FERMÉES', fermees]];
  const bx = 24, by = 176, bw = (W - 48) / 3, bh = 44;
  b += `<g fill="none" stroke="${C.trait}" stroke-width="1.2"><rect x="${bx}" y="${by}" width="${W - 48}" height="${bh}"/><path d="M${bx + bw} ${by}V${by + bh}M${bx + bw * 2} ${by}V${by + bh}"/></g>`;
  bil.forEach(([l, v], i) => {
    b += `<text class="m" x="${bx + bw * i + 11}" y="${by + 16}" font-size="9.5" letter-spacing="1.2" opacity=".8">${l}</text>
<text class="u" x="${bx + bw * i + 11}" y="${by + 36}" font-size="16">${nb(v)}</text>`;
  });
  return card(W, H, { num: 'D', annot: 'REGISTRE', titre: 'Pull requests' }, b);
}

function planContrib(u) {
  const weeks = u.contributionsCollection.contributionCalendar.weeks;
  const cell = 12, step = 15, x0 = 56, y0 = 104, W = x0 + weeks.length * step + 30, H = 270;
  const lv = { NONE: 0, FIRST_QUARTILE: 0.35, SECOND_QUARTILE: 0.55, THIRD_QUARTILE: 0.8, FOURTH_QUARTILE: 1 };
  let b = '', lastM = -1;
  const labels = [];
  weeks.forEach((w, wi) => { const m = new Date(w.contributionDays.at(-1).date).getUTCMonth(); if (m !== lastM) { labels.push([x0 + wi * step, m]); lastM = m; } });
  if (labels.length > 1 && labels[1][0] - labels[0][0] < 3 * step) labels.shift();
  labels.forEach(([x, m]) => { b += `<text class="m" x="${x}" y="${y0 - 10}" font-size="9" letter-spacing="1">${MOIS[m]}</text>`; });
  weeks.forEach((w, wi) => {
    const x = x0 + wi * step;
    for (const d of w.contributionDays) {
      const y = y0 + d.weekday * step, o = lv[d.contributionLevel] ?? 0;
      b += o
        ? `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${C.trait}" fill-opacity="${o}"><title>${d.date} : ${d.contributionCount}</title></rect>`
        : `<rect x="${x + 0.5}" y="${y + 0.5}" width="${cell - 1}" height="${cell - 1}" fill="none" stroke="${C.trait}" stroke-opacity=".22"/>`;
    }
  });
  [['LUN', 1], ['MER', 3], ['VEN', 5]].forEach(([l, r]) => { b += `<text class="m" x="${x0 - 8}" y="${y0 + r * step + 9.5}" font-size="9" text-anchor="end" opacity=".8">${l}</text>`; });
  // légende
  const lx = W - 24 - 5 * 16 - 70;
  b += `<text class="m" x="${lx - 8}" y="62" font-size="9.5" letter-spacing="1" text-anchor="end">MOINS</text>`;
  [0, 0.35, 0.55, 0.8, 1].forEach((o, i) => {
    b += o ? `<rect x="${lx + i * 16}" y="52" width="12" height="12" fill="${C.trait}" fill-opacity="${o}"/>` : `<rect x="${lx + 0.5}" y="52.5" width="11" height="11" fill="none" stroke="${C.trait}" stroke-opacity=".3"/>`;
  });
  b += `<text class="m" x="${lx + 5 * 16 + 4}" y="62" font-size="9.5" letter-spacing="1">PLUS</text>`;
  b += cote(x0, x0 + weeks.length * step - 3, 228, `${weeks.length} SEMAINES · ${nb(u.contributionsCollection.contributionCalendar.totalContributions)} CONTRIBUTIONS`);
  return card(W, H, { num: 'E', annot: 'CALENDRIER', titre: 'Contributions' }, b);
}

function planChantier(r, i) {
  const W = 420, H = 150, num = `05${'ABCDEF'[i]}`;
  const desc = wrap(r.description || '— pas encore de description —', 56, 2);
  let b = `<rect x="6" y="6" width="${W - 12}" height="${H - 12}" fill="none" stroke="${C.trait}" stroke-width="1.5"/>
<text class="m" x="22" y="30" font-size="10" letter-spacing="2.2" opacity=".85">// CHANTIER 0${i + 1}${r.isArchived ? ' — ARCHIVÉ' : ''}</text>
<text class="u" x="22" y="56" font-size="17" letter-spacing="-.3">${esc(cut(r.name, 24))}</text>`;
  desc.forEach((l, k) => { b += `<text class="d" x="22" y="${80 + k * 17}" font-size="12.5" opacity=".95">${esc(l)}</text>`; });
  const lang = (r.primaryLanguage?.name || '—').toUpperCase();
  b += `<rect x="22" y="${H - 33}" width="8" height="8" fill="${C.trait}"/>
<text class="m" x="36" y="${H - 25}" font-size="10" letter-spacing="1">${esc(cut(lang, 12))}  ★ ${r.stargazerCount}  MAJ ${dateCourte(r.pushedAt)}</text>`;
  return svgDoc(W, H, ['u700', 'd400', 'm400', 'm700'], b + cartouche(W, H, [`JK-${num}`]));
}

function separateur(num, titre) {
  const W = 900, H = 44, label = `// PLANCHE ${num} — ${titre}`, lw = monoW(label, 13, 3);
  return svgDoc(W, H, ['m400', 'm700'], `
<rect x="4" y="4" width="${W - 8}" height="${H - 8}" fill="none" stroke="${C.trait}" stroke-width="1.5"/>
<text class="m" x="22" y="27" font-size="13" letter-spacing="3">${esc(label)}</text>
<path d="M${36 + lw} 22H${W - 110}" stroke="${C.trait}" stroke-dasharray="14 4 2 4" opacity=".6"/>
<path d="M${W - 92} 4V${H - 4}" stroke="${C.trait}" stroke-width="1.5"/>
<text class="m" x="${W - 48}" y="26.5" font-size="12" font-weight="700" letter-spacing="2" text-anchor="middle">JK-${num}</text>`);
}

function banniere() {
  const W = 1280, H = 400;
  const jk = 'M232 155 L232 305 C232 333.719 208.719 357 180 357 C151.281 357 128 333.719 128 305 L128 289 M300 155 L300 357 M300 267 L384 357 M300 267 L384 155';
  let rep = '';
  'ABCDEFGH'.split('').forEach((l, i) => { const x = 30 + (i + 0.5) * ((W - 60) / 8); rep += `<text class="m" x="${x}" y="26" font-size="10" text-anchor="middle">${l}</text><text class="m" x="${x}" y="${H - 18}" font-size="10" text-anchor="middle">${l}</text>`; });
  [1, 2, 3].forEach((n, i) => { const y = 30 + (i + 0.5) * ((H - 60) / 3) + 3.5; rep += `<text class="m" x="22" y="${y}" font-size="10" text-anchor="middle">${n}</text><text class="m" x="${W - 22}" y="${y}" font-size="10" text-anchor="middle">${n}</text>`; });
  const body = `
<rect x="14" y="14" width="${W - 28}" height="${H - 28}" fill="none" stroke="${C.trait}" stroke-width="2"/>
<rect x="30" y="30" width="${W - 60}" height="${H - 60}" fill="none" stroke="${C.trait}" stroke-width="3"/>
${rep}
<g class="fade">
<text class="m" x="96" y="132" font-size="16" letter-spacing="3" opacity=".85">// PLAN GÉNÉRAL — PROFIL GITHUB</text>
<text class="u" x="92" y="226" font-size="84" letter-spacing="-2">JusteKal</text>
${cote(96, 544, 256, 'ÉCH. 1:1')}
<text class="d" x="96" y="306" font-size="26">Mapper FiveM &amp; dev autodidacte.</text>
</g>
<g transform="translate(779 -28) scale(.85)">
<g fill="none" stroke="${C.trait}" stroke-opacity=".75" class="fade2">
<path d="M40 143 L472 143 M472 369 L40 369 M114 100 L114 400 M398 400 L398 100"/>
<path d="M256 92 L256 400 M40 256 L472 256" stroke-dasharray="14 4 2 4"/>
<circle cx="180" cy="305" r="52" stroke-dasharray="4 4"/>
<path d="M170 305 L190 305 M180 295 L180 315"/>
</g>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path class="trace" pathLength="1" stroke="${C.trait}" stroke-width="28" d="${jk}"/>
<path class="trace" pathLength="1" stroke="${C.plan}" stroke-width="24" d="${jk}"/>
</g>
<g fill="none" stroke="${C.trait}" class="fade2">
<path d="M70 143 L70 369 M64 143 L76 143 M64 369 L76 369 M66 153 L70 143 L74 153 M66 359 L70 369 L74 359"/>
<rect x="58" y="238" width="24" height="36" fill="${C.plan}" stroke="none"/>
<text transform="matrix(0 -1 1 0 74 256)" class="m" font-size="12" text-anchor="middle" stroke="none">67</text>
</g>
</g>
${cartouche(W - 24, H - 24, ['JK-GH', 'ÉCH. 1:1', 'JUSTEKAL'], { size: 13, ch: 34 })}`;
  const css = `.trace{stroke-dasharray:1 1;stroke-dashoffset:1;animation:trace 2.2s cubic-bezier(.6,0,.2,1) .4s forwards}
@keyframes trace{to{stroke-dashoffset:0}}
.fade{animation:fade .9s ease-out both}.fade2{animation:fade 1.2s ease-out .2s both}
@keyframes fade{from{opacity:0}}`;
  return svgDoc(W, H, ['u700', 'd400', 'm400', 'm700'], body, css);
}

/* ───────────── planches fixes : fiche, outillage, réalisations ───────────── */
const JK_PATH = 'M232 155 L232 305 C232 333.719 208.719 357 180 357 C151.281 357 128 333.719 128 305 L128 289 M300 155 L300 357 M300 267 L384 357 M300 267 L384 155';

const FICHE = [
  ['NOM', 'Nathanaël « JusteKal » Canas Perez'],
  ['LIEU', 'Belgique'],
  ['POSTE', 'Mapper FiveM — MindCity RP (depuis 03/2025)'],
  ['BOUTIQUE', 'forgemods.de/creators/justekal'],
  ['CHAÎNE', 'Blender  →  Sollumz  →  CodeWalker  →  en jeu'],
  ['À CÔTÉ', 'Dev front autodidacte — Vue, Nuxt, TypeScript'],
  ['EN COURS', 'Des maps, mon portfolio et des petits outils'],
];

const OUTILLAGE = [
  ['MAPPING', ['BLENDER', 'SOLLUMZ', 'CODEWALKER', 'FIVEM'], true],
  ['FRONT', ['VUE', 'NUXT', 'TYPESCRIPT', 'JAVASCRIPT', 'HTML', 'CSS', 'TAILWIND']],
  ['AUTRES', ['PYTHON', 'JAVA', 'C#', '.NET', 'LUA']],
  ['OUTILS', ['GIT', 'GITHUB', 'VERCEL', 'NETLIFY', 'DOCKER', 'VS CODE']],
];

const REALISATIONS = [
  { nom: 'Portfolio mapping', url: 'https://justekal-map.vercel.app', tags: ['NUXT 4', 'GSAP', 'LEAFLET'], tampon: 'EN LIGNE',
    desc: "Vitrine « plan d'architecte » de mes maps FiveM : carte Leaflet interactive, animations GSAP, FR/EN." },
  { nom: 'TaxiPannel', url: 'https://github.com/JusteKal/TaxiPannel', tags: ['TYPESCRIPT', 'CANVAS'], tampon: 'DÉMO',
    desc: "Génère l'atlas animé des pubs de toit du LS Taxi de MindCity : fondu enchaîné, export d'un GIF 2×2 prêt pour le jeu." },
  { nom: 'FxNatives', url: 'https://github.com/JusteKal/FxNatives', tags: ['PYTHON', 'FLOW LAUNCHER'],
    desc: 'Plugin Flow Launcher pour chercher toutes les natives FiveM / GTA V (nom, hash, signature, doc) sans lâcher le clavier.' },
  { nom: 'Pear HUD', url: 'https://github.com/JusteKal/mc_pearhud', tags: ['JAVA', 'MINECRAFT'],
    desc: 'Mod Minecraft qui affiche la musique en cours dans Pear Desktop : pochette, barre de progression, se range tout seul.' },
  { nom: 'Pear Desktop × Flow', url: 'https://github.com/JusteKal/Flow.Launcher.Plugin.PearDesktop', tags: ['PYTHON', 'FLOW LAUNCHER'],
    desc: 'Piloter Pear Desktop (YouTube Music) depuis Flow Launcher : lecture, suivant, recherche, zéro dépendance.' },
  { nom: 'IslandBar', url: null, tags: ['C#', 'WPF', '.NET 8'], tampon: 'EN CHANTIER',
    desc: 'Une pilule flottante façon Dynamic Island pour Windows : médias, agenda, fichiers, Bluetooth, lancement rapide.' },
];

function cadreFixe(w, h, annot, titre, code) {
  return `<rect x="6" y="6" width="${w - 12}" height="${h - 12}" fill="none" stroke="${C.trait}" stroke-width="1.5"/>
<text class="m" x="24" y="34" font-size="11" letter-spacing="2.5" opacity=".85">${esc(annot)}</text>
${titre ? `<text class="u" x="24" y="64" font-size="20" letter-spacing="-.5">${esc(titre)}</text>` : ''}
${cartouche(w, h, [code, 'JUSTEKAL'])}`;
}

function tampon(x, y, label, rot = -4) {
  const sw = monoW(label, 10, 1.6) + 16;
  return `<g transform="rotate(${rot} ${x + sw / 2} ${y + 10})">
<rect x="${x - 3}" y="${y - 3}" width="${sw + 6}" height="26" fill="none" stroke="${C.trait}" stroke-width="1"/>
<rect x="${x}" y="${y}" width="${sw}" height="20" fill="${C.plan}" stroke="${C.trait}" stroke-width="2"/>
<text class="m" x="${x + sw / 2}" y="${y + 14}" font-size="10" font-weight="700" letter-spacing="1.6" text-anchor="middle">${esc(label)}</text></g>`;
}

function planFiche() {
  const W = 900, H = 340, x0 = 24, x1 = 590, lc = 120, y0 = 84, rh = 32;
  let b = cadreFixe(W, H, '// VUE A — IDENTITÉ', 'Fiche technique', 'JK-01A');
  b += `<g fill="none" stroke="${C.trait}" stroke-width="1.2"><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${rh * FICHE.length}"/><path d="M${x0 + lc} ${y0}V${y0 + rh * FICHE.length}"/>`;
  for (let i = 1; i < FICHE.length; i++) b += `<path d="M${x0} ${y0 + rh * i}H${x1}" opacity=".5"/>`;
  b += '</g>';
  FICHE.forEach(([l, v], i) => {
    const y = y0 + rh * i + 20.5;
    b += `<text class="m" x="${x0 + 12}" y="${y}" font-size="10" letter-spacing="1.6" opacity=".85">${esc(l)}</text>
<text class="d" x="${x0 + lc + 14}" y="${y}" font-size="14" font-weight="${i === 0 ? 500 : 400}">${esc(v)}</text>`;
  });
  // logo JK coté, à droite
  b += `<g transform="translate(618 46) scale(.55)">
<g fill="none" stroke="${C.trait}" stroke-opacity=".75" stroke-width="1.8">
<path d="M40 143 L472 143 M472 369 L40 369 M114 100 L114 420 M398 420 L398 100"/>
<path d="M256 92 L256 420 M40 256 L472 256" stroke-dasharray="14 4 2 4"/>
<circle cx="180" cy="305" r="52" stroke-dasharray="4 4"/></g>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path stroke="${C.trait}" stroke-width="28" d="${JK_PATH}"/><path stroke="${C.plan}" stroke-width="24" d="${JK_PATH}"/></g></g>
${cote(681, 838, 288, '284')}`;
  return svgDoc(W, H, ['u700', 'd400', 'd500', 'm400', 'm700'], b);
}

function planOutillage() {
  const W = 900, x0 = 24, x1 = 876, lc = 120, y0 = 84, rh = 50, H = y0 + rh * OUTILLAGE.length + 50;
  let b = cadreFixe(W, H, '// VUE A — NOMENCLATURE', 'Outillage', 'JK-02A');
  b += `<g fill="none" stroke="${C.trait}" stroke-width="1.2"><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${rh * OUTILLAGE.length}"/><path d="M${x0 + lc} ${y0}V${y0 + rh * OUTILLAGE.length}"/>`;
  for (let i = 1; i < OUTILLAGE.length; i++) b += `<path d="M${x0} ${y0 + rh * i}H${x1}" opacity=".5"/>`;
  b += '</g>';
  OUTILLAGE.forEach(([l, outils, plein], i) => {
    const y = y0 + rh * i;
    b += `<text class="m" x="${x0 + 12}" y="${y + 29}" font-size="10.5" letter-spacing="1.8">${esc(l)}</text>`;
    let x = x0 + lc + 14;
    outils.forEach((o) => {
      const w = monoW(o, 11, 1.5) + 22;
      b += plein
        ? `<rect x="${x}" y="${y + 12}" width="${w}" height="26" fill="${C.trait}"/><text class="m" x="${x + w / 2}" y="${y + 29}" font-size="11" font-weight="700" letter-spacing="1.5" text-anchor="middle" style="fill:${C.plan}">${esc(o)}</text>`
        : `<rect x="${x}" y="${y + 12}" width="${w}" height="26" fill="none" stroke="${C.trait}" stroke-width="1.2"/><text class="m" x="${x + w / 2}" y="${y + 29}" font-size="11" letter-spacing="1.5" text-anchor="middle">${esc(o)}</text>`;
      x += w + 8;
    });
  });
  b += `<text class="m" x="${x0}" y="${H - 22}" font-size="9.5" letter-spacing="1.5" opacity=".75">■ OUTIL PRINCIPAL   □ OUTIL D'APPOINT</text>`;
  return svgDoc(W, H, ['u700', 'm400', 'm700'], b);
}

function planRealisation(r, i) {
  const W = 420, H = 180, code = `JK-03${'ABCDEF'[i]}`;
  let b = `<rect x="6" y="6" width="${W - 12}" height="${H - 12}" fill="none" stroke="${C.trait}" stroke-width="1.5"/>
<text class="m" x="22" y="30" font-size="10" letter-spacing="2.2" opacity=".85">// RÉALISATION 0${i + 1}</text>
<text class="u" x="22" y="56" font-size="17" letter-spacing="-.3">${esc(cut(r.nom, 24))}</text>`;
  if (r.tampon) b += tampon(W - 22 - (monoW(r.tampon, 10, 1.6) + 16), 18, r.tampon);
  wrap(r.desc, 56, 3).forEach((l, k) => { b += `<text class="d" x="22" y="${80 + k * 17}" font-size="12.5" opacity=".95">${esc(l)}</text>`; });
  let x = 22;
  r.tags.forEach((t) => {
    const w = monoW(t, 9.5, 1.2) + 14;
    b += `<rect x="${x}" y="${H - 44}" width="${w}" height="18" fill="none" stroke="${C.trait}" stroke-width="1.1"/><text class="m" x="${x + w / 2}" y="${H - 31.5}" font-size="9.5" letter-spacing="1.2" text-anchor="middle">${esc(t)}</text>`;
    x += w + 6;
  });
  return svgDoc(W, H, ['u700', 'd400', 'm400', 'm700'], b + cartouche(W, H, [code]));
}

/* ───────────── README : section « derniers chantiers » ───────────── */
function majReadme(chantiers) {
  const file = path.join(ROOT, 'README.md');
  let md = fs.readFileSync(file, 'utf8');
  let rows = '';
  for (let i = 0; i < chantiers.length; i += 2) {
    rows += '  <tr>\n' + chantiers.slice(i, i + 2).map((r, k) =>
      `    <td width="50%"><a href="${r.url}"><img src="./assets/generated/chantier-${i + k + 1}.svg" width="100%" alt="${esc(r.name)}${r.description ? ' — ' + esc(r.description) : ''}"></a></td>`).join('\n') + '\n  </tr>\n';
  }
  const bloc = `<!-- CHANTIERS:START -->\n<table>\n${rows}</table>\n<!-- CHANTIERS:END -->`;
  md = md.replace(/<!-- CHANTIERS:START -->[\s\S]*?<!-- CHANTIERS:END -->/, bloc);
  const now = new Date();
  md = md.replace(/<!-- REV:START -->[\s\S]*?<!-- REV:END -->/, `<!-- REV:START -->rév. ${now.getUTCFullYear()}.${String(now.getUTCMonth() + 1).padStart(2, '0')}.${String(now.getUTCDate()).padStart(2, '0')}<!-- REV:END -->`);
  fs.writeFileSync(file, md);
}

/* ───────────── main ───────────── */
const write = (name, svg) => fs.writeFileSync(path.join(OUT, name), svg);
fs.mkdirSync(OUT, { recursive: true });

write('banniere.svg', banniere());
[['01', 'FICHE TECHNIQUE'], ['02', 'OUTILLAGE'], ['03', 'RÉALISATIONS'], ['04', "RELEVÉ D'ACTIVITÉ"], ['05', 'DERNIERS CHANTIERS']]
  .forEach(([n, t]) => write(`sep-${n}.svg`, separateur(n, t)));
write('fiche.svg', planFiche());
write('outillage.svg', planOutillage());
REALISATIONS.forEach((r, i) => write(`realisation-${i + 1}.svg`, planRealisation(r, i)));

if (!TOKEN) {
  console.warn('Pas de GH_TOKEN : seules la bannière et les séparateurs ont été générés.');
} else {
  const { user, allDays, first } = await fetchData();
  write('stats.svg', planStats(user));
  write('serie.svg', planStreak(computeStreaks(allDays), first));
  write('langages.svg', planLangs(user.repos.nodes));
  write('pull-requests.svg', planPRs(user));
  write('contributions.svg', planContrib(user));
  const chantiers = user.repos.nodes.filter((r) => r.name !== LOGIN).slice(0, NB_CHANTIERS);
  fs.readdirSync(OUT).filter((f) => f.startsWith('chantier-')).forEach((f) => fs.unlinkSync(path.join(OUT, f)));
  chantiers.forEach((r, i) => write(`chantier-${i + 1}.svg`, planChantier(r, i)));
  majReadme(chantiers);
  console.log(`OK — ${chantiers.length} chantiers, ${allDays.length} jours d'historique.`);
}
