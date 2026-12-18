"use strict";
// The phone app's link to Kryptex. It answers the same calls the Windows app answers (see desktop/main.js), so the
// shared screens work unchanged. It is a stat viewer: it signs in, reads the rig list, the balance and the mining
// username, and nothing else. There is no Mine tab and no way to reach the Kryptex dashboard.
//
// Kryptex pages are opened in an in-app browser that is never shown, except for Kryptex's own sign-in page, which
// closes as soon as the sign-in is accepted. The plugin allows one in-app browser at a time, so every use of it waits
// its turn.
(() => {
  const SITE = "https://www.kryptex.com", POOL = "https://pool.kryptex.com", HARDWARE = "/site/hardware", BALANCE = "/site/dashboard", PROFILE = "/site/profile";
  const READ = [HARDWARE, BALANCE, PROFILE];
  // Public 1-minute price candles for the Market chart: these exact addresses and nothing else.
  const MINUTES = [["https://api.binance.com", "/api/v3/klines"], ["https://api.kraken.com", "/0/public/OHLC"], ["https://api.gateio.ws", "/api/v4/spot/candlesticks"]];
  const clean = p => p.replace(/\/{2,}/g, "/").replace(/\/+$/, "") || "/";
  const isSignIn = p => !/(^|\/)(site|api)(\/|$)/i.test(p) && /(^|\/)(login|signin|sign-in|2fa|two-factor|otp|verify|verification|challenge)(\/|$)/i.test(p);
  const where = url => { try { const u = new URL(url); return { origin: u.origin, path: clean(decodeURIComponent(u.pathname)) }; } catch { return { origin: "", path: "" }; } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const tidy = o => JSON.parse(JSON.stringify(o));

  // ---- Saved readings and settings, kept on the phone
  const KEY = "rigStatsData"; let data = null;
  const load = () => { if (!data) { try { data = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { data = {}; } } return data; };
  const save = o => { if (!o || typeof o !== "object") return; Object.assign(load(), tidy(o)); try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* not kept this time */ } };

  const ready = new Promise(r => { if (globalThis.cordova?.InAppBrowser) r(); else document.addEventListener("deviceready", () => r(), { once: true }); });
  let chain = Promise.resolve();
  const turn = f => { const p = chain.then(() => ready).then(f); chain = p.catch(() => {}); return p; };
  // While the sign-in page is open, reads stop straight away instead of waiting their turn.
  let signing = false;
  let wipe = false; // After signing out, the next in-app browser starts with no cookies.
  const extra = () => wipe ? ",clearcache=yes,clearsessioncache=yes,cleardata=yes" : "";

  // ---- The hidden reader: one in-app browser, never shown, that may only load the three pages Rig Stats reads
  // (and Kryptex's sign-in page, which it lands on when the sign-in has run out).
  let reader = null, at = "", loadedAt = 0, done = null;
  function close() { if (reader) { try { reader.close(); } catch { /* already closed */ } } reader = null; at = ""; }
  function go(p) {
    return new Promise(resolve => {
      const url = SITE + p, timer = setTimeout(() => resolve(false), 30000);
      done = ok => { clearTimeout(timer); done = null; resolve(ok); };
      if (reader) { reader.executeScript({ code: `location.replace(${JSON.stringify(url)})` }); }
      else {
        reader = cordova.InAppBrowser.open(url, "_blank", "hidden=yes,location=no,toolbar=no,beforeload=get" + extra()); wipe = false;
        reader.addEventListener("beforeload", (e, load) => { const w = where(e.url); if (w.origin === SITE && (READ.includes(w.path) || isSignIn(w.path))) load(e.url); });
        reader.addEventListener("loadstop", e => { at = where(e.url).path; loadedAt = Date.now(); done?.(true); });
        reader.addEventListener("loaderror", () => done?.(false));
        reader.addEventListener("exit", () => { reader = null; at = ""; done?.(false); });
      }
    });
  }
  const html = () => new Promise(resolve => { if (!reader) return resolve(""); const t = setTimeout(() => resolve(""), 8000); reader.executeScript({ code: "document.documentElement.outerHTML" }, r => { clearTimeout(t); resolve(Array.isArray(r) ? String(r[0] || "") : ""); }); });
  // Open one of the three pages and return its HTML once it's ready.
  async function page(p) {
    if (signing) return { error: "Signing in" };
    if (at !== p || !reader) { if (!await go(p)) return { error: signing ? "Signing in" : "Could not reach Kryptex" }; }
    for (let i = 0; i < 20; i++) {
      if (signing || !reader) return { error: signing ? "Signing in" : "Could not reach Kryptex" };
      const h = await html();
      if (at !== p && isSignIn(at)) return { error: "Not signed in", open: true };
      // Kryptex's browser check runs by itself in the hidden browser. Give it a moment.
      if (h.includes("gorizontal-vertikal") || h.includes("__js_p_")) { await sleep(1000); continue; }
      if (/<input[^>]+type=["']?password/i.test(h) && !h.includes("workerDataset")) return { error: "Not signed in", open: true };
      if (h) return { html: h };
      await sleep(500);
    }
    return { error: "Kryptex wants to check your browser", open: true };
  }

  // ---- Reading the rigs, as the Windows app does
  let seen = { data: null, key: "", changed: 0, read: 0 }, pool = [], poolAt = 0;
  function look(h) {
    const found = h ? readComputers(h) : null;
    if (!found || !trusted(found)) return null;
    const key = JSON.stringify([found.rows.map(x => [x.worker, x.temp, x.watts, x.daily]), found.meta]), now = Date.now();
    seen = { data: tidy({ rows: found.rows, meta: found.meta }), key, changed: key === seen.key ? seen.changed : now, read: now }; return found;
  }
  const account = () => turn(async () => {
    if (seen.data && Date.now() - seen.read < 20000 && Date.now() - poolAt < 5 * 60000) return { ...seen.data, pool };
    const p = await page(HARDWARE); if (p.error) return p;
    pool = []; try { pool = tidy(parseHardware(p.html).map(normalize)); } catch { /* no pool list */ }
    let found = readComputers(p.html);
    // Names can appear before their readings, so wait until the number of running PCs settles.
    if (!trusted(found)) { let last = -1; found = null; for (let i = 0; i < 20; i++) { const f = look(await html()), running = f ? f.rows.filter(x => x.flag).length : -1; if (f && running === last) { found = f; break; } last = running; await sleep(1000); } }
    else look(p.html);
    poolAt = Date.now();
    return tidy({ rows: found ? found.rows : [], meta: found ? found.meta : readComputers(p.html).meta, pool });
  });
  // Called every few seconds while the Rigs tab is open.
  const live = () => turn(async () => {
    if (!poolAt || signing) return null;
    if (at !== HARDWARE || !reader) await go(HARDWARE);
    look(await html());
    // If nothing on the page has moved for a while, load it again for fresh numbers.
    if (Date.now() - Math.max(seen.changed, loadedAt) > 25000) go(HARDWARE);
    return seen.data && Date.now() - seen.read < 60000 ? { ...seen.data, changed: seen.changed } : null;
  });
  const balance = () => turn(async () => { const p = await page(BALANCE); return p.error ? p : tidy(parseBalance(p.html)); });
  const report = () => turn(async () => { const p = await page(HARDWARE); return p.error ? p.error : pageReport(p.html); });
  const miningUser = () => turn(async () => {
    const p = await page(PROFILE); if (p.error) return { error: p.error };
    const user = miningName(p.html); if (user) save({ mineUser: user });
    return user ? { user } : { error: "Couldn't find the mining username on the Kryptex profile page" };
  });

  // ---- Signing in: Kryptex's own page, closed the moment the sign-in is accepted, before any account page loads.
  const signedIn = [];
  // Sign-in doesn't wait in line: it closes the hidden reader at once (any read in progress gives up) and opens
  // Kryptex's page in its place.
  let signingNow = null;
  const signIn = () => signingNow || (signingNow = ready.then(() => new Promise(resolve => {
    signing = true; close();
    const ref = cordova.InAppBrowser.open(SITE + "/login?next=" + HARDWARE, "_blank", "location=no,hideurlbar=yes,hidenavigationbuttons=yes,toolbarcolor=#181e26,closebuttoncolor=#eef2f6,closebuttoncaption=Cancel,zoom=no,beforeload=get" + extra()); wipe = false;
    let finished = false;
    const finish = ok => { if (finished) return; finished = true; try { ref.hide(); ref.close(); } catch { /* closed */ } signing = false; signingNow = null; if (ok) { seen.read = 0; poolAt = 0; signedIn.forEach(f => f()); } resolve(); };
    ref.addEventListener("beforeload", (e, load) => {
      const w = where(e.url);
      if (w.origin === SITE && isSignIn(w.path)) return load(e.url);
      if (w.origin === SITE && /(^|\/)site(\/|$)/.test(w.path)) finish(true); // Signed in: don't open the account page.
    });
    // A sign-in form can be sent straight on to the account. Hide and close before that page shows.
    ref.addEventListener("loadstart", e => { const w = where(e.url); if (w.origin === SITE && /(^|\/)site(\/|$)/.test(w.path)) finish(true); else if (w.origin && w.origin !== SITE) finish(false); });
    ref.addEventListener("exit", () => finish(false));
  })));
  const signOut = () => turn(async () => {
    close(); seen = { data: null, key: "", changed: 0, read: 0 }; pool = []; poolAt = 0;
    // Open and close an empty browser that starts by clearing Kryptex's cookies.
    const ref = cordova.InAppBrowser.open("about:blank", "_blank", "hidden=yes,clearcache=yes,clearsessioncache=yes,cleardata=yes"); await sleep(800); try { ref.close(); } catch { /* closed */ }
    wipe = true;
  });

  // ---- Public pool data and coin prices, fetched by the phone itself without the Kryptex sign-in.
  async function get(u) {
    const url = new URL(u), minutes = MINUTES.some(([o, p]) => url.origin === o && url.pathname === p);
    if ((url.origin !== POOL && !minutes) || url.username || url.password) throw new Error("denied");
    try {
      const r = await Capacitor.Plugins.CapacitorHttp.request({ url: url.href, method: "GET", responseType: "text", connectTimeout: 20000, readTimeout: 20000 });
      return { status: r.status, url: r.url || url.href, body: typeof r.data === "string" ? r.data : JSON.stringify(r.data) };
    } catch { return { failed: true }; }
  }

  globalThis.desktop = {
    phone: true, config: {}, load: async () => load(), save: async o => save(o), get,
    account, balance, report, live, miningUser, signIn, signOut, focus: () => {},
    onSignedIn: f => { signedIn.push(f); },
  };
})();
