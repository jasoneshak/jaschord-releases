// JasChord reviews Worker (Cloudflare, free). KV binding: REVIEWS. Secret: ADMIN_KEY.
const ORIGINS = ['https://jaschord.com', 'https://www.jaschord.com'];
const cors = (req) => {
  const o = req.headers.get('Origin') || '';
  return { 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0], 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
};
const J = (req, o, s = 200, extra = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', ...cors(req), ...extra } });
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
const eq = (a, b) => { a = String(a || ''); b = String(b || ''); if (!b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

async function list(env, prefix) {
  const out = []; let cursor;
  do {
    const r = await env.REVIEWS.list({ prefix, cursor, limit: 200 });
    for (const k of r.keys) { const v = await env.REVIEWS.get(k.name, 'json'); if (v) out.push({ id: k.name.slice(prefix.length), ...v }); }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out;
}

const ADMIN_HTML = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>JasChord reviews</title>
<style>body{font:16px system-ui;background:#f5f3ec;color:#10222c;margin:0;padding:16px;max-width:680px;margin:auto}.c{background:#fff;border:1px solid #ddd;border-radius:14px;padding:14px;margin:12px 0}
.m{color:#667;font-size:13px}button{font:600 15px system-ui;border:0;border-radius:10px;padding:10px 16px;margin:8px 8px 0 0}.ok{background:#17a673;color:#fff}.no{background:#d9534f;color:#fff}.u{background:#e8e6dc}h2{margin:22px 0 4px}</style>
<h1>JasChord reviews</h1><div id=app>Loading…</div>
<script>
var K=new URLSearchParams(location.search).get('key')||localStorage.jck||'';if(K)localStorage.jck=K;
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function card(r,st){return '<div class=c><div><b>'+esc(r.name)+'</b> <span class=m>'+esc(r.role||'')+' · '+(r.rating?'★'.repeat(r.rating):'')+' · '+esc(r.lang)+'</span></div><p>'+esc(r.text)+'</p><div class=m>'+esc(r.email||'')+' · '+new Date(r.ts).toLocaleString()+'</div>'+
 (st=='p'?'<button class=ok onclick="act(\\''+r.id+'\\',\\'approve\\')">Publish</button><button class=no onclick="act(\\''+r.id+'\\',\\'reject\\')">Reject</button>':'<button class=u onclick="act(\\''+r.id+'\\',\\'unpublish\\')">Unpublish</button>')+'</div>'}
async function load(){var r=await fetch('/admin/data?key='+encodeURIComponent(K));if(!r.ok){app.textContent='Wrong or missing key.';return}var d=await r.json();
 app.innerHTML='<h2>Waiting ('+d.pending.length+')</h2>'+(d.pending.map(function(x){return card(x,'p')}).join('')||'<p class=m>Nothing waiting.</p>')+'<h2>Published ('+d.approved.length+')</h2>'+(d.approved.map(function(x){return card(x,'a')}).join('')||'<p class=m>None yet.</p>')}
async function act(id,a){await fetch('/admin/act?key='+encodeURIComponent(K),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:id,action:a})});load()}
load();
</script>`;

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    try {
      if (req.method === 'GET' && p === '/health') return J(req, { ok: true });

      if (req.method === 'GET' && p === '/reviews') {
        const a = (await list(env, 'a:')).sort((x, y) => y.ts - x.ts).slice(0, 60).map(({ name, role, rating, text, lang, ts }) => ({ name, role, rating, text, lang, ts }));
        return J(req, { reviews: a }, 200, { 'Cache-Control': 'public, max-age=120' });
      }

      if (req.method === 'POST' && p === '/submit') {
        const b = await req.json().catch(() => null);
        if (!b || b.hp) return J(req, { ok: true });               // honeypot: pretend success
        const name = clean(b.name, 60), text = clean(b.text, 900);
        if (!name || text.length < 10 || !b.agree) return J(req, { ok: false, error: 'invalid' }, 400);
        const ip = req.headers.get('CF-Connecting-IP') || 'x', day = new Date().toISOString().slice(0, 10);
        const rk = 'rl:' + (await sha(ip + day)), n = parseInt((await env.REVIEWS.get(rk)) || '0', 10);
        if (n >= 3) return J(req, { ok: false, error: 'limit' }, 429);
        await env.REVIEWS.put(rk, String(n + 1), { expirationTtl: 90000 });
        const rating = Math.min(5, Math.max(0, parseInt(b.rating, 10) || 0));
        const id = Date.now().toString(36) + crypto.randomUUID().slice(0, 6);
        await env.REVIEWS.put('p:' + id, JSON.stringify({ name, role: clean(b.role, 80), rating, text, lang: b.lang === 'ar' ? 'ar' : 'en', email: clean(b.email, 120), ts: Date.now() }));
        return J(req, { ok: true });
      }

      if (p.startsWith('/admin')) {
        if (p === '/admin' && req.method === 'GET') return new Response(ADMIN_HTML, { headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
        if (!eq(url.searchParams.get('key'), env.ADMIN_KEY)) return J(req, { error: 'auth' }, 401);
        if (p === '/admin/data' && req.method === 'GET') {
          const [pending, approved] = await Promise.all([list(env, 'p:'), list(env, 'a:')]);
          return J(req, { pending: pending.sort((x, y) => y.ts - x.ts), approved: approved.sort((x, y) => y.ts - x.ts) }, 200, { 'Cache-Control': 'no-store' });
        }
        if (p === '/admin/act' && req.method === 'POST') {
          const { id, action } = await req.json(); if (!/^[a-z0-9]+$/.test(id || '')) return J(req, { error: 'id' }, 400);
          if (action === 'approve') { const v = await env.REVIEWS.get('p:' + id); if (v) { await env.REVIEWS.put('a:' + id, v); await env.REVIEWS.delete('p:' + id); } }
          else if (action === 'reject') await env.REVIEWS.delete('p:' + id);
          else if (action === 'unpublish') { const v = await env.REVIEWS.get('a:' + id); if (v) { await env.REVIEWS.put('p:' + id, v); await env.REVIEWS.delete('a:' + id); } }
          else return J(req, { error: 'action' }, 400);
          return J(req, { ok: true });
        }
      }
      return J(req, { error: 'not found' }, 404);
    } catch (e) { return J(req, { error: 'server' }, 500); }
  },
};
