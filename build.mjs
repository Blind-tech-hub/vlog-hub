import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';

const args = process.argv.slice(2);
const arg = (name, fallback = '') => {
  const i = args.indexOf('--' + name);
  return i === -1 ? fallback : (args[i + 1] ?? fallback);
};
const ROOT = dirname(new URL(import.meta.url).pathname);
const OUT = arg('out', ROOT);
const MEDIA_BASE = arg('media-base', 'https://blind-tech-hub.github.io/vlog-hub/');
const SITE_URL = arg('site-url', '');
const DL_BASE = arg('download-base', 'https://raw.githubusercontent.com/Blind-tech-hub/vlog-hub/main/');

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
const mediaUrl = (e) => (e.archive_item && e.archive
  ? `https://archive.org/download/${e.archive_item}/${e.archive}`
  : (MEDIA_BASE ? MEDIA_BASE.replace(/\/?$/, '/') + e.file : e.file));
const downloadUrl = (e) => (e.archive_item && e.archive
  ? `https://archive.org/download/${e.archive_item}/${e.archive}`
  : (DL_BASE ? DL_BASE.replace(/\/?$/, '/') + e.file : mediaUrl(e)));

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
  if (existsSync(join(ROOT, e.file))) { live.push(e); continue; }
  if (await remoteOk(e)) { live.push(e); continue; }
  missing.push(e.file);
}
if (missing.length) console.warn('skipped (no file, local or remote): ' + missing.join(', '));

const items = live.map((e) => {
  const src = mediaUrl(e);
  const label = e.number ? `Episode ${e.number}` : 'Vlog';
  const meta = [spokenLength(e.seconds) + (e.seconds ? ` (${clockLength(e.seconds)})` : ''), prettyDate(e.date), mb(e.bytes)]
    .filter(Boolean).join('. ');
  const dl = (e.file.split('/').pop() || 'video.mp4');
  const dlHref = downloadUrl(e);
  return `    <article class="episode" id="${esc(e.id)}">
      <h2><span class="ep">${esc(label)}</span> ${esc(e.title)}</h2>
      <p class="meta">${esc(meta)}</p>
${e.series ? `      <p class="series">Series: ${esc(e.series)}</p>\n` : ''}${e.description ? `      <p class="desc">${esc(e.description)}</p>\n` : ''}      <video controls preload="none" playsinline width="360" height="640"${e.poster ? ` poster="${esc(mediaUrl({ ...e, file: e.poster, archive: '' }))}"` : ''} title="${esc(label + ': ' + e.title)}">
        <source src="${esc(src)}" type="video/mp4">
        <p>Your browser cannot play this video here. <a href="${esc(src)}">Download ${esc(e.title)} instead</a>.</p>
      </video>
      <p class="actions">
        <a class="btn" href="${esc(dlHref)}" download="${esc(dl)}" type="video/mp4">Download ${esc(e.title)}${e.bytes ? ` (${esc(mb(e.bytes))})` : ''}</a>
        <button type="button" class="btn" data-share="${esc(e.id)}" data-title="${esc(e.title)}" aria-describedby="share-note">Share this video</button>
        <button type="button" class="btn" data-copy="${esc(e.id)}">Copy link to this video</button>
      </p>
      <p class="status" role="status" aria-live="polite"></p>
    </article>`;
}).join('\n');

const count = live.length;
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(data.site.title)} - ${esc(data.site.brand)}</title>
<meta name="description" content="Every vlog from ${esc(data.site.brand)}, newest first. Play them here, download them, or share them.">
<meta property="og:title" content="${esc(data.site.title)} - ${esc(data.site.brand)}">
<meta property="og:description" content="Every vlog from ${esc(data.site.brand)}, newest first.">
<meta property="og:type" content="website">
<style>
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  html { font-size: 125%; }
  body { margin: 0; padding: 0 1rem 4rem; background: #fff; color: #111; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; line-height: 1.55; }
  @media (prefers-color-scheme: dark) { body { background: #111; color: #f2f2f2; } a { color: #9fd0ff; } }
  main { max-width: 42rem; margin: 0 auto; }
  header { padding: 1.5rem 0 .5rem; }
  h1 { font-size: 2rem; margin: 0 0 .5rem; }
  .skip { position: absolute; left: -9999px; top: 0; background: #111; color: #fff; padding: .75rem 1rem; }
  .skip:focus { left: .5rem; top: .5rem; z-index: 10; }
  .intro { font-size: 1.05rem; }
  .count { font-weight: 600; }
  .episode { border-top: 1px solid #bbb; padding: 1.5rem 0 1rem; }
  .episode h2 { font-size: 1.35rem; margin: 0 0 .35rem; }
  .ep { display: block; font-size: .9rem; letter-spacing: .04em; text-transform: uppercase; color: #555; }
  @media (prefers-color-scheme: dark) { .ep { color: #bbb; } .episode { border-color: #444; } }
  .meta, .series { margin: .2rem 0; font-size: .95rem; color: #444; }
  @media (prefers-color-scheme: dark) { .meta, .series { color: #cfcfcf; } }
  .desc { margin: .6rem 0; }
  video { display: block; width: 100%; max-width: 360px; height: auto; margin: .75rem 0; background: #000; }
  .actions { margin: .75rem 0 0; display: flex; flex-wrap: wrap; gap: .6rem; }
  .btn { display: inline-block; padding: .7rem 1rem; border: 2px solid #1a6cff; border-radius: .4rem; background: #fff; color: #0b3d91; font: inherit; font-size: 1rem; text-decoration: none; }
  @media (prefers-color-scheme: dark) { .btn { background: #111; color: #9fd0ff; border-color: #6fa8ff; } }
  .status { margin: .6rem 0 0; font-size: .95rem; min-height: 1.4em; }
  a:focus-visible, button:focus-visible, video:focus-visible { outline: 3px solid #1a6cff; outline-offset: 3px; }
  footer { margin-top: 3rem; font-size: .9rem; color: #444; }
  @media (prefers-color-scheme: dark) { footer { color: #cfcfcf; } }
</style>
</head>
<body>
<a class="skip" href="#episodes">Skip to the episode list</a>
<main>
<header>
  <h1>${esc(data.site.title)}</h1>
  <p class="intro">${esc(data.site.intro)}</p>
  <p class="count">${count} ${count === 1 ? 'vlog' : 'vlogs'}, newest first.</p>
</header>
<section id="episodes" aria-label="Episode list">
${items || '    <p>No vlogs are published yet.</p>'}
</section>
<p id="share-note" class="visually-hidden" hidden>Opens your phone's share menu if it has one; otherwise copies the link.</p>
<footer>
  <p>${esc(data.site.brand)}. Every video here is a direct file link, so it plays in your own video player too, and the download link saves the file.</p>
</footer>
</main>
<script>
(function () {
  var pageUrl = function (id) {
    var u = new URL(window.location.href);
    u.hash = id;
    return u.toString();
  };
  var say = function (article, text) {
    var s = article.querySelector('.status');
    if (s) { s.textContent = text; }
  };
  var copy = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  };
  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      ok ? resolve() : reject(new Error('copy failed'));
    });
  }
  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest('[data-share],[data-copy]');
    if (!btn) return;
    var article = btn.closest('.episode');
    var id = btn.getAttribute('data-share') || btn.getAttribute('data-copy');
    var url = pageUrl(id);
    var title = btn.getAttribute('data-title') || document.title;
    if (btn.hasAttribute('data-copy')) {
      copy(url).then(function () { say(article, 'Link copied: ' + url); })
                .catch(function () { say(article, 'Could not copy. The link is ' + url); });
      return;
    }
    if (navigator.share) {
      navigator.share({ title: title, text: title, url: url })
        .then(function () { say(article, 'Shared.'); })
        .catch(function (err) {
          if (err && err.name === 'AbortError') { say(article, 'Share cancelled.'); return; }
          copy(url).then(function () { say(article, 'Sharing is not available, so the link was copied instead: ' + url); })
                    .catch(function () { say(article, 'Sharing is not available. The link is ' + url); });
        });
    } else {
      copy(url).then(function () { say(article, 'Sharing is not available in this browser, so the link was copied: ' + url); })
                .catch(function () { say(article, 'Sharing is not available. The link is ' + url); });
    }
  });
})();
</script>
</body>
</html>
`;

if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'index.html'), html);
writeFileSync(join(OUT, 'episodes.json'), JSON.stringify(data, null, 2) + '\n');
console.log(`built ${OUT}/index.html - ${count} episode(s), media base: ${MEDIA_BASE || '(relative)'}`);
