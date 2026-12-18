// Rig Stats share server: the Windows app sends finished rig numbers to a private link, and phones read them.
// It never sees a Kryptex sign-in, and it can't reach Kryptex: phones only get what the PC sent.
//
//   PUT    /api/link/<id>   the PC sends its numbers (needs the link's secret key)
//   DELETE /api/link/<id>   the PC stops the link (needs the key)
//   GET    /api/link/<id>   a phone reads the numbers
//   GET    /api/get?u=...   public coin prices and pool numbers for the Market and Graphs tabs, from a short fixed list
// Everything else is the phone page itself (the www folder).
import { DurableObject } from "cloudflare:workers";

const ID = /^[A-Za-z0-9_-]{22}$/, KEY = /^[A-Za-z0-9_-]{43}$/;
const MAX_BODY = 1_500_000, EVERY = 20_000, FORGET = 30 * 864e5, NEW_PER_DAY = 20;
// Public addresses the phone page may ask about: Kryptex Pool and three exchanges' 1-minute price candles.
const POOL = "https://pool.kryptex.com", MINUTES = [["https://api.binance.com", "/api/v3/klines"], ["https://api.kraken.com", "/0/public/OHLC"], ["https://api.gateio.ws", "/api/v4/spot/candlesticks"]];
const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra } });
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

// ---- Only rig numbers are kept. Anything else in what the PC sent is dropped.
const str = (v, n = 80) => typeof v === "string" ? v.slice(0, n) : null;
const nr = v => typeof v === "number" && Number.isFinite(v) ? v : null;
const bool = v => typeof v === "boolean" ? v : null;
const ROW = { worker: str, coin: v => str(v, 12), scheme: v => str(v, 12), flag: bool, hashrate: nr, h24: nr, valid: nr, stale: nr, invalid: nr, last_share: v => nr(v) ?? str(v, 40), agent: v => str(v, 60), region: v => str(v, 12), daily: nr, monthly: nr, temp: nr, watts: nr, calc: bool, pool: bool, sign: v => str(v, 4) };
const row = r => r && typeof r === "object" ? Object.fromEntries(Object.entries(ROW).map(([k, f]) => [k, f(r[k])]).filter(([, v]) => v !== null)) : null;
const numbers = (v, depth = 0) => {
  // History tables: { rig: { key: [numbers] } }, nested no deeper than that.
  if (Array.isArray(v)) return v.slice(0, 12).map(x => nr(x));
  if (!v || typeof v !== "object" || depth > 2) return nr(v);
  const out = {}; let n = 0;
  for (const [k, x] of Object.entries(v)) { if (++n > 5000) break; const kk = String(k).slice(0, 80), y = numbers(x, depth + 1); if (y !== null) out[kk] = y; }
  return out;
};
function clean(d) {
  if (!d || typeof d !== "object") return null;
  const rows = (Array.isArray(d.rows) ? d.rows : []).slice(0, 500).map(row).filter(r => r && r.worker);
  const m = d.meta && typeof d.meta === "object" ? d.meta : {};
  const meta = { sign: str(m.sign, 4) || "", watts: nr(m.watts), monthly: nr(m.monthly), daily: nr(m.daily), online: nr(m.online), total: nr(m.total),
    hash: Array.isArray(m.hash) ? m.hash.slice(0, 8).map(h => Array.isArray(h) ? [str(h[0], 12) || "", nr(h[1])] : null).filter(Boolean) : [] };
  const b = d.balance && typeof d.balance === "object" ? { btc: str(d.balance.btc, 24), fiat: str(d.balance.fiat, 24) } : null;
  const keep = {}; for (const k of ["daily", "quarters", "minutes", "seenAt"]) if (d[k] && typeof d[k] === "object") keep[k] = numbers(d[k]);
  return { rows, meta, balance: b, ...keep, since: nr(d.since), history: Array.isArray(d.history) ? d.history.slice(-3000).map(p => Array.isArray(p) ? p.slice(0, 3).map(nr) : null).filter(Boolean) : [], name: str(d.name, 40) || "Rig Stats" };
}

export class Link extends DurableObject {
  async fetch(req) {
    const url = new URL(req.url), s = this.ctx.storage;
    if (req.method === "GET") {
      const v = await s.get("v");
      return v ? new Response(v, { headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" } }) : json({ gone: true }, 404);
    }
    const key = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
    if (!KEY.test(key)) return json({ error: "No key" }, 401);
    const hash = await sha(key), owner = await s.get("owner");
    if (owner && !same(owner, hash)) return json({ error: "Wrong key" }, 403);
    if (req.method === "DELETE") { await s.deleteAll(); await s.deleteAlarm(); return json({ ok: true }); }
    if (req.method !== "PUT") return json({ error: "Not allowed" }, 405);
    const last = (await s.get("at")) || 0;
    if (Date.now() - last < EVERY) return json({ error: "Too often" }, 429);
    if (!owner && url.searchParams.get("new") !== "1") return json({ gone: true }, 404); // A stopped link isn't brought back by an old PC.
    let d; try { d = clean(JSON.parse(await req.text())); } catch { d = null; }
    if (!d) return json({ error: "Unreadable" }, 400);
    const v = JSON.stringify({ ...d, t: Date.now() });
    await s.put({ owner: hash, at: Date.now(), v }); await s.setAlarm(Date.now() + FORGET);
    return json({ ok: true, t: Date.now() });
  }
  // Nothing sent for 30 days: forget the link.
  async alarm() { await this.ctx.storage.deleteAll(); }
}
// Counts new links per network address per day, so the server can't be filled up by one person.
export class Gate extends DurableObject {
  async fetch(req) {
    const ip = new URL(req.url).searchParams.get("ip") || "?", day = new Date().toISOString().slice(0, 10), k = day + "|" + ip, n = (await this.ctx.storage.get(k)) || 0;
    if (n >= NEW_PER_DAY) return json({ ok: false });
    await this.ctx.storage.put(k, n + 1);
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 2 * 864e5);
    return json({ ok: true });
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    if (p.startsWith("/api/link/")) {
      const id = p.slice(10);
      if (!ID.test(id)) return json({ error: "Not found" }, 404);
      if (!["GET", "PUT", "DELETE"].includes(req.method)) return json({ error: "Not allowed" }, 405);
      if (req.method === "PUT" && +(req.headers.get("content-length") || 0) > MAX_BODY) return json({ error: "Too big" }, 413);
      if (req.method === "PUT" && url.searchParams.get("new") === "1") {
        const g = await env.GATE.get(env.GATE.idFromName("all")).fetch("https://gate/?ip=" + encodeURIComponent(req.headers.get("cf-connecting-ip") || "?"));
        if (!(await g.json()).ok) return json({ error: "Too many new links today" }, 429);
      }
      return env.LINK.get(env.LINK.idFromName(id)).fetch(req);
    }
    if (p === "/api/get" && req.method === "GET") {
      let u; try { u = new URL(url.searchParams.get("u") || ""); } catch { return json({ error: "Not allowed" }, 400); }
      const ok = (u.origin === POOL || MINUTES.some(([o, q]) => u.origin === o && u.pathname === q)) && !u.username && !u.password;
      if (!ok) return json({ error: "Not allowed" }, 403);
      const cache = caches.default, ck = new Request(u.href), hit = await cache.match(ck);
      if (hit) return hit;
      let r; try { r = await fetch(u.href, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15000) }); } catch { return json({ failed: true }, 502); }
      const out = new Response(r.body, { status: r.status, headers: { "content-type": r.headers.get("content-type") || "application/json", "cache-control": "public, max-age=30", "x-content-type-options": "nosniff" } });
      if (r.ok) await cache.put(ck, out.clone());
      return out;
    }
    if (p.startsWith("/api/")) return json({ error: "Not found" }, 404);
    return env.ASSETS.fetch(req);
  },
};
