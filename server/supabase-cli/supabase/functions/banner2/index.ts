import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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
});