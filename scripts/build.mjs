// Builds the static site in dist/ from the design files in design/.
// The design files are exported from the Claude design canvas (.dc.html).
// Usage: node scripts/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const designDir = path.join(root, 'design');
const dist = path.join(root, 'dist');
const pages = JSON.parse(fs.readFileSync(path.join(root, 'pages.json'), 'utf8'));
const siteUrl = (pages.siteUrl || '').replace(/\/$/, '');
const blobs = JSON.parse(fs.readFileSync(path.join(designDir, 'blobs.json'), 'utf8'));

// design file -> public URL
const urlFor = {};
for (const p of pages.pages) urlFor[p.file] = p.url;

function read(file) {
  return fs.readFileSync(path.join(designDir, file), 'utf8');
}

function parse(file) {
  const src = read(file);
  const title = (src.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
  const xdc = src.match(/<x-dc>([\s\S]*?)<\/x-dc>/)[1];
  const helmet = (xdc.match(/<helmet>([\s\S]*?)<\/helmet>/) || [])[1] || '';
  const body = xdc.replace(/<helmet>[\s\S]*?<\/helmet>/, '').trim();
  const script = (src.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/) || [])[1] || '';
  return { title, helmet, body, script };
}

function renderVals(script, props) {
  const ctx = { props, result: null };
  vm.createContext(ctx);
  vm.runInContext(
    `class DCLogic { constructor(p){ this.props = p; this.state = {}; } setState(){} }\n${script}\nresult = new Component(props).renderVals();`,
    ctx
  );
  return ctx.result || {};
}

function lookup(vals, p) {
  p = p.trim();
  if (p === 'true') return true;
  if (p === 'false') return false;
  return p.split('.').reduce((o, k) => (o == null ? undefined : o[k]), vals);
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function template(html, vals) {
  html = html.replace(/<sc-for list="\{\{([^}]+)\}\}" as="(\w+)"[^>]*>([\s\S]*?)<\/sc-for>/g, (_, list, as, inner) =>
    (lookup(vals, list) || []).map((item, i) => template(inner, { ...vals, [as]: item, $index: i })).join('')
  );
  html = html.replace(/<sc-if value="\{\{([^}]+)\}\}"[^>]*>([\s\S]*?)<\/sc-if>/g, (_, cond, inner) =>
    lookup(vals, cond) ? template(inner, vals) : ''
  );
  return html.replace(/\{\{([^}]+)\}\}/g, (_, p) => {
    const v = lookup(vals, p);
    return v == null ? '' : esc(v);
  });
}

function attrs(tag) {
  const out = {};
  for (const m of tag.matchAll(/([\w-]+)="([^"]*)"/g)) {
    const k = m[1].replace(/-(\w)/g, (_, c) => c.toUpperCase());
    out[k] = m[2];
  }
  return out;
}

function render(file, props = {}) {
  const { body, script } = parse(file);
  const vals = renderVals(script, props);
  let html = template(body, vals);
  html = html.replace(/<dc-import([^>]*)><\/dc-import>/g, (_, a) => {
    const { name, hintSize, ...childProps } = attrs(a);
    return render(`${name}.dc.html`, childProps);
  });
  return html;
}

function fixLinks(html) {
  html = html.replace(/(href|src)="([\w-]+\.dc\.html)(#[^"]*)?"/g, (m, attr, f, hash = '') => {
    const u = urlFor[f];
    if (!u) { console.warn(`  ! link to ${f} has no page; pointing to /`); return `${attr}="/${hash}"`; }
    return `${attr}="${u}${hash}"`;
  });
  return html.replace(/\/_blob\/([a-f0-9]+)/g, (m, id) => {
    if (!blobs[id]) { console.warn(`  ! missing asset ${id}`); return m; }
    return '/' + blobs[id];
  });
}

// The contact form posts to Netlify Forms.
function netlifyForm(html) {
  if (!html.includes('<form')) return html;
  html = html.replace(/ onsubmit="return false"/, '');
  html = html.replace(/<form /, '<form name="enquiry" method="POST" action="/thanks/" data-netlify="true" netlify-honeypot="bot-field" ');
  // editorial form fields are identified by id
  for (const [id, name] of [['n', 'name'], ['p', 'phone'], ['e', 'email'], ['i', 'interest'], ['m', 'message']]) {
    html = html.replace(new RegExp(`(<(?:input|select|textarea) id="${id}")`), `$1 name="${name}"`);
  }
  html = html.replace(/(<form[^>]*>)/, '$1\n<input type="hidden" name="form-name" value="enquiry"><p hidden><label>Leave this empty <input name="bot-field"></label></p>');
  const names = [['Full name', 'name'], ['Phone number', 'phone'], ['Email address', 'email']];
  for (const [label, name] of names) {
    html = html.replace(new RegExp(`(${label}<input )`), `$1name="${name}" `);
  }
  html = html.replace(/(I'm interested in<select )/, '$1name="interest" ');
  html = html.replace(/(Message<textarea )/, '$1name="message" ');
  html = html.replace(/name="name" type="text"/, 'name="name" type="text" required');
  html = html.replace(/(<button type=")button("[^>]*>Send enquiry)/, '$1submit$2');
  return html;
}

const mobileCss = `
<style>html{scroll-behavior:smooth}img{max-width:100%}</style>
<link rel="stylesheet" href="/css/mobile.css">
<script src="/js/mobile.js" defer></script>`;

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

for (const p of pages.pages) {
  const { title, helmet } = parse(p.file);
  const canonical = siteUrl + p.url;
  let body = fixLinks(render(p.file));
  body = netlifyForm(body);
  const pageTitle = p.title ? `${p.title} | Century Global Synergy` : 'Century Global Synergy | Affordable housing in Nigeria';
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(p.description || pages.description)}">
<link rel="canonical" href="${canonical}">
${p.index === false ? '<meta name="robots" content="noindex, follow">\n' : ''}<meta property="og:type" content="website">
<meta property="og:url" content="${canonical}">
<meta property="og:site_name" content="Century Global Synergy">
<meta property="og:title" content="${esc(pageTitle)}">
<meta property="og:description" content="${esc(p.description || pages.description)}">
<meta property="og:image" content="${siteUrl}/assets/estate-aerial.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0B1B33">
<link rel="icon" type="image/png" href="/assets/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${fixLinks(helmet).trim()}${mobileCss}
</head>
<body${p.variant ? ` data-variant="${p.variant}"` : ''}>
${body}
</body>
</html>
`;
  const out = p.url === '/' ? 'index.html' : path.join(p.url.replace(/^\/|\/$/g, ''), 'index.html');
  fs.mkdirSync(path.dirname(path.join(dist, out)), { recursive: true });
  fs.writeFileSync(path.join(dist, out), html);
  console.log(`${p.file} -> ${p.url}  (${title})`);
}

fs.cpSync(path.join(root, 'assets'), path.join(dist, 'assets'), { recursive: true });
fs.cpSync(path.join(root, 'static'), dist, { recursive: true });
// sitemap.xml and robots.txt for the main address
const sitemapUrls = pages.pages.filter((p) => p.index !== false).map((p) => `  <url><loc>${siteUrl}${p.url}</loc></url>`);
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /thanks/

Sitemap: ${siteUrl}/sitemap.xml
`);
console.log('Built dist/');
