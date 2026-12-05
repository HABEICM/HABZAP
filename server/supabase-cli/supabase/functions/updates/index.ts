// Edge Function: centralized version checks with 15-min global cache.
// Clients call this instead of hammering api.github.com (60 req/hr per IP limit).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const REPOS = {
  habzap: 'HABEICM/HABZAP',
  zapret: 'Flowseal/zapret-discord-youtube',
  tgws: 'Flowseal/tg-ws-proxy',
};
const FRESH_MS = 15 * 60 * 1000;

const pickAsset = (key, assets) => {
  const list = assets || [];
  if (key === 'zapret') return list.find((a) => /\.zip$/i.test(a.name) && !/win7|32bit|arm/i.test(a.name)) || null;
  if (key === 'tgws') return list.find((a) => a.name === 'TgWsProxy_windows.exe') || list.find((a) => /TgWsProxy.*\.exe$/i.test(a.name)) || null;
  return list.find((a) => /Setup.*\.exe$/i.test(a.name)) || list.find((a) => /\.exe$/i.test(a.name)) || null;
};

Deno.serve(async (req) => {
  try {
    const sb = createClient(Deno.env.get('SB_URL')!, Deno.env.get('SB_SERVICE_KEY')!);
    const out: Record<string, unknown> = {};
    let stale = false;

    for (const [key, repo] of Object.entries(REPOS)) {
      const cache = await sb.schema('public').from('releases_cache').select('payload, github_status, updated_at').eq('key', key).maybeSingle();
      const age = cache?.data?.updated_at ? Date.now() - new Date(cache.data.updated_at).getTime() : Infinity;
      if (cache?.data && age < FRESH_MS) {
        out[key] = { ...(cache.data.payload as Record<string, unknown>), cachedAt: cache.data.updated_at, fromCache: true };
        if ((cache.data.github_status ?? 0) !== 200) stale = true;
        continue;
      }
      // cache stale or missing → fetch from GitHub
      let payload: Record<string, unknown>;
      let ghStatus = 0;
      try {
        const r = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { 'User-Agent': 'HABZAP-Backend (+https://github.com/HABEICM/HABZAP)', Accept: 'application/vnd.github+json' } });
        ghStatus = r.status;
        if (r.status === 200) {
          const rel = await r.json();
          payload = {
            tag: rel.tag_name, latest: String(rel.tag_name || '').replace(/^v/, ''),
            url: rel.html_url, publishedAt: rel.published_at,
            notes: rel.body ? String(rel.body).slice(0, 4000) : '',
            assets: (rel.assets || []).map((a: Record<string, unknown>) => ({ name: a.name, url: a.browser_download_url, size: a.size, digest: a.digest || null })),
          };
        } else if (cache?.data) {
          payload = { ...(cache.data.payload as Record<string, unknown>), note: `GitHub API: HTTP ${r.status} — показаны последние известные данные` };
          stale = true;
        } else {
          payload = { error: `GitHub API: HTTP ${r.status}${r.status === 403 || r.status === 429 ? ' (лимит запросов исчерпан — попробуйте позже)' : ''}`, httpStatus: r.status };
          stale = true;
        }
      } catch (e) {
        if (cache?.data) { payload = { ...(cache.data.payload as Record<string, unknown>), note: 'Сеть недоступна — показаны последние известные данные' }; stale = true; }
        else { payload = { error: 'Сеть недоступна: ' + (e instanceof Error ? e.message : String(e)) }; stale = true; }
      }
      await sb.schema('public').from('releases_cache').upsert({ key, payload, github_status: ghStatus, updated_at: new Date().toISOString() });
      out[key] = { ...payload, cachedAt: new Date().toISOString(), fromCache: false };
    }

    return new Response(JSON.stringify({ ok: !stale, sources: out }), {
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), { status: 500, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } });
  }
});