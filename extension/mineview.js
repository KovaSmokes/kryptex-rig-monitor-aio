"use strict";
// The Mine tab: start, pause and switch devices in the Kryptex app on this PC, and watch it live. Kryptex does the
// mining, so the PC stays a normal computer on the account. Only the Windows app can reach Kryptex; the extension explains that.
const MineView = (() => {
  const host = document.getElementById("mineview"), kx = globalThis.desktop?.kryptex;
  const COIN = { prl: "Pearl", qtc: "Quantus", xmr: "Monero", xtm: "Tari", xel: "Xelis", rvn: "Ravencoin", erg: "Ergo", nexa: "Nexa", cfx: "Conflux", ethw: "EthereumPoW", etc: "Ethereum Classic", kas: "Kaspa", alph: "Alephium", octa: "OctaSpace", zec: "Zcash", ltc: "Litecoin", dgb: "DigiByte", rtm: "Raptoreum", zeph: "Zephyr", sal: "Salvium" };
  const coinName = c => COIN[c] || String(c || "").toUpperCase();
  let shown = false, timer = 0, s = null, busy = "", note = "", parts = null, temps = [], editing = false, draft = "";

  const isIgpu = d => d.integrated || (d.type === "gpu" && d.vendor === "intel" && !/arc/i.test(d.name));
  const rigName = () => s?.name || "This PC";
  const myRow = () => (lastRows || []).find(r => r.worker === s?.name) || null;
  const toggle = (label, on, disabled, f) => el("button", { type: "button", class: "sw" + (on ? "" : " off"), role: "switch", "aria-checked": String(on), "aria-label": label, disabled, onclick: f });

  function tile(name, on, r, reading, pay) {
    const f = makeFan(r?.coin || "", name); f.set(on, r);
    return { f, node: el("div", { class: "rig" }, f.node, el("strong", { title: name }, name), el("em", { class: "read" }, reading), el("em", { class: "pay" }, pay)) };
  }
  // The rig starts with the theme's default look. A style picked here is saved for this rig only, the same way Studio does it.
  function setStyle(name, viz) {
    const t = JSON.parse(JSON.stringify(Theme.get())), r = { ...(t.rigs[name] || {}) };
    if (viz) r.viz = viz; else delete r.viz;
    if (Object.keys(r).length) t.rigs[name] = r; else delete t.rigs[name];
    Theme.use(t); parts = null; draw();
  }
  function styles(name) {
    const t = Theme.get(), mine = Object.hasOwn(t.rigs, name) ? t.rigs[name].viz || "" : "";
    const opt = (viz, label) => { const f = makeFan("", null, { viz: viz || t.viz, fx: t.fx, lights: null, blades: t.blades }); f.set(true, { hashrate: 1 }); return el("button", { type: "button", class: "mstyle", "aria-pressed": String(mine === viz), title: label, onclick: () => setStyle(name, viz) }, f.node, el("span", {}, label)); };
    return el("div", { class: "mstyles", role: "group", "aria-label": "Rig style" }, opt("", `Theme default (${THEME_LISTS.viz[t.viz]})`), ...Object.entries(THEME_LISTS.viz).map(([k, l]) => opt(k, l)));
  }

  // Rename: the same setting as renaming the PC in Kryptex. Once Kryptex has the new name, this rig's streak, graphs,
  // style and grid move over to it here, so nothing starts again from zero.
  const edit = on => { editing = on; draft = on ? rigName() : ""; note = ""; parts = null; draw(); };
  function nameRow(name) {
    if (!editing) return el("div", { class: "mname" }, el("span", { class: "muted" }, "Name"), el("b", {}, name), s?.open && s.name ? el("button", { type: "button", class: "mren", disabled: !!busy, onclick: () => edit(true) }, "Rename") : null);
    const inp = el("input", { type: "text", value: draft, maxlength: 40, "aria-label": "New name for this rig", spellcheck: "false", autocomplete: "off", disabled: busy === "rename",
      oninput: e => { draft = e.target.value; }, onkeydown: e => { if (e.key === "Enter") saveName(); else if (e.key === "Escape") edit(false); } });
    if (busy !== "rename") setTimeout(() => { if (inp.isConnected && document.activeElement !== inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } });
    return el("div", { class: "mname edit" }, el("div", { class: "mnamerow" }, inp,
      el("button", { type: "button", class: "mgo", disabled: !!busy, onclick: saveName }, busy === "rename" ? "Saving…" : "Save"), el("button", { type: "button", disabled: busy === "rename", onclick: () => edit(false) }, "Cancel")),
      el("p", { class: "msmall" }, "The same as renaming it in Kryptex: your Kryptex account shows the new name too. Its streak, graphs and style here move with it."));
  }
  async function saveName() {
    const old = s?.name, n = draft.trim().replace(/\s+/g, " ");
    if (!old || !n || n === old) return edit(false);
    busy = "rename"; note = ""; parts = null; draw();
    const r = await kx.rename(n).catch(() => ({ error: "Something went wrong. Try again." }));
    busy = ""; if (r && "devices" in r) s = r;
    if (r.error || s.name !== n) note = r.error || "Kryptex didn't take the new name. Rename it in Kryptex instead.";
    else { editing = false; draft = ""; await moveRig(old, n).catch(() => {}); }
    parts = null; draw();
  }
  async function moveRig(old, n) {
    const move = o => { if (o && typeof o === "object" && Object.hasOwn(o, old) && !Object.hasOwn(o, n)) { o[n] = o[old]; delete o[old]; return true; } return false; };
    const t = JSON.parse(JSON.stringify(Theme.get())); if (move(t.rigs)) Theme.use(t);
    if (typeof gridCounts === "object" && move(gridCounts)) { try { localStorage.setItem("gridCounts", JSON.stringify(gridCounts)); } catch { /* not kept */ } }
    const keys = ["known", "daily", "quarters", "minutes", "seenAt"], got = await chrome.storage.local.get([...keys, "myRig"]), out = {};
    for (const k of keys) { const all = got[k]; if (all && typeof all === "object" && Object.values(all).map(move).some(Boolean)) out[k] = all; }
    if (got.myRig === old) out.myRig = n;
    if (Object.keys(out).length) await chrome.storage.local.set(out);
  }
  async function act(what, ...a) {
    busy = what; note = ""; draw();
    const r = await (what === "start" ? kx.start() : what === "stop" ? kx.stop() : kx.device(...a)).catch(() => ({ error: "Something went wrong. Try again." }));
    busy = ""; note = r.error || ""; if (r && "devices" in r) s = r;
    if (what === "start" && !r.error && !r.mining) note = s.devices.some(d => d.on && d.mineable && !isIgpu(d)) ? "Kryptex is starting. Mining begins in a moment." : "Turn on the graphics card or the processor first.";
    parts = null; draw(); tick();
  }
  // One row per device with Kryptex's own on/off switch. Integrated graphics never get one.
  function deviceRow(d) {
    const chip = d.type === "cpu" ? "CPU" : isIgpu(d) ? "iGPU" : "GPU";
    const sub = isIgpu(d) ? "Integrated graphics are never used for mining" : !d.mineable ? "Kryptex has nothing this device can mine" : [d.memory ? `${Math.round(d.memory / 1024)} GB` : null, d.temp !== null ? `${d.temp} °C` : null, d.power !== null ? `${Math.round(d.power)} W right now` : null, d.mining && d.coins[0] ? `mining ${coinName(d.coins[0].coin)}` : null].filter(Boolean).join(" · ") || "Found on this PC";
    return el("div", { class: "dev" + (isIgpu(d) ? " igpu" : "") }, el("span", { class: "chip", "aria-hidden": "true" }, chip), el("div", {}, el("b", {}, d.name), el("small", {}, sub)),
      isIgpu(d) || !d.mineable ? el("small", { class: "muted" }, "Not used") : toggle(`Mine with ${d.name}`, d.on, !!busy, () => act("device", d.id, !d.on)));
  }

  function ready() {
    const r = myRow(), name = rigName(), devs = s.open ? s.devices.filter(d => !isIgpu(d)) : [], usable = devs.filter(d => !isIgpu(d) && d.mineable), anyOn = usable.some(d => d.on);
    const state = !s.open ? "Kryptex isn't open" : s.paused ? "Paused" : anyOn ? "Starting" : "Not mining";
    const t = tile(name, false, r, s.paused ? "Paused" : "Not mining", "");
    host.replaceChildren(
      el("div", { class: "mtop" }, el("div", {}, el("h2", {}, "Mine on this PC"), el("p", { class: "lead" }, "Rig Stats starts the Kryptex app, which does the mining. Nothing starts until you press Start.")), el("div", { class: "mstate" + (s.open ? " half" : "") }, el("i"), state)),
      el("div", { class: "mcols" },
        el("div", { class: "mbox" }, el("h3", {}, "This PC's hardware"),
          ...(devs.length ? devs.map(deviceRow) : [el("p", { class: "msmall" }, s.installed ? "Your graphics cards and processor show here, each with an on/off switch, once Kryptex is open." : "Kryptex isn't installed on this PC.")]),
          el("p", { class: "msmall" }, "The switches are the same as Kryptex's own. Kryptex picks the best coin for each device; to change coins, miners or overclocking, open Kryptex."),
          s.installed ? el("div", { class: "mgo-row" }, el("button", { class: "mgo", type: "button", disabled: !!busy || (s.open && !anyOn), onclick: () => act("start") }, busy === "start" ? (s.open ? "Starting…" : "Opening Kryptex…") : "Start mining"),
            s.open ? el("button", { type: "button", onclick: () => kx.show() }, "Show Kryptex") : el("span", { class: "muted" }, "Opens Kryptex, then starts it"))
            : el("div", { class: "mgo-row" }, el("a", { class: "mgo", href: "https://www.kryptex.com/", target: "_blank", rel: "noopener" }, "Get Kryptex"), el("span", { class: "muted" }, "Install Kryptex, sign in, then come back here.")),
          note ? el("p", { class: "err", role: "alert" }, note) : null),
        el("div", { class: "mside" },
          el("div", { class: "mbox mrigbox" }, el("h3", {}, "This rig"), nameRow(name), el("div", { class: "mrigrow" }, t.node, styles(name)),
            el("p", { class: "msmall" }, s.name ? `Shows on your Kryptex account as ${s.name}, under Computers, like everyone else.` : "This PC's name shows here once Kryptex is open.")),
          el("div", { class: "mbox" }, el("h3", {}, "Kryptex app"), el("div", { class: "kx" }, el("span", { class: "av", "aria-hidden": "true" }, "K"), el("div", {}, el("b", { class: s.installed ? "ok" : "err" }, s.installed ? "Installed on this PC" : "Not installed on this PC"), el("div", { class: "muted" }, !s.open ? "Not open" : s.paused ? "Open, paused" : "Open"))),
            el("p", { class: "msmall" }, "Start and Stop work like Start and Pause in Kryptex's tray menu. Stop pauses Kryptex until you start it again.")))));
  }

  // ---- Mining: drawn once, then only the numbers change.
  function mining() {
    const name = rigName(), r = myRow(), devs = s.devices.filter(d => !isIgpu(d) && d.mineable);
    if (!parts) {
      parts = { tile: tile(name, true, r, "", ""), figs: el("div", { class: "mfig" }), devs: el("div", { class: "mdevs" }), spark: el("div", { class: "mspark" }), state: el("div", { class: "mstate on" }, el("i"), el("span")), note: el("p", { class: "err", role: "alert" }), fans: [] };
      host.replaceChildren(
        el("div", { class: "mtop" }, el("div", {}, el("h2", {}, "Mining on this PC"), el("p", { class: "lead" }, `${name} · mining with the Kryptex app `, editing ? null : el("button", { type: "button", class: "mren", disabled: !!busy, onclick: () => edit(true) }, "Rename"))),
          el("div", { class: "mgo-row" }, parts.state, el("button", { type: "button", onclick: () => kx.show() }, "Show Kryptex"), el("button", { class: "mgo stop", type: "button", disabled: !!busy, onclick: () => act("stop") }, busy === "stop" ? "Stopping…" : "Stop mining"))),
        parts.note, ...(editing ? [el("div", { class: "mbox" }, el("h3", {}, "Rename this rig"), nameRow(name))] : []), el("div", { class: "mhero" }, parts.tile.node, parts.figs), parts.devs,
        el("div", { class: "mbox" }, el("h3", {}, "Temperature, last hour"), parts.spark, el("p", { class: "msmall" }, "Live from Kryptex on this PC. It also shows on the Rigs wall, in Consistency and in Every rig as usual.")));
    }
    parts.note.textContent = note; parts.note.hidden = !note;
    const mins = s.since ? Math.max(0, Math.round((Date.now() - s.since) / 60000)) : 0;
    parts.state.lastChild.textContent = mins < 1 ? "Mining, just started" : `Mining for ${mins < 60 ? mins + " min" : Math.floor(mins / 60) + " h " + (mins % 60) + " min"}`;
    const on = devs.filter(d => d.mining), t2 = on.map(d => d.temp).filter(x => x !== null), hot = t2.length ? Math.max(...t2) : null;
    const watts = on.reduce((a, d) => a + (d.power || 0), 0), daily = on.reduce((a, d) => a + d.coins.reduce((b, c) => b + (c.daily || 0), 0), 0), acc = on.reduce((a, d) => a + d.coins.reduce((b, c) => b + (c.accepted || 0), 0), 0);
    const main = on.flatMap(d => d.coins).sort((a, b) => (b.daily || 0) - (a.daily || 0))[0], streak = (board || []).find(x => x.worker === s.name), money = S.showEarnings;
    const figs = [main ? [main.hashrate !== null ? fmt.hash(main.hashrate) : "…", `${coinName(main.coin)} hashrate`] : null, [watts ? `${fmt.int(watts)} W` : "–", "Power"], money ? [daily ? fmt.money(daily) : "…", "Pay per day"] : null, money ? [daily ? fmt.money(daily * 30) : "…", "Pay per month"] : null, [String(acc), "Shares accepted"], streak ? [fmt.days(streak.streak), "Streak"] : null].filter(Boolean);
    const key = figs.map(f => f[1]).join();
    if (parts.figs.dataset.k !== key) { parts.figs.dataset.k = key; parts.figs.replaceChildren(...figs.map(() => el("div", {}, el("b"), el("span")))); }
    figs.forEach(([v, k], i) => { const n = parts.figs.children[i]; if (n.firstChild.textContent !== v) setFigure(n.firstChild, v); n.lastChild.textContent = k; });
    parts.tile.f.set(true, { temp: hot, coin: main ? main.coin.toUpperCase() : "" });
    parts.tile.node.querySelector(".read").textContent = [hot !== null ? `${hot} °C` : null, watts ? `${fmt.int(watts)} W` : null].filter(Boolean).join(", ") || "Mining";
    parts.tile.node.querySelector(".pay").textContent = money && daily ? `${fmt.money(daily)} a day` : "";
    // A card per device, each with its switch, in the rig's own style.
    const want = devs.map(d => d.id).join();
    if (parts.devs.dataset.k !== want) {
      parts.devs.dataset.k = want; parts.fans = [];
      parts.devs.replaceChildren(...devs.map(d => { const look = Theme.look(name), f = makeFan("", name, d.type === "cpu" && look.viz === "card" ? { ...look, viz: "fan" } : null); parts.fans.push(f); return el("div", { class: "mdev" }, f.node, el("div", {}, el("div", { class: "mdevhead" }, el("h4", {}, d.name), el("span", { class: "sw-slot" })), el("dl"))); }));
    }
    devs.forEach((d, i) => {
      const card = parts.devs.children[i]; if (!card) return; const c = d.coins[0];
      parts.fans[i]?.set(d.mining, { temp: d.temp, coin: c ? c.coin.toUpperCase() : "" });
      const slot = card.querySelector(".sw-slot"); if (slot.firstChild?.getAttribute("aria-checked") !== String(d.on) || slot.firstChild?.disabled !== !!busy) slot.replaceChildren(toggle(`Mine with ${d.name}`, d.on, !!busy, () => act("device", d.id, !d.on)));
      const rows = [["Mining", !d.on ? "Off" : c ? coinName(c.coin) : "Waiting"], ["Hashrate", c?.hashrate != null ? fmt.hash(c.hashrate) : "–"], ["Temperature", d.temp !== null ? `${d.temp} °C` : "–"], d.type === "gpu" ? ["Power", d.power !== null ? `${Math.round(d.power)} W` : "–"] : null, d.fan !== null ? ["Fan", `${d.fan}%`] : null, money ? ["Pay per day", c?.daily != null ? fmt.money(c.daily) : "–"] : null].filter(Boolean);
      const dl = card.querySelector("dl"), k2 = JSON.stringify(rows); if (dl.dataset.k !== k2) { dl.dataset.k = k2; dl.replaceChildren(...rows.flatMap(([a, b]) => [el("dt", {}, a), el("dd", {}, b)])); }
    });
    spark();
  }
  function spark() {
    const pts = temps;
    if (pts.length < 2) { if (!parts.spark.querySelector("p")) parts.spark.replaceChildren(el("p", { class: "muted" }, "The graph fills in while Rig Stats is open.")); return; }
    const W = 600, H = 90, t0 = pts[0].t, t1 = pts.at(-1).t, vs = pts.map(p => p.v), lo = Math.min(...vs) - 2, hi = Math.max(...vs) + 2;
    const d = pts.map((p, i) => `${i ? "L" : "M"}${((p.t - t0) / (t1 - t0 || 1) * W).toFixed(1)} ${(H - (p.v - lo) / (hi - lo) * H).toFixed(1)}`).join("");
    const g = sv("svg", { viewBox: `0 0 ${W} ${H}`, class: "spark2", preserveAspectRatio: "none", role: "img", "aria-label": `Hottest device's temperature over the last ${Math.round((t1 - t0) / 60000)} minutes, now ${vs.at(-1)} °C` });
    g.append(sv("path", { class: "area", d: d + `L${W} ${H}L0 ${H}Z` }), sv("path", { d })); parts.spark.replaceChildren(g);
  }
  // Temperatures are kept while Rig Stats is open, so the graph has the last hour even when the tab wasn't showing.
  function remember() {
    const t = (s?.devices || []).filter(d => d.mining && d.temp !== null).map(d => d.temp); if (!t.length) return;
    const now = Date.now(); if (!temps.length || now - temps.at(-1).t > 10000) temps.push({ t: now, v: Math.max(...t) });
    while (temps.length && temps[0].t < now - 3600000) temps.shift();
  }

  function draw() {
    if (!shown) return;
    if (!kx) return host.replaceChildren(el("div", { class: "mtop" }, el("div", {}, el("h2", {}, "Mine on this PC"), el("p", { class: "lead" }, "Starting Kryptex is part of the Windows app. The browser extension can't reach programs on your PC."))));
    if (!s) return host.replaceChildren(el("p", { class: "muted" }, "Checking Kryptex on this PC…"));
    if (s.mining) return mining();
    parts = null; ready();
  }
  async function tick() {
    if (!kx) return;
    clearTimeout(timer);
    try {
      const n = await kx.state(), sig = x => `${x.name}${x.open}${x.paused}${x.mining}${x.devices.map(d => d.id + ":" + d.on).join()}`, was = s && sig(s); s = n; remember();
      if (n.mining && note.startsWith("Kryptex is starting")) note = "";
      if (shown && !busy && (was !== sig(n) || n.mining)) { if (!n.mining) parts = null; draw(); }
    } catch { /* try again */ }
    timer = setTimeout(tick, shown ? 4000 : 20000);
  }
  if (kx) setTimeout(tick, 3000);
  return { async show(on) {
    shown = on; if (!on) return;
    parts = null; draw(); tick();
  } };
})();
