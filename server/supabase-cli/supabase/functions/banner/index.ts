import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    const m = url.pathname.match(/\/banner\/.*\/([^\/?]+)$/i) || url.pathname.match(/\/banner\/([^\/?]+)$/i);
    if (!m) return new Response('bad path: ' + url.pathname, { status: 404 });
    const name = m[1];
    const sbUrl = Deno.env.get('SB_URL');
    const key = Deno.env.get('SB_SERVICE_KEY');
    if (!sbUrl || !key) return new Response('secrets missing: ' + JSON.stringify({ hasUrl: !!sbUrl, hasKey: !!key }), { status: 500 });
    const sb = createClient(sbUrl, key);
    const { data, error } = await sb.schema('public').from('banner_files').select('data, format').eq('name', name).maybeSingle();
    if (error) return new Response('db error: ' + error.message, { status: 500 });
    if (!data) return new Response('row not found: ' + name, { status: 404 });
    const ext = (name.split('.').pop() || '').toLowerCase();
    const CT: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm' };
    const bytes = Uint8Array.from(atob(data.data), (c) => c.charCodeAt(0));
    return new Response(bytes, { headers: { 'Content-Type': CT[ext] || 'application/octet-stream', 'Cache-Control': 'public, max-age=600' } });
  } catch (e) {
    return new Response('fn error: ' + (e.message || String(e)), { status: 500 });
  }
});