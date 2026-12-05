// Edge Function: serve banner bytes from banner_files (public read).
// Deploy: SUPABASE_ACCESS_TOKEN=<token> npx supabase functions deploy banner --project-ref hhqoebmchqmmjkwbvfsb --no-verify-jwt
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CT: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  webp: 'image/webp', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm',
};

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const m = url.pathname.match(/\/banner\/([a-z0-9_.-]+)$/i);
  if (!m) return new Response('not found', { status: 404 });
  const name = m[1];
  const ext = (name.split('.').pop() || '').toLowerCase();
  const sb = createClient(Deno.env.get('SB_URL')!, Deno.env.get('SB_SERVICE_KEY')!);
  const { data, error } = await sb.schema('public').from('banner_files').select('data, format').eq('name', name).maybeSingle();
  if (error || !data) return new Response('not found', { status: 404 });
  const bytes = Uint8Array.from(atob(data.data), (c) => c.charCodeAt(0));
  return new Response(bytes, {
    headers: { 'Content-Type': CT[ext] || 'application/octet-stream', 'Cache-Control': 'public, max-age=600', 'X-Content-Type-Options': 'nosniff' },
  });
});