import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const TOKEN = readFileSync('/home/sandbox/.vault/vercel-token-blind-tech-hub-team-92c496/password', 'utf8').trim();
const TEAM = 'team_PoalyLVf7bGhP4Z3unSWSVKM';
const NAME = process.argv[2] || 'blindtechhub-vlog';
const DIR = process.argv[3] || 'site';

function walk(dir, base = dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p, base));
    else out.push(relative(base, p));
  }
  return out;
}
const SKIP = /^(videos\/|\.git\/|node_modules\/|dist\/)/;
const BIN = /\.(jpg|jpeg|png|ico|webp)$/i;
const files = walk(DIR).filter((f) => !SKIP.test(f) && /\.(html|json|txt|css|js|svg|png|jpg|jpeg|webp|ico|xml)$/i.test(f))
  .map((f) => BIN.test(f)
    ? { file: f, data: readFileSync(join(DIR, f)).toString('base64'), encoding: 'base64' }
    : { file: f, data: readFileSync(join(DIR, f), 'utf8') });
console.log('uploading', files.map(f => f.file).join(', '));

const res = await fetch(`https://api.vercel.com/v13/deployments?teamId=${TEAM}&forceNew=1`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: NAME,
    files,
    projectSettings: { framework: null, buildCommand: null, outputDirectory: null, installCommand: null },
    target: 'production',
  }),
});
const body = await res.json();
if (!res.ok) { console.error('FAILED', res.status, JSON.stringify(body).slice(0, 800)); process.exit(1); }
console.log(JSON.stringify({ id: body.id, url: body.url, aliases: body.alias, readyState: body.readyState, projectId: body.projectId }, null, 1));
