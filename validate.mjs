const SITE = process.argv[2] || 'https://blindtechhub-vlog.vercel.app';
const home = await (await fetch(SITE + '/')).text();
const pages = [...home.matchAll(/href="\/episodes\/([^"]+)"/g)].map((m) => m[1]);
const uniq = [...new Set(pages)];
let bad = 0;
const isoDate = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2}|Z)$/;
const isoDur = /^PT(\d+H)?(\d+M)?(\d+(\.\d+)?S)?$/;
for (const p of uniq) {
  const url = `${SITE}/episodes/${p}`;
  const html = await (await fetch(url)).text();
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  const problems = [];
  if (!m) { console.log(`FAIL ${p}: no JSON-LD`); bad++; continue; }
  let ld;
  try { ld = JSON.parse(m[1].replace(/\\u003c/g, '<')); } catch (e) { console.log(`FAIL ${p}: JSON does not parse`); bad++; continue; }
  for (const k of ['name', 'thumbnailUrl', 'uploadDate']) if (!ld[k]) problems.push(`missing required ${k}`);
  if (ld['@type'] !== 'VideoObject') problems.push('@type is not VideoObject');
  if (ld['@context'] !== 'https://schema.org') problems.push('@context is not https://schema.org');
  if (!ld.contentUrl && !ld.embedUrl) problems.push('needs contentUrl or embedUrl');
  if (!ld.description) problems.push('missing description');
  if (!ld.duration) problems.push('missing duration');
  if (ld.uploadDate && !isoDate.test(ld.uploadDate)) problems.push(`uploadDate not ISO 8601 with timezone: ${ld.uploadDate}`);
  if (ld.duration && !isoDur.test(ld.duration)) problems.push(`duration not ISO 8601: ${ld.duration}`);
  for (const k of ['contentUrl', 'embedUrl', 'url']) if (ld[k] && !/^https:\/\//.test(ld[k])) problems.push(`${k} is not absolute https`);
  const canon = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  if (canon && ld.url && canon !== ld.url) problems.push('url does not match canonical');
  const thumbs = Array.isArray(ld.thumbnailUrl) ? ld.thumbnailUrl : ld.thumbnailUrl ? [ld.thumbnailUrl] : [];
  for (const t of thumbs) {
    const r = await fetch(t, { method: 'HEAD' });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok) problems.push(`thumbnail ${t} -> ${r.status}`);
    else if (!ct.startsWith('image/')) problems.push(`thumbnail content-type ${ct}`);
  }
  if (ld.contentUrl) {
    const r = await fetch(ld.contentUrl, { method: 'HEAD' });
    const ct = r.headers.get('content-type') || '';
    const len = Number(r.headers.get('content-length') || 0);
    if (!r.ok) problems.push(`contentUrl -> ${r.status}`);
    else if (!ct.startsWith('video/')) problems.push(`contentUrl content-type ${ct}`);
    const declared = (html.match(/Download \(([\d.]+) MB\)/) || [])[1];
    if (len && declared && Math.abs(len / 1048576 - Number(declared)) > 1.5) problems.push(`contentUrl length ${len} does not match the page's ${declared} MB`);
  }
  const dur = (html.match(/\((\d+):(\d{2})\)/) || []);
  if (dur && ld.duration) {
    const secs = Number(dur[1]) * 60 + Number(dur[2]);
    const mm = ld.duration.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
    const iso = (Number(mm[1] || 0) * 3600) + (Number(mm[2] || 0) * 60) + Number(mm[3] || 0);
    if (Math.abs(iso - secs) > 1) problems.push(`duration ${ld.duration} does not match the page's ${dur[0]}`);
  }
  if (problems.length) { bad++; console.log(`FAIL ${p}\n  - ${problems.join('\n  - ')}`); }
  else console.log(`ok   ${p}  ${ld.uploadDate}  ${ld.duration}  ${ld.contentUrl.split('/').pop()}`);
}
console.log(`\n${uniq.length} pages checked, ${bad} with problems`);
process.exit(bad ? 1 : 0);
