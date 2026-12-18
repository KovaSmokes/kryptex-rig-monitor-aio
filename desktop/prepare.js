// Copies the shared screens from ../extension into the Windows app and stamps the version and repo.
const fs = require("fs"), path = require("path"), src = path.join(__dirname, "../extension"), ui = path.join(__dirname, "ui");
const { version } = JSON.parse(fs.readFileSync(path.join(src, "manifest.json"), "utf8")), repo = process.env.GITHUB_REPOSITORY || "";
const share = /^https:\/\/[\w.-]+$/.test(process.env.SHARE_SERVER || "") ? process.env.SHARE_SERVER : "";
const stamp = `"use strict";\nglobalThis.RIG_BUILD = { version: "${version}", repo: "${repo}", share: "${share}" };\n`;
fs.writeFileSync(path.join(src, "build.js"), stamp);
fs.rmSync(ui, { recursive: true, force: true }); fs.cpSync(src, ui, { recursive: true });
for (const f of ["manifest.json", "README.txt", "popup.html", "popup.js", "page.js"]) fs.rmSync(path.join(ui, f), { force: true });
const p = path.join(__dirname, "package.json"), pkg = JSON.parse(fs.readFileSync(p, "utf8")); pkg.version = version; fs.writeFileSync(p, JSON.stringify(pkg, null, 1) + "\n");
console.log(`Rig Stats ${version}${repo ? " for " + repo : ""}`);
