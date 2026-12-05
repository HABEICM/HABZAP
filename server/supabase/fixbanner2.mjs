// Update banner2 function with deep diagnostics, deploy, test.
import fs from 'node:fs';
const dir = 'C:/Users/habeicm/Desktop/HABZAPRETOW/server/supabase-cli/supabase/functions/banner2';
const code = `import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    const segs = url.pathname.split('/').filter(Boolean);
    const name = segs[segs.length - 1];
    if (!name || !name.includes('.')) return new Response('bad name: ' + url.pathname, { status: 404 });
    const sbUrl = Deno.env.get('SB_URL');
    const key = Deno.env.get('SB_SERVICE_KEY');
    if (!sbUrl || !key) return new Response('secrets missing', { status: 500 });
    const sb = createClient(sbUrl, key);
    const q = await sb.schema('public').from('banner_files').select('data, format').eq('name', name).maybeSingle();
    if (q.error) return new Response('db error: ' + q.error.message, { status: 500 });
    if (!q.data) {
      const cnt = await sb.schema('public').from('banner_files').select('name', { count: 'exact', head: true });
      return new Response('row not found: ' + name + ' | total_rows=' + (cnt.count ?? '?') + ' | err=' + (cnt.error?.message || 'none'), { status: 404 });
    }
    const ext = (name.split('.').pop() || '').toLowerCase();
    const CT = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm' };
    const bytes = Uint8Array.from(atob(q.data.data), (c) => c.charCodeAt(0));
    return new Response(bytes, { headers: { 'Content-Type': CT[ext] || 'application/octet-stream', 'Cache-Control': 'public, max-age=600' } });
  } catch (e) {
    return new Response('fn error: ' + (e.message || String(e)), { status: 500 });
  }
});`;
fs.writeFileSync(dir + '/index.ts', code);
console.log('banner2 code updated');
const { execSync } = await import('node:child_process');
execSync('npx --yes supabase@latest functions deploy banner2 --project-ref hhqoebmchqmmjkwbvfsb --no-verify-jwt --yes', { cwd: 'C:/Users/habeicm/Desktop/HABZAPRETOW/server/supabase-cli', env: { ...process.env, SUPABASE_ACCESS_TOKEN: 'process.env.SUPABASE_ACCESS_TOKEN || ''' }, stdio: 'pipe' });
console.log('deployed');
await new Promise((r) => setTimeout(r, 10000));
const r = await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/functions/v1/banner2/b_1796505576_fcd2f1df.png');
console.log('retest:', r.status, r.headers.get('content-type'), '|', (await r.text()).slice(0, 160));