"use strict";
// The picture that stands for a rig. Every style has metal parts, moving parts and lights, and reads the same numbers:
// how hard the rig is working (from its hashrate, or its temperature when that is all there is) and whether it's on.
const FNS = "http://www.w3.org/2000/svg";
const sv = (t, a, ...k) => { const n = document.createElementNS(FNS, t); for (const i in a) n.setAttribute(i, a[i]); n.append(...k); return n; };
const at = (r, d, cx = 100, cy = 100) => { const a = d * Math.PI / 180; return `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`; };
const arc = (r, a, b) => `M${at(r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${at(r, b)}`;
const BLADE = `M${at(22, 0)}Q${at(52, 2)} ${at(72, 30)}Q${at(76, 45)} ${at(71, 60)}Q${at(50, 40)} ${at(22, 38)}Z`, EDGE = `M${at(22, 0)}Q${at(52, 2)} ${at(72, 30)}`;
let vizCount = 0;
function fanDefs() {
  const stop = (o, v) => sv("stop", { offset: o, style: `stop-color:var(--${v})` });
  document.body.prepend(sv("svg", { width: 0, height: 0, style: "position:absolute", "aria-hidden": "true" }, sv("defs", {},
    sv("linearGradient", { id: "steel", x1: 0, y1: 0, x2: 1, y2: 1 }, stop(0, "m1"), stop(1, "m2")),
    sv("linearGradient", { id: "blade", gradientUnits: "userSpaceOnUse", x1: 120, y1: 100, x2: 130, y2: 165 }, stop(0, "b1"), stop(.45, "b2"), stop(1, "b3")),
    sv("linearGradient", { id: "shade", gradientUnits: "userSpaceOnUse", x1: 120, y1: 100, x2: 130, y2: 165 }, sv("stop", { offset: 0, "stop-color": "#fff", "stop-opacity": .22 }), sv("stop", { offset: .5, "stop-color": "#000", "stop-opacity": .05 }), sv("stop", { offset: 1, "stop-color": "#000", "stop-opacity": .5 })),
    sv("radialGradient", { id: "hub", cx: .35, cy: .3, r: .9 }, stop(0, "b3"), stop(1, "m3")))));
}
const layer = (cls, ...k) => sv("svg", { viewBox: "0 0 200 200", class: cls }, ...k);
const blades = (n = 9) => Array.from({ length: n }, (_, i) => sv("g", { transform: `rotate(${i * 360 / n} 100 100)` }, sv("path", { d: BLADE, fill: "url(#blade)" }), sv("path", { d: EDGE, fill: "none", style: "stroke:var(--b1)", "stroke-width": 1.4, opacity: .8 })));
// RGB blades: each blade takes its own place in the rig's three light colors, under a light shade so it keeps its shape.
function glowBlades(n = 9, solid = false) {
  return Array.from({ length: n }, (_, i) => {
    const p = i / n * 3, a = Math.floor(p), color = solid ? "var(--h2)" : `color-mix(in oklab,var(--h${a + 1}),var(--h${(a + 1) % 3 + 1}) ${Math.round((p - a) * 100)}%)`;
    return sv("g", { transform: `rotate(${i * 360 / n} 100 100)` }, sv("path", { d: BLADE, style: `fill:${color}` }), sv("path", { d: BLADE, fill: "url(#shade)" }), sv("path", { d: EDGE, fill: "none", stroke: "#fff", "stroke-width": 1.6, opacity: .6 }));
  });
}
const TURN = [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], BACK = [{ transform: "rotate(0deg)" }, { transform: "rotate(-360deg)" }];
// A line of light whose length follows the load. full: its whole length.
function meter(shape, full) { shape.setAttribute("stroke-dasharray", full); shape.setAttribute("stroke-dashoffset", full); return k => shape.setAttribute("stroke-dashoffset", full * (1 - k)); }
const lit = (id, extra) => ({ fill: "none", stroke: `url(#${id})`, "stroke-linecap": "round", class: "line", ...extra });

const STYLES = {
  fan(id, look) {
    const C = 2 * Math.PI * 84, ring = sv("circle", { cx: 100, cy: 100, r: 84, transform: "rotate(-90 100 100)", ...lit(id, { "stroke-width": 5 }) }), b = look.blades ? layer("move light rgb", ...glowBlades(9, look.fx === "solid")) : layer("move", ...blades());
    return { parts: [layer("metal", sv("rect", { x: 4, y: 4, width: 192, height: 192, rx: 22, fill: "url(#steel)" }), ...[[20, 20], [180, 20], [20, 180], [180, 180]].map(([x, y]) => sv("g", {}, sv("circle", { cx: x, cy: y, r: 7, style: "fill:var(--m3)" }), sv("path", { d: `M${x - 3.5} ${y - 3.5}l7 7m0 -7l-7 7`, style: "stroke:var(--b2)", "stroke-width": 1.8 }))), sv("circle", { cx: 100, cy: 100, r: 91, style: "fill:var(--m3)" })), b,
      layer("light", sv("circle", { cx: 100, cy: 100, r: 84, class: "halo", fill: "none", stroke: `url(#${id})`, "stroke-width": 16 }), ring), layer("metal", sv("circle", { cx: 100, cy: 100, r: 27, fill: "url(#hub)", style: "stroke:var(--b2)" }))],
      moves: [[b, TURN, 1000]], level: meter(ring, C), word: [100, 106, 17] };
  },
  card(id, look) {
    const one = () => look.blades ? layer("move light rgb", ...glowBlades(7, look.fx === "solid")) : layer("move", ...blades(7)), a = one(), b = one(); a.style.cssText = "left:10%;top:31%;width:38%;height:38%"; b.style.cssText = "left:52%;top:31%;width:38%;height:38%";
    const strip = sv("path", { d: "M22 48H178", ...lit(id, { "stroke-width": 7 }) });
    return { parts: [layer("metal", sv("rect", { x: 4, y: 34, width: 192, height: 124, rx: 12, fill: "url(#steel)" }), sv("path", { d: "M30 158h84v12H30z", style: "fill:var(--b2)" }), sv("path", { d: "M36 160v8m8-8v8m8-8v8m8-8v8m8-8v8m8-8v8m8-8v8m8-8v8m8-8v8", style: "stroke:var(--m3)", "stroke-width": 3 }), sv("circle", { cx: 58, cy: 100, r: 42, style: "fill:var(--m3)" }), sv("circle", { cx: 142, cy: 100, r: 42, style: "fill:var(--m3)" })), a, b,
      layer("light", sv("path", { d: "M22 48H178", class: "halo", fill: "none", stroke: `url(#${id})`, "stroke-width": 20, "stroke-linecap": "round" }), strip), layer("metal", sv("circle", { cx: 58, cy: 100, r: 11, fill: "url(#hub)" }), sv("circle", { cx: 142, cy: 100, r: 11, fill: "url(#hub)" }))],
      moves: [[a, TURN, 900], [b, BACK, 900]], level: meter(strip, 156), word: [184, 182, 24, "end"] };
  },
  reactor(id) {
    const seg = (r, n, gap, w) => Array.from({ length: n }, (_, i) => sv("path", { d: arc(r, i * 360 / n + gap / 2, (i + 1) * 360 / n - gap / 2), ...lit(id, { "stroke-width": w, "stroke-linecap": "butt" }) }));
    const a = layer("move light", ...seg(86, 3, 26, 9)), b = layer("move light", ...seg(68, 6, 18, 6)), core = sv("circle", { cx: 100, cy: 100, r: 40, fill: `url(#${id})`, class: "core" });
    return { parts: [layer("metal", sv("circle", { cx: 100, cy: 100, r: 97, fill: "url(#steel)" }), sv("circle", { cx: 100, cy: 100, r: 92, style: "fill:var(--m3)" })), a, b, layer("light", sv("circle", { cx: 100, cy: 100, r: 52, class: "halo", fill: `url(#${id})` }), core), layer("metal", sv("circle", { cx: 100, cy: 100, r: 27, style: "fill:var(--m3);opacity:.82" }))],
      moves: [[a, TURN, 5200], [b, BACK, 3400]], level: k => core.setAttribute("r", 30 + 18 * k), word: [100, 107, 20] };
  },
  gauge(id) {
    const full = 2 * Math.PI * 80 * .75, bar = sv("path", { d: arc(80, 135, 405), ...lit(id, { "stroke-width": 11 }) }), hand = layer("hand", sv("path", { d: "M96.5 100L99 34h2l2.5 66z", style: "fill:var(--on-metal)" }));
    return { parts: [layer("metal", sv("circle", { cx: 100, cy: 100, r: 97, fill: "url(#steel)" }), sv("circle", { cx: 100, cy: 100, r: 91, style: "fill:var(--m3)" }), sv("path", { d: arc(80, 135, 405), fill: "none", style: "stroke:var(--b3)", "stroke-width": 11, "stroke-linecap": "round" }), ...Array.from({ length: 10 }, (_, i) => sv("path", { d: `M${at(66, 135 + i * 30)}L${at(i % 3 ? 60 : 55, 135 + i * 30)}`, style: "stroke:var(--b1)", "stroke-width": i % 3 ? 1.5 : 3 }))), layer("light", sv("path", { d: arc(80, 135, 405), class: "halo", fill: "none", stroke: `url(#${id})`, "stroke-width": 24 }), bar), hand, layer("metal", sv("circle", { cx: 100, cy: 100, r: 11, fill: "url(#hub)", style: "stroke:var(--b1)" }))],
      moves: [], level: (f => k => { f(k); hand.style.transform = `rotate(${-135 + 270 * k}deg)`; })(meter(bar, full)), word: [100, 154, 25] };
  },
  tank(id) {
    const wave = (y, o) => { let d = `M0 ${y}`; for (let x = 0; x < 400; x += 100) d += `q25 -11 50 0t50 0`; return sv("svg", { viewBox: "0 0 400 260", preserveAspectRatio: "none", class: "wave" }, sv("path", { d: d + "V260H0Z", fill: `url(#${id})`, opacity: o })); };
    const a = wave(14, .55), b = wave(18, 1), pool = el("span", { class: "pool light" }), glass = el("span", { class: "glass" }); pool.append(a, b); glass.append(pool);
    return { parts: [layer("metal", sv("circle", { cx: 100, cy: 100, r: 97, fill: "url(#steel)" }), sv("circle", { cx: 100, cy: 100, r: 88, style: "fill:var(--m3)" })), glass, layer("metal", sv("path", { d: arc(74, 200, 250), fill: "none", stroke: "#fff", "stroke-width": 6, "stroke-linecap": "round", opacity: .3 }))],
      moves: [[a, [{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }], 5200], [b, [{ transform: "translateX(-50%)" }, { transform: "translateX(0)" }], 3800]], level: k => { pool.style.transform = `translateY(${88 - 78 * k}%)`; }, word: [100, 110, 32] };
  },
  crystal(id) {
    const f = (d, o) => sv("path", { d, fill: `url(#${id})`, opacity: o }), gem = layer("move light", sv("path", { d: "M100 14L158 62L138 168H62L42 62Z", class: "halo", fill: `url(#${id})` }), f("M100 14L74 70L42 62Z", .8), f("M100 14L126 70L74 70Z", 1), f("M100 14L158 62L126 70Z", .62), f("M42 62L74 70L62 168Z", .55), f("M74 70H126L138 168H62Z", .82), f("M158 62L126 70L138 168Z", .42), sv("path", { d: "M100 14L74 70H126ZM74 70L62 168M126 70L138 168M42 62L74 70M158 62L126 70", fill: "none", stroke: "#fff", "stroke-width": 1.5, opacity: .45 }));
    const ring = sv("path", { d: "M34 178H166", ...lit(id, { "stroke-width": 6 }) });
    return { parts: [layer("metal", sv("path", { d: "M44 170h112l16 22H28z", fill: "url(#steel)" })), gem, layer("light", ring)], moves: [[gem, [{ transform: "translateY(-2.5%)" }, { transform: "translateY(2%)" }, { transform: "translateY(-2.5%)" }], 4200, "ease-in-out"]], level: meter(ring, 132), word: [100, 128, 25] };
  },
  bars(id) {
    const box = el("span", { class: "eq light" }), list = [.55, .85, .65, 1, .7, .9, .5].map(() => el("i")); box.append(...list);
    return { parts: [layer("metal", sv("rect", { x: 4, y: 4, width: 192, height: 192, rx: 18, fill: "url(#steel)" }), sv("rect", { x: 14, y: 14, width: 172, height: 136, rx: 10, style: "fill:var(--m3)" })), box],
      moves: list.map((b, i) => [b, [.35, 1, .55, .85, .35].map((v, j, l) => ({ transform: `scaleY(${l[(j + i) % 4]})` })), 1500 + i * 190, "ease-in-out"]), level: k => { box.style.height = 14 + 48 * k + "%"; }, word: [100, 181, 25] };
  },
  planet(id) {
    const moon = layer("move", sv("circle", { cx: 100, cy: 12, r: 9, fill: "url(#blade)" })), belt = layer("light", sv("ellipse", { cx: 100, cy: 100, rx: 92, ry: 24, transform: "rotate(-18 100 100)", ...lit(id, { "stroke-width": 7 }) })), C = 400, ring = belt.firstChild;
    return { parts: [layer("metal", sv("circle", { cx: 100, cy: 100, r: 88, fill: "none", style: "stroke:var(--dull)" })), belt, layer("light", sv("circle", { cx: 100, cy: 100, r: 64, class: "halo", fill: `url(#${id})` }), sv("circle", { cx: 100, cy: 100, r: 54, fill: `url(#${id})` })), layer("metal", sv("path", { d: "M100 46a54 54 0 0 1 0 108a70 70 0 0 0 0-108z", fill: "#000", opacity: .28 }), sv("circle", { cx: 100, cy: 100, r: 26, fill: "#000", opacity: .42 })), moon],
      moves: [[moon, TURN, 6500]], level: meter(ring, C), word: [100, 107, 21] };
  },
};
// label: a short word shown when there is no temperature. rig: the rig's name, so it can have its own look.
function makeFan(label, rig = null, force = null) {
  const look = force || Theme.look(rig), id = "lt" + ++vizCount, s = STYLES[look.viz](id, look), node = el("span", { class: "fan down", "data-viz": look.viz, "data-fx": look.fx, "aria-hidden": "true" });
  if (look.lights) look.lights.forEach((c, i) => node.style.setProperty("--h" + (i + 1), c));
  const g = sv("linearGradient", { id, x1: 0, y1: 1, x2: look.viz === "card" ? 1 : .8, y2: 0, gradientUnits: "objectBoundingBox" }, ...[1, 2, 3].map((n, i) => sv("stop", { offset: i / 2, style: `stop-color:var(--${look.fx === "solid" ? "h2" : "h" + n})` })));
  // Straight lines have no height, so their gradient is measured on the drawing instead.
  if (["card", "crystal"].includes(look.viz)) { g.setAttribute("gradientUnits", "userSpaceOnUse"); for (const [k, v] of Object.entries(look.viz === "card" ? { x1: 22, y1: 0, x2: 178, y2: 0 } : { x1: 50, y1: 180, x2: 150, y2: 20 })) g.setAttribute(k, v); }
  const [wx, wy, wz, wa] = s.word, word = sv("text", { x: wx, y: wy, "font-size": wz, "text-anchor": wa || "middle" }, label.slice(0, 5));
  node.append(sv("svg", { width: 0, height: 0 }, sv("defs", {}, g)), ...s.parts, layer("face", word));
  if (look.viz === "card") word.style.fill = "var(--ink)"; s.level(0);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || !Theme.get().motion;
  const spins = still ? [] : s.moves.map(([n, frames, ms, easing]) => { const a = n.animate(frames, { duration: ms, iterations: Infinity, easing: easing || "linear" }); a.playbackRate = .0001; a.pause(); return a; });
  let speed = 0, raf = 0, last = null, key = null;
  // Real parts take a moment to spin up and coast down, so ease towards the target.
  function ramp(to) {
    if (!spins.length) return;
    cancelAnimationFrame(raf); const from = speed, t0 = performance.now(), ms = to > from ? 1600 : 3200; if (to > 0) spins.forEach(a => a.play());
    const step = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3; speed = from + (to - from) * e; spins.forEach(a => a.updatePlaybackRate(Math.max(.001, speed))); if (k < 1) raf = requestAnimationFrame(step); else if (!to) spins.forEach(a => a.pause()); };
    raf = requestAnimationFrame(step);
  }
  return { node, set(on, r) {
    const now = num(r?.hashrate) || 0, avg = num(r?.h24), hot = num(r?.temp), load = avg > 0 ? Math.max(0, Math.min(1.3, now / avg)) : hot !== null ? Math.max(.05, Math.min(1.1, (hot - 20) / 65)) : 1;
    word.textContent = hot !== null && on ? Math.round(hot) + "°" : label.slice(0, 5); node.classList.toggle("down", !on);
    s.level(on ? Math.max(.03, Math.min(1, load)) : look.viz === "fan" ? 1 : .04);
    const k = [on, hot, r?.watts, r?.daily].join(); if (look.fx === "react" && key !== null && k !== key && !still) node.animate([{ filter: "brightness(2.1) saturate(1.4)" }, { filter: "brightness(1)" }], { duration: 1100, easing: "ease-out" }); key = k;
    const to = on ? .25 + .6 * load : 0; if (last === null || Math.abs(to - last) > .02) { last = to; ramp(to); }
  } };
}
