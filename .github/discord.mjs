// Posts a release to Discord through a webhook: the release's own title and notes, its link and the download page.
// Usage: node .github/discord.mjs <tag>   (needs DISCORD_WEBHOOK_URL; GITHUB_REPOSITORY and GH_TOKEN on Actions)
// With --dry-run it prints the message instead of sending it.
const tag = process.argv[2], dry = process.argv.includes("--dry-run"), repo = process.env.GITHUB_REPOSITORY || "KovaSmokes/kryptex-rig-monitor-aio";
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
const body = { username: "Rig Stats", content: `**${rel.name || tag}** is out!`, embeds: [embed], allowed_mentions: { parse: [] } };
if (dry) { console.log(JSON.stringify(body, null, 2)); process.exit(0); }
const d = await fetch(hook + "?wait=true", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
if (!d.ok) { console.error(`Discord said ${d.status}: ${(await d.text()).slice(0, 300)}`); process.exit(1); }
console.log(`Posted ${tag} to Discord`);
