// Final GitHub cleanup: delete ALL artifacts, ALL old workflow runs, ALL old releases
// and tags — then the owner can force-push the clean history. Machine creds only.
const { spawn } = require('child_process');
const git = spawn('git', ['credential', 'fill']);
let out = '';
git.stdout.on('data', (d) => { out += d; });
git.stdin.write('url=https://github.com\n\n');
git.stdin.end();
git.on('close', async () => {
  const tok = out.split(/\r?\n/).find((l) => l.startsWith('password=')).slice(9);
  const H = { 'User-Agent': 'HABZAP', Authorization: 'Bearer ' + tok };
  const api = (p, m = 'GET') => new Promise((res) => {
    const r = require('https').request({ host: 'api.github.com', path: p, method: m, headers: H }, (rs) => {
      const c = []; rs.on('data', (d) => c.push(d));
      rs.on('end', () => {
        const body = Buffer.concat(c).toString();
        let j = null; try { j = JSON.parse(body); } catch { /* empty */ }
        res({ status: rs.statusCode, j, headers: rs.headers });
      });
    }).on('error', () => res({ status: 0 }));
    r.end();
  });

  // 1) delete all artifacts
  let page = 1, delArt = 0;
  for (;;) {
    const { j: arts } = await api(`/repos/HABEICM/HABZAP/actions/artifacts?per_page=100&page=${page}`);
    if (!arts || !arts.artifacts || !arts.artifacts.length) break;
    for (const a of arts.artifacts) { console.log('artifact', a.id, a.name, '->', await api(`/repos/HABEICM/HABZAP/actions/artifacts/${a.id}`, 'DELETE').then(r => r.status)); delArt++; }
    if (arts.artifacts.length < 100) break;
    page++;
  }
  console.log('artifacts deleted:', delArt);

  // 2) delete all workflow runs
  const { j: runs } = await api('/repos/HABEICM/HABZAP/actions/runs?per_page=100');
  let delRuns = 0;
  for (const r of (runs.workflow_runs || [])) {
    console.log('run', r.id, r.name, '->', await api(`/repos/HABEICM/HABZAP/actions/runs/${r.id}`, 'DELETE').then(x => x.status));
    delRuns++;
  }
  console.log('workflow runs deleted:', delRuns);

  // 3) list releases for deletion
  const rels = await api('/repos/HABEICM/HABZAP/releases?per_page=100');
  for (const x of (rels.j || [])) console.log('release:', x.id, x.tag_name);

  // 4) list tags for deletion
  const tags = await api('/repos/HABEICM/HABZAP/tags?per_page=100');
  console.log('tags:', ((tags.j || []).map(t => t.name)).join(', '));
  process.exit(0);
});