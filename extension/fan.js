"use strict";
// One GPU fan per rig. Spin speed and ring length both come from the rig's
// 30-minute hashrate compared with its own 24-hour average, or from its temperature when that is all there is.
const FNS = "http://www.w3.org/2000/svg", BLADES = 9;
const sv = (t, a, ...k) => { const n = document.createElementNS(FNS, t); for (const i in a) n.setAttribute(i, a[i]); n.append(...k); return n; };
const at = (r, d) => { const a = d * Math.PI / 180; return `${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`; };
const BLADE = `M${at(22, 0)}Q${at(52, 2)} ${at(72, 30)}Q${at(76, 45)} ${at(71, 60)}Q${at(50, 40)} ${at(22, 38)}Z`;
const EDGE = `M${at(22, 0)}Q${at(52, 2)} ${at(72, 30)}`;

function fanDefs() {
  const stop = (o, c) => sv("stop", { offset: o, "stop-color": c });
  document.body.prepend(sv("svg", { width: 0, height: 0, style: "position:absolute", "aria-hidden": "true" }, sv("defs", {},
    sv("linearGradient", { id: "heat", x1: 0, y1: 1, x2: 1, y2: 0 }, stop(0, "#5b9dff"), stop(.5, "#b977e0"), stop(1, "#f3b950")),
    sv("linearGradient", { id: "steel", x1: 0, y1: 0, x2: 1, y2: 1 }, stop(0, "#3b4858"), stop(.5, "#27313d"), stop(1, "#1d252f")),
    sv("linearGradient", { id: "blade", gradientUnits: "userSpaceOnUse", x1: 120, y1: 100, x2: 130, y2: 165 }, stop(0, "#8797a9"), stop(.45, "#55657a"), stop(1, "#2c3846")),
    sv("radialGradient", { id: "hub", cx: .35, cy: .3, r: .9 }, stop(0, "#4d5d70"), stop(1, "#1d252f")))));
}
function makeFan(label) {
  const frame = sv("svg", { viewBox: "0 0 200 200", class: "frame" },
    sv("rect", { x: 4, y: 4, width: 192, height: 192, rx: 22, fill: "url(#steel)" }),
    ...[[20, 20], [180, 20], [20, 180], [180, 180]].map(([x, y]) => sv("g", {}, sv("circle", { cx: x, cy: y, r: 7, fill: "#10151b" }), sv("path", { d: `M${x - 3.5} ${y - 3.5}l7 7m0 -7l-7 7`, stroke: "#5c6b7d", "stroke-width": 1.8 }))),
    sv("circle", { cx: 100, cy: 100, r: 91, fill: "#10151b" }));
  const blades = sv("svg", { viewBox: "0 0 200 200", class: "blades" });
  for (let i = 0; i < BLADES; i++) blades.append(sv("g", { transform: `rotate(${i * 360 / BLADES} 100 100)` }, sv("path", { d: BLADE, fill: "url(#blade)" }), sv("path", { d: EDGE, fill: "none", stroke: "#b4c2d1", "stroke-width": 1.4, opacity: .7 })));
  const C = 2 * Math.PI * 84, ring = sv("circle", { cx: 100, cy: 100, r: 84, class: "ring", transform: "rotate(-90 100 100)", "stroke-dasharray": C, "stroke-dashoffset": C });
  const word = sv("text", { x: 100, y: 106 }, label.slice(0, 5));
  const face = sv("svg", { viewBox: "0 0 200 200" }, sv("circle", { cx: 100, cy: 100, r: 84, class: "glow" }), sv("circle", { cx: 100, cy: 100, r: 84, fill: "none", stroke: "#2b3542", "stroke-width": 2 }), ring,
    sv("circle", { cx: 100, cy: 100, r: 27, fill: "url(#hub)", stroke: "#5c6b7d", "stroke-width": 1 }), word);
  const node = el("span", { class: "fan down", "aria-hidden": "true" }); node.append(frame, blades, face);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const spin = still ? null : blades.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 1000, iterations: Infinity });
  if (spin) { spin.playbackRate = 0.0001; spin.pause(); }
  let speed = 0, raf = 0;
  // Real fans take a moment to spin up and coast down, so ease towards the target.
  function ramp(to) {
    if (!spin) return;
    cancelAnimationFrame(raf); const from = speed, t0 = performance.now(), ms = to > from ? 1600 : 3200;
    if (to > 0) spin.play();
    const step = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3; speed = from + (to - from) * e; spin.updatePlaybackRate(Math.max(.001, speed)); if (k < 1) raf = requestAnimationFrame(step); else if (!to) spin.pause(); };
    raf = requestAnimationFrame(step);
  }
  let last = null;
  return { node, set(on, r) {
    const now = num(r?.hashrate) || 0, avg = num(r?.h24), hot = num(r?.temp), load = avg > 0 ? Math.max(0, Math.min(1.3, now / avg)) : hot !== null ? Math.max(.05, Math.min(1.1, (hot - 20) / 65)) : 1;
    if (hot !== null && on) word.textContent = Math.round(hot) + "°"; else if (hot === null) word.textContent = label.slice(0, 5);
    node.classList.toggle("down", !on);
    ring.setAttribute("stroke-dashoffset", on ? C * (1 - Math.max(.03, Math.min(1, load))) : 0);
    const to = on ? .25 + .6 * load : 0;
    if (last === null || Math.abs(to - last) > .02) { last = to; ramp(to); }
  } };
}
