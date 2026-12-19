// Posts a release to Discord through a webhook: the release's own title and notes, its link and the download page.
// Usage: node .github/discord.mjs <tag>   (needs DISCORD_WEBHOOK_URL; GITHUB_REPOSITORY and GH_TOKEN on Actions)
// With --dry-run it prints the message instead of sending it. With --gallery it posts only the README's animations,
// each with its title, as a follow-up (Discord shows up to 10 per message, so they go in more than one).
const tag = process.argv[2], dry = process.argv.includes("--dry-run"), galleryOnly = process.argv.includes("--gallery"), repo = process.env.GITHUB_REPOSITORY || "KovaSmokes/kryptex-rig-monitor-aio";
// Links copied from Discord PTB or Canary work the same; they're sent to discord.com.
const hook = String(process.env.DISCORD_WEBHOOK_URL || "").trim().replace(/^https:\/\/(ptb\.|canary\.)discord(app)?\.com\//, "https://discord.com/");
if (!/^v\d+\.\d+\.\d+$/.test(tag || "")) { console.error("Give a release tag like v2.18.0"); process.exit(1); }
if (!dry && !/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/[\w-]+$/.test(hook)) { console.log("No Discord webhook set (secret DISCORD_WEBHOOK_URL), so nothing was posted"); process.exit(0); }

const headers = { Accept: "application/vnd.github+json", "User-Agent": "rig-stats-release" };
if (process.env.GH_TOKEN) headers.Authorization = `Bearer ${process.env.GH_TOKEN}`;
const r = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${tag}`, { headers });
if (!r.ok) { console.error(`Couldn't read release ${tag} (${r.status})`); process.exit(1); }
const rel = await r.json();

// GitHub's Markdown, made to read well in Discord: no download table, headings as bold lines, round bullets.
// Kept short: each bullet becomes its label (the words before ":") or its first sentence.
const short = line => { const t = line.replace(/\*\*/g, "").trim(), c = t.indexOf(": "); if (c > 0 && c < 40) return `**${t.slice(0, c)}**: ${t.slice(c + 2).split(/(?<=\.)\s/)[0].replace(/\.$/, "")}`; return t.split(/(?<=\.)\s/)[0].replace(/\.$/, ""); };
const notes = String(rel.body || "").replace(/\r/g, "").split(/\n#{2,3} Download\b/)[0].split("\n")
  .map(l => /^#{2,3} /.test(l) ? "**" + ({ Added: "✨ New", Changed: "⚡ Changed", Fixed: "🛠️ Fixed" }[l.replace(/^#{2,3} /, "").trim()] || l.replace(/^#{2,3} /, "")) + "**" : /^- /.test(l) ? "• " + short(l.slice(2)).slice(0, 140) : l)
  .join("\n").replace(/\n{3,}/g, "\n\n").trim();
// NOTES replaces the text with your own (\n for new lines), for a hand-written announcement.
const text = process.env.NOTES ? process.env.NOTES.replace(/\\n/g, "\n").trim() : notes;
// GitHub Pages serves this repository from its root, so the download page is in docs/.
const site = `https://${repo.split("/")[0].toLowerCase()}.github.io/${repo.split("/")[1]}/docs/`;
const embed = {
  title: rel.name || `Rig Stats ${tag}`, url: rel.html_url, color: 0xf3b950,
  description: (text.length > 3800 ? text.slice(0, 3800).replace(/\n[^\n]*$/, "") + "\n…" : text) +
    `\n\n**[Download](${site})** · **[Release notes](${rel.html_url})** · **[Trailer](${site}media/trailer.mp4)**`,
  footer: { text: "Windows: press Update now in the app (2.18.0+). Unofficial, not made by Kryptex." },
  timestamp: rel.published_at || new Date().toISOString(),
};
// The release card shows the README's teaser animation.
const raw = p => `https://raw.githubusercontent.com/${repo}/main/${p}`;
embed.image = { url: raw("docs/media/teaser.gif") };
// The README's animations, in its order, each with the title above it in the README.
import { readFileSync } from "node:fs";
let readme = ""; try { readme = readFileSync(new URL("../README.md", import.meta.url), "utf8"); } catch { /* none */ }
const shots = [...readme.matchAll(/\*\*([^*\n]+)\*\*\s*\n\s*\n!\[([^\]]*)\]\((docs\/images\/[\w.-]+\.gif)\)/g)].map(m => ({ title: m[1].trim(), description: m[2].trim().slice(0, 300), color: 0xf3b950, url: site, image: { url: raw(m[3]) } }));
const messages = [];
const grid = ["rename", "update", "rigs"].map(n => shots.find(x => x.image.url.endsWith(`/${n}.gif`))).filter(Boolean).slice(0, 3).map(x => ({ url: embed.url, image: x.image }));
if (!galleryOnly) messages.push({ username: "Rig Stats", embeds: [embed, ...grid], allowed_mentions: { parse: [] } });
if (galleryOnly) for (let i = 0; i < shots.length; i += 10) messages.push({ username: "Rig Stats", content: i ? "" : `📸 **What's in ${rel.name || tag}**`, embeds: shots.slice(i, i + 10).map(e => ({ ...e, url: undefined })), allowed_mentions: { parse: [] } });
if (dry) { console.log(JSON.stringify(messages, null, 2)); process.exit(0); }
for (const body of messages) {
  const d = await fetch(hook + "?wait=true", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!d.ok) { console.error(`Discord said ${d.status}: ${(await d.text()).slice(0, 300)}`); process.exit(1); }
  await new Promise(r => setTimeout(r, 1200)); // stay well under Discord's rate limit
}
console.log(`Posted ${tag} to Discord${galleryOnly ? ` (${shots.length} animations)` : ""}`);
