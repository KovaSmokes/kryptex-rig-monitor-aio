"use strict";
// Tells people when a newer release is on GitHub. It only shows a link and never installs anything.
(() => {
  const { version, repo } = globalThis.RIG_BUILD || {}, parts = v => String(v).replace(/^v/, "").split(".").map(Number);
  if (!/^\d+\.\d+\.\d+$/.test(version) || !/^[\w.-]+\/[\w.-]+$/.test(repo)) return;
  const newer = (a, b) => { for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); return false; };
  const bar = document.getElementById("update");
  async function check() {
    try {
      const r = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { credentials: "omit" }); if (!r.ok) return;
      const tag = String((await r.json()).tag_name || ""); if (!/^v?\d+\.\d+\.\d+$/.test(tag) || !newer(parts(tag), parts(version))) return;
      bar.replaceChildren(el("span", {}, `Version ${tag.replace(/^v/, "")} is out. You have ${version}.`), el("a", { href: `https://github.com/${repo}/releases/latest`, target: "_blank", rel: "noreferrer" }, "Get the update")); bar.hidden = false;
    } catch { /* offline: try again later */ }
  }
  check(); setInterval(check, 6 * 3600000);
})();
