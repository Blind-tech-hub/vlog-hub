import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, copyFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';

const args = process.argv.slice(2);
const arg = (name, fallback = '') => {
  const i = args.indexOf('--' + name);
  return i === -1 ? fallback : (args[i + 1] ?? fallback);
};
const ROOT = dirname(new URL(import.meta.url).pathname);
const OUT = arg('out', join(ROOT, 'site'));
const MEDIA_BASE = arg('media-base', 'https://blind-tech-hub.github.io/vlog-hub/');
const SITE_URL = arg('site-url', 'https://blindtechhub-vlog.vercel.app/');

const data = JSON.parse(readFileSync(join(ROOT, 'episodes.json'), 'utf8'));
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const spokenLength = (sec) => {
  if (!sec) return '';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.round(sec % 60);
  const parts = [];
  if (h) parts.push(h + (h === 1 ? ' hour' : ' hours'));
  if (m) parts.push(m + (m === 1 ? ' minute' : ' minutes'));
  if (s) parts.push(s + (s === 1 ? ' second' : ' seconds'));
  return parts.join(' ') || '0 seconds';
};
const clockLength = (sec) => {
  if (!sec) return '';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.round(sec % 60);
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};
const mb = (bytes) => {
  if (!bytes) return '';
  const v = bytes / 1048576;
  return (v >= 10 ? Math.round(v) : v.toFixed(1)) + ' MB';
};
const prettyDate = (iso) => iso
  ? new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  : '';

// An episode with an archive item plays from archive.org; otherwise from the GitHub Pages copy.
// An episode can carry its own absolute "url" (archive.org); that wins over the repo copy.
const mediaUrl = (e) => (e.url
  ? e.url
  : e.archive_item && e.archive
    ? `https://archive.org/download/${e.archive_item}/${e.archive}`
    : (MEDIA_BASE ? MEDIA_BASE.replace(/\/?$/, '/') + e.file : e.file));
const episodePage = (e) => `episodes/${e.id}.html`;
const posterFor = (e) => {
  if (e.poster) return e.poster;
  return existsSync(join(ROOT, 'posters', `${e.id}.jpg`)) ? `/posters/${e.id}.jpg` : '';
};
const episodeUrl = (e) => SITE_URL.replace(/\/?$/, '/') + episodePage(e);

const sorted = [...data.episodes].sort((a, b) => {
  if ((b.date || '') !== (a.date || '')) return (b.date || '').localeCompare(a.date || '');
  return (b.number || 0) - (a.number || 0);
});

const remoteOk = async (e) => {
  try {
    const res = await fetch(mediaUrl(e), { method: 'HEAD' });
    if (!res.ok) return false;
    const len = Number(res.headers.get('content-length') || 0);
    return !e.bytes || !len || len === e.bytes;
  } catch { return false; }
};
const missing = [];
const live = [];
for (const e of sorted) {
  if (e.live === false) continue;
  if (e.url || existsSync(join(ROOT, e.file)) || (await remoteOk(e))) { live.push(e); continue; }
  missing.push(e.file);
}
if (missing.length) console.warn('skipped (no file, local or remote): ' + missing.join(', '));

const label = (e) => (e.pilot ? 'Pilot' : e.number ? `Episode ${e.number}` : 'Vlog');
const seriesName = (e) => e.series || 'Vlogs';
const isoDuration = (sec) => {
  if (!sec) return '';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.round(sec % 60);
  return 'PT' + (h ? h + 'H' : '') + (m ? m + 'M' : '') + (s ? s + 'S' : '');
};
const titleLine = (e) => (e.number ? `Episode ${e.number}: ${e.title}` : e.title);

const CSS = `:root{--ink:#14161c;--muted:#59606f;--line:#e2e5ee;--accent:#0b5fff;--accent-ink:#0a3fb0;--bg:#fff;--card:#f6f8fc;--chip:#eaf0ff}
@media (prefers-color-scheme:dark){:root{--ink:#f2f4f8;--muted:#b3bac8;--line:#2a2f3a;--accent:#7fa9ff;--accent-ink:#a9c4ff;--bg:#0f1116;--card:#161a22;--chip:#1c2434}}
*,*::before,*::after{box-sizing:border-box}
html{font-size:112.5%;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;line-height:1.6}
a{color:var(--accent-ink)}
@media (prefers-color-scheme:dark){a{color:var(--accent)}}
a:focus-visible,button:focus-visible,video:focus-visible{outline:3px solid var(--accent);outline-offset:3px;border-radius:4px}
.wrap{max-width:46rem;margin:0 auto;padding:0 1.25rem}
.skip{position:absolute;left:-9999px;top:0;background:var(--ink);color:var(--bg);padding:.75rem 1rem;border-radius:0 0 .5rem 0;z-index:10}
.skip:focus{left:0}
header.site{border-bottom:1px solid var(--line)}
header.site .wrap{display:flex;align-items:baseline;gap:.75rem;flex-wrap:wrap;padding-top:1rem;padding-bottom:1rem}
.brand{font-weight:700;letter-spacing:.01em;text-decoration:none;color:var(--ink);font-size:1rem}
.brand span{color:var(--muted);font-weight:500}
main{padding:2rem 0 1rem}
h1{font-size:clamp(1.9rem,5vw,2.5rem);line-height:1.15;margin:0 0 .6rem;letter-spacing:-.01em}
.lede{color:var(--muted);font-size:1.1rem;margin:0 0 1.25rem;max-width:34rem}
.count{display:inline-block;background:var(--chip);color:var(--accent-ink);border-radius:999px;padding:.2rem .7rem;font-size:.85rem;font-weight:600;margin-bottom:1.75rem}
@media (prefers-color-scheme:dark){.count{color:var(--accent)}}
h2.section{font-size:.85rem;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 1rem;font-weight:700}
ul.episodes{list-style:none;margin:0;padding:0}
ul.episodes>li{margin:0 0 1rem}
.card{display:block;border:1px solid var(--line);background:var(--card);border-radius:14px;padding:1.15rem 1.15rem 1.05rem}
.card h2{font-size:1.25rem;line-height:1.25;margin:.15rem 0 .5rem}
.card h2 a{color:var(--ink);text-decoration:none}
.card h2 a:hover{text-decoration:underline}
.num{display:inline-block;font-size:.78rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--accent-ink);background:var(--chip);border-radius:6px;padding:.15rem .5rem}
@media (prefers-color-scheme:dark){.num{color:var(--accent)}}
.facts{display:flex;flex-wrap:wrap;gap:.15rem .9rem;color:var(--muted);font-size:.92rem;margin:.15rem 0 .55rem}
.desc{margin:.35rem 0 .9rem;font-size:1rem}
.actions{display:flex;flex-wrap:wrap;gap:.55rem;margin:.9rem 0 0}
.btn{display:inline-block;padding:.6rem .95rem;border-radius:9px;border:2px solid var(--accent);background:transparent;color:var(--accent-ink);font:inherit;font-size:.98rem;font-weight:600;text-decoration:none;cursor:pointer}
@media (prefers-color-scheme:dark){.btn{color:var(--accent)}}
.btn.primary{background:var(--accent);color:#fff}
@media (prefers-color-scheme:dark){.btn.primary{background:#2f6bff;color:#fff}}
.status{margin:.5rem 0 0;font-size:.92rem;color:var(--muted);min-height:1.3em}
article.single{padding-bottom:2rem}
article.single h1{margin-bottom:.4rem}
dl.facts-list{margin:1rem 0 1.25rem;display:grid;grid-template-columns:auto 1fr;gap:.35rem 1rem;font-size:.98rem}
dl.facts-list dt{color:var(--muted);font-weight:600}
dl.facts-list dd{margin:0}
video{display:block;width:100%;max-width:22.5rem;height:auto;margin:1rem 0;background:#000;border-radius:12px}
footer.site{border-top:1px solid var(--line);margin-top:2.5rem;padding:1.5rem 0 2.5rem;color:var(--muted);font-size:.9rem}
footer.site p{margin:.25rem 0}
.backlink{display:inline-block;margin:0 0 1rem;font-size:.95rem}
.visually-hidden{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
`;

const JS = `(function(){
  function copy(text){
    if(navigator.clipboard&&navigator.clipboard.writeText){return navigator.clipboard.writeText(text).catch(function(){return legacy(text);});}
    return legacy(text);
  }
  function legacy(text){
    return new Promise(function(resolve,reject){
      var ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.top='-1000px';
      document.body.appendChild(ta);ta.select();
      var ok=false;try{ok=document.execCommand('copy');}catch(e){ok=false;}
      document.body.removeChild(ta);ok?resolve():reject(new Error('copy failed'));
    });
  }
  function say(el,text){var s=el.closest('article')?el.closest('article').querySelector('.status'):document.querySelector('.status');if(s){s.textContent=text;}}
  document.addEventListener('click',function(ev){
    var play=ev.target.closest('[data-play]');
    if(play){
      var v=document.getElementById(play.getAttribute('data-play'));
      if(v){v.muted=false;var p=v.play();if(p&&p.catch){p.catch(function(){});}v.focus();say(play,'Playing.');}
      return;
    }
    var btn=ev.target.closest('[data-share],[data-copy]');
    if(!btn)return;
    var url=btn.getAttribute('data-url');
    var title=btn.getAttribute('data-title')||document.title;
    if(btn.hasAttribute('data-copy')){
      copy(url).then(function(){say(btn,'Link copied: '+url);}).catch(function(){say(btn,'Could not copy. The link is '+url);});
      return;
    }
    if(navigator.share){
      navigator.share({title:title,text:title,url:url}).then(function(){say(btn,'Shared.');})
        .catch(function(err){
          if(err&&err.name==='AbortError'){say(btn,'Share cancelled.');return;}
          copy(url).then(function(){say(btn,'Sharing is not available, so the link was copied: '+url);})
                    .catch(function(){say(btn,'Sharing is not available. The link is '+url);});
        });
    }else{
      copy(url).then(function(){say(btn,'Sharing is not available in this browser, so the link was copied: '+url);})
                .catch(function(){say(btn,'Sharing is not available. The link is '+url);});
    }
  });
})();
`;

const head = (title, desc, canonical, extraHead = '', ogType = 'website') => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">\n` : ''}<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="${esc(ogType)}">
${extraHead}
<link rel="stylesheet" href="/style.css">
</head>
<body>
<a class="skip" href="#main">Skip to the content</a>
<header class="site">
  <div class="wrap">
    <a class="brand" href="/">Blind Tech Hub <span>Vlog hub</span></a>
  </div>
</header>
`;

const foot = (extra = '') => `
<footer class="site">
  <div class="wrap">
    <p>Blind Tech Hub. Every video here is a direct file link, so it plays in your own player as well.</p>
    ${extra}
  </div>
</footer>
<script src="/site.js"></script>
</body>
</html>
`;

const factLine = (e) => {
  const bits = [];
  if (e.date) bits.push(`Published ${prettyDate(e.date)}`);
  if (e.seconds) bits.push(`${spokenLength(e.seconds)} (${clockLength(e.seconds)})`);
  if (e.bytes) bits.push(mb(e.bytes));
  return bits.join(' · ');
};

const card = (e) => `      <li>
        <article class="card">
          <p class="num">${esc(label(e))}</p>
          <h2><a href="/${esc(episodePage(e))}">${esc(e.title)}</a></h2>
          <p class="facts">${esc(factLine(e))}</p>
          ${e.series ? `<p class="facts">Series: ${esc(e.series)}</p>` : ''}
          ${e.description ? `<p class="desc">${esc(e.description)}</p>` : ''}
          <p class="actions"><a class="btn primary" href="/${esc(episodePage(e))}">Open ${esc(titleLine(e))}</a></p>
        </article>
      </li>`;

const seriesGroups = [];
for (const e of live) {
  const name = seriesName(e);
  let g = seriesGroups.find((x) => x.name === name);
  if (!g) { g = { name, episodes: [], latest: '' }; seriesGroups.push(g); }
  g.episodes.push(e);
  if ((e.date || '') > g.latest) g.latest = e.date || '';
}
seriesGroups.sort((a, b) => b.latest.localeCompare(a.latest));
const homeItems = seriesGroups.map((g) => `    <h2 class="section">${esc(g.name)}</h2>
    <ul class="episodes">
${g.episodes.map(card).join('\n')}
    </ul>`).join('\n');

const home = head(
  `${data.site.title} - ${data.site.brand}`,
  `Every vlog from ${data.site.brand}, newest first. Each one has its own page with a player, a download and a share link.`,
  SITE_URL,
) + `<main id="main">
  <div class="wrap">
    <h1>${esc(data.site.title)}</h1>
    <p class="lede">${esc(data.site.intro)}</p>
    <p class="count">${live.length} ${live.length === 1 ? 'episode' : 'episodes'}, newest first</p>
${homeItems || '    <p>No vlogs are published yet.</p>'}
    <p class="status" role="status" aria-live="polite"></p>
  </div>
</main>
` + foot();

const episodePages = live.map((e) => {
  const src = mediaUrl(e);
  const url = episodeUrl(e);
  const dl = e.file.split('/').pop() || 'video.mp4';
  const dlHref = (e.url || (e.archive_item && e.archive)) ? src : `https://raw.githubusercontent.com/Blind-tech-hub/vlog-hub/main/${e.file}`;
  const posterAbs = posterFor(e) ? SITE_URL.replace(/\/?$/, '') + posterFor(e) : '';
  const jsonld = {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: titleLine(e),
    description: e.description || `${titleLine(e)} from ${data.site.brand}.`,
    uploadDate: e.date ? `${e.date}T00:00:00+05:30` : undefined,
    duration: isoDuration(e.seconds) || undefined,
    thumbnailUrl: posterAbs ? [posterAbs] : undefined,
    contentUrl: src,
    embedUrl: url,
    url,
    publisher: { '@type': 'Organization', name: data.site.brand },
  };
  for (const k of Object.keys(jsonld)) if (jsonld[k] === undefined) delete jsonld[k];
  const ld = '<script type="application/ld+json">' + JSON.stringify(jsonld).replace(/</g, '\\u003c') + '</script>';
  return [`episodes/${e.id}.html`, head(
    `${titleLine(e)} - ${data.site.brand}`,
    e.description || `${titleLine(e)} from ${data.site.brand}.`,
    url,
    ld,
    'video.other',
  ) + `<main id="main">
  <div class="wrap">
    <a class="backlink" href="/">All episodes</a>
    <article class="single">
      <p class="num">${esc(label(e))}</p>
      <h1>${esc(e.title)}</h1>
      <p class="facts">${esc(factLine(e))}</p>
      <dl class="facts-list">
        ${e.number ? `<dt>Episode</dt><dd>${esc(String(e.number))}</dd>` : ''}
        ${e.series ? `<dt>Series</dt><dd>${esc(e.series)}</dd>` : ''}
        ${e.date ? `<dt>Published</dt><dd>${esc(prettyDate(e.date))}</dd>` : ''}
        ${e.seconds ? `<dt>Length</dt><dd>${esc(spokenLength(e.seconds))} (${esc(clockLength(e.seconds))})</dd>` : ''}
        ${e.bytes ? `<dt>File size</dt><dd>${esc(mb(e.bytes))}</dd>` : ''}
      </dl>
      ${e.description ? `<p class="desc">${esc(e.description)}</p>` : ''}
      <p class="actions">
        <button type="button" class="btn primary" data-play="player">Play this episode</button>
        <a class="btn" href="${esc(dlHref)}" download="${esc(dl)}" type="video/mp4">Download${e.bytes ? ` (${esc(mb(e.bytes))})` : ''}</a>
        <button type="button" class="btn" data-share data-url="${esc(url)}" data-title="${esc(titleLine(e))}">Share</button>
        <button type="button" class="btn" data-copy data-url="${esc(url)}">Copy link</button>
      </p>
      <p class="status" role="status" aria-live="polite"></p>
      <video id="player" controls preload="none" playsinline width="360" height="640"${posterFor(e) ? ` poster="${esc(posterFor(e))}"` : ''} title="${esc(titleLine(e))}">
        <source src="${esc(src)}" type="video/mp4">
        <p>Your browser cannot play this video here. <a href="${esc(src)}">Download ${esc(e.title)} instead</a>.</p>
      </video>
      <p class="facts">Link to this episode: ${esc(url)}</p>
      <h2 class="section">More in ${esc(seriesName(e))}</h2>
      <ul class="episodes">
${live.filter((o) => o.id !== e.id && seriesName(o) === seriesName(e)).map((o) => `        <li><a href="/${esc(episodePage(o))}">${esc(titleLine(o))}</a></li>`).join('\n')}
      </ul>
      <p class="facts"><a href="/">All episodes</a></p>
    </article>
  </div>
</main>
` + foot()];
});

// GitHub Pages keeps serving the video files, but the site itself lives on one URL only.
const redirect = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Vlog hub - Blind Tech Hub</title>
<link rel="canonical" href="${esc(SITE_URL)}">
<meta http-equiv="refresh" content="0; url=${esc(SITE_URL)}">
</head>
<body>
<p>The vlog hub is at <a href="${esc(SITE_URL)}">${esc(SITE_URL)}</a>.</p>
</body>
</html>
`;

if (existsSync(OUT)) rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'episodes'), { recursive: true });
writeFileSync(join(OUT, 'index.html'), home);
writeFileSync(join(OUT, 'style.css'), CSS);
writeFileSync(join(OUT, 'site.js'), JS);
for (const [p, html] of episodePages) writeFileSync(join(OUT, p), html);
const posterDir = join(ROOT, 'posters');
if (existsSync(posterDir)) {
  mkdirSync(join(OUT, 'posters'), { recursive: true });
  for (const f of readdirSync(posterDir)) copyFileSync(join(posterDir, f), join(OUT, 'posters', f));
}
writeFileSync(join(ROOT, 'index.html'), redirect);

const base = SITE_URL.replace(/\/?$/, '/');
const lastHome = live.reduce((m, e) => (e.date && e.date > m ? e.date : m), '');
const urls = [`  <url><loc>${esc(base)}</loc>${lastHome ? `<lastmod>${lastHome}</lastmod>` : ''}</url>`]
  .concat(live.map((e) => `  <url><loc>${esc(episodeUrl(e))}</loc>${e.date ? `<lastmod>${e.date}</lastmod>` : ''}</url>`));
writeFileSync(join(OUT, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n');
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${base}sitemap.xml\n`);
console.log(`built ${OUT}: home + ${episodePages.length} episode page(s); root index.html is now a redirect to ${SITE_URL}`);
