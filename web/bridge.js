"use strict";
// The link page's stand-in for the Windows app's link to Kryptex. It answers the same calls (see desktop/main.js), so
// the shared screens work unchanged, but everything comes from the numbers a PC sent to this link. There is no
// sign-in here and no way to reach Kryptex: the page only reads what the PC shared.
(() => {
  const ID = /^[A-Za-z0-9_-]{22}$/, LOCAL = "rigStatsLink", ME = "account|me";
  const PUSHED = ["daily", "quarters", "minutes", "since", "seenAt", "history", "readAt"];
  const STALE = 5 * 60000, EVERY = 15000;
  let id = location.hash.slice(1);
  try { if (!ID.test(id)) id = localStorage.getItem(LOCAL + ":id") || ""; else localStorage.setItem(LOCAL + ":id", id); } catch { /* not kept */ }
  if (!ID.test(id)) id = "";

  // ---- This phone's own settings (theme, Studio, Market), kept on the phone. Rig history comes from the PC.
  let mine = {}; try { mine = JSON.parse(localStorage.getItem(LOCAL) || "{}") || {}; } catch { mine = {}; }
  const keep = () => { try { localStorage.setItem(LOCAL, JSON.stringify(mine)); } catch { /* kept for this visit only */ } };

  // ---- The link
  let got = null, state = id ? "loading" : "none", lastT = 0, cachedName = "";
  try { cachedName = localStorage.getItem(LOCAL + ":name:" + id) || ""; } catch { /* none */ }
  const waiters = [], signed = [];
  async function pull() {
    if (!id) return;
    let r; try { r = await fetch("/api/link/" + id, { cache: "no-store" }); } catch { if (state === "loading") state = "offline"; return done(); }
    if (r.status === 404) { const was = state; state = "gone"; got = null; if (was !== "gone") banner(); return done(); }
    if (!r.ok) { if (state === "loading") state = "offline"; return done(); }
    let d; try { d = await r.json(); } catch { return done(); }
    const fresh = d.t !== lastT, before = state; got = d; lastT = d.t; state = "ok";
    name(d.name);
    if (fresh && before === "ok") globalThis.chrome?.storage?.local.set({ daily: 0 }); // Tell Graphs and streaks there's new history.
    if (before !== "ok" && before !== "loading") signed.forEach(f => f()); // Back from waiting: draw everything again.
    banner(); done();
  }
  function done() { while (waiters.length) waiters.shift()(); }
  const ready = () => state === "loading" ? new Promise(r => waiters.push(r)) : Promise.resolve();
  setInterval(() => { if (!document.hidden) pull(); }, EVERY);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
  pull();

  function name(n) {
    if (!n) return; try { localStorage.setItem(LOCAL + ":name:" + id, n); } catch { /* not kept */ }
    if (globalThis.RIG_CONFIG) globalThis.RIG_CONFIG.teamName = n;
    const h = document.getElementById("team"); if (h && h.firstChild?.nodeType === 3 && h.firstChild.textContent !== n) { h.firstChild.textContent = n; document.title = n; }
  }
  // "View only" tag and the note shown when the PC has gone quiet.
  function banner() {
    const h = document.getElementById("team"), host = document.getElementById("rigsview"); if (!h || !host) return;
    if (!h.querySelector(".viewonly")) { if (!h.firstChild || h.firstChild.nodeType !== 3) h.prepend(document.createTextNode(h.textContent)); h.append(" ", Object.assign(document.createElement("span"), { className: "viewonly", textContent: "View only" })); }
    let w = document.getElementById("waiting");
    const quiet = state === "ok" && Date.now() - got.t > STALE;
    if (!quiet) { w?.remove(); return; }
    if (!w) { w = document.createElement("div"); w.id = "waiting"; w.append(document.createElement("b"), document.createElement("span")); w.lastChild.className = "muted"; host.prepend(w); }
    const pc = got.name && got.name !== "Rig Stats" ? got.name.replace(/'s rigs$/i, "") + "'s PC" : "the PC";
    w.firstChild.textContent = "Waiting for " + pc;
    w.lastChild.textContent = `It hasn't sent anything for ${ago(got.t)}, so it may be off or Rig Stats is closed. These are the last numbers it sent. This page updates by itself when it's back.`;
  }
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? m + (m === 1 ? " minute" : " minutes") : Math.round(m / 60) + (Math.round(m / 60) === 1 ? " hour" : " hours"); };
  setInterval(banner, 20000);

  const copy = o => JSON.parse(JSON.stringify(o));
  const fail = () => state === "none" ? { title: "Open the full link", error: "This page needs the whole link from the PC. Ask whoever runs the rigs to send it again", gone: true }
    : state === "gone" ? { title: "This link doesn't work anymore", error: "The PC that shared it made a new link or stopped sharing. Ask whoever sent it for the new link", gone: true }
    : state === "offline" ? { error: "Couldn't reach the link. Check this phone's internet connection" }
    : null;

  globalThis.desktop = {
    phone: true, web: true, config: cachedName ? { teamName: cachedName } : {},
    async load() {
      const out = { ...mine };
      if (got) for (const k of PUSHED) if (got[k] !== undefined) out[k] = { [ME]: got[k] };
      if (got?.meta?.sign) out.sign = got.meta.sign;
      return copy(out);
    },
    async save(o) { if (!o || typeof o !== "object") return; for (const [k, v] of Object.entries(o)) if (!PUSHED.includes(k) && k !== "poke" && k !== "pageRigs") mine[k] = copy(v); keep(); },
    async account() {
      await ready(); const f = fail(); if (f) return f;
      if (!got.rows.length) return { error: "The PC hasn't sent any rigs yet. They show here a minute after sharing is turned on" };
      return copy({ rows: got.rows, meta: got.meta, pool: [] });
    },
    async live() { return state === "ok" && Date.now() - got.t < STALE ? copy({ rows: got.rows, meta: got.meta, changed: got.t }) : null; },
    async balance() { await ready(); return got?.balance?.btc ? copy(got.balance) : { error: "No balance shared" }; },
    async report() { return ""; },
    async miningUser() { return { error: "Not shared" }; },
    async signIn() {}, async signOut() {}, focus() {},
    onSignedIn(f) { signed.push(f); },
    // Public coin prices and pool numbers, fetched through the link's server from the same short list the app uses.
    async get(u) {
      try { const r = await fetch("/api/get?u=" + encodeURIComponent(u), { cache: "no-store" }); return { status: r.status, url: u, body: await r.text() }; }
      catch { return { failed: true }; }
    },
  };
  addEventListener("DOMContentLoaded", () => {
    document.body.classList.add("web"); banner();
    // This page lives on a workers.dev address with "kryptex" in it, so say plainly whose it isn't.
    const note = document.createElement("p"); note.className = "muted unofficial"; note.textContent = "Rig Stats is unofficial and isn't made by Kryptex. This page only shows numbers a PC shared, and never asks for a Kryptex sign-in.";
    document.querySelector(".wrap")?.append(note);
  });
})();
