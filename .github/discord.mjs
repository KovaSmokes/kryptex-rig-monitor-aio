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
const notes = String(rel.body || "").replace(/\r/g, "").split(/\n#{2,3} Download\b/)[0]
  .replace(/^#{2,3} (.+)$/gm, "**$1**").replace(/^- /gm, "• ").replace(/\n{3,}/g, "\n\n").trim();
const site = `https://${repo.split("/")[0].toLowerCase()}.github.io/${repo.split("/")[1]}/`;
const embed = {
  title: rel.name || `Rig Stats ${tag}`, url: rel.html_url, color: 0xf3b950,
  description: (notes.length > 3800 ? notes.slice(0, 3800).replace(/\n[^\n]*$/, "") + "\n…" : notes) +
    `\n\n**[Download](${site})** · **[Release notes](${rel.html_url})**`,
  footer: { text: "Windows app: press Update now in Rig Stats (2.18.0 and later). Unofficial, not made by Kryptex." },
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
if (!galleryOnly) messages.push({ username: "Rig Stats", content: `**${rel.name || tag}** is out!`, embeds: [embed], allowed_mentions: { parse: [] } });
if (galleryOnly) for (let i = 0; i < shots.length; i += 10) messages.push({ username: "Rig Stats", content: i ? "" : `📸 **What's in ${rel.name || tag}**`, embeds: shots.slice(i, i + 10).map(e => ({ ...e, url: undefined })), allowed_mentions: { parse: [] } });
if (dry) { console.log(JSON.stringify(messages, null, 2)); process.exit(0); }
for (const body of messages) {
  const d = await fetch(hook + "?wait=true", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!d.ok) { console.error(`Discord said ${d.status}: ${(await d.text()).slice(0, 300)}`); process.exit(1); }
  await new Promise(r => setTimeout(r, 1200)); // stay well under Discord's rate limit
}
console.log(`Posted ${tag} to Discord${galleryOnly ? ` (${shots.length} animations)` : ""}`);
