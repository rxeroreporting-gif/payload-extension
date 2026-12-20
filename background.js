import { CONFIG } from "./config.js";

const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const httpsUrl = (v) => { try { const u = new URL(v); return u.protocol === "https:" ? u.href : ""; } catch (e) { return ""; } };

async function toDataUrl(url) {
  try {
    const r = await fetch(url);
    const b = await r.blob();
    if (!b.type.startsWith("image/") || b.size > 1500000) return "";
    return await new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = () => res("");
      fr.readAsDataURL(b);
    });
  } catch (e) { return ""; }
}

// Remote text is treated as DATA only (rendered with textContent), never as code.
async function clean(raw, bundled) {
  if (!raw || typeof raw !== "object") return null;
  const id = str(raw.id, 80), title = str(raw.title, 120);
  if (!id || !title) return null;
  let imgUrl = "";
  if (bundled) imgUrl = raw.image ? chrome.runtime.getURL(String(raw.image)) : "";
  else imgUrl = httpsUrl(raw.image);
  return {
    id, title,
    message: str(raw.message, 400),
    points: Array.isArray(raw.points) ? raw.points.slice(0, 6).map((p) => str(p, 140)).filter(Boolean) : [],
    link: httpsUrl(raw.link),
    linkText: str(raw.linkText, 30),
    imageData: imgUrl ? await toDataUrl(imgUrl) : ""
  };
}

async function setPending(a) {
  if (!a) return;
  const { seen = [], pending } = await chrome.storage.local.get(["seen", "pending"]);
  if (seen.includes(a.id) || (pending && pending.id === a.id)) return;
  await chrome.storage.local.set({ pending: a });
  chrome.action.setBadgeBackgroundColor({ color: "#E0A33A" });
  chrome.action.setBadgeText({ text: "NEW" });
}

async function loadBundled(reason) {
  try {
    const raw = await (await fetch(chrome.runtime.getURL("whatsnew.json"))).json();
    raw.id = reason === "install" ? raw.id : "bundled-" + chrome.runtime.getManifest().version;
    await setPending(await clean(raw, true));
  } catch (e) {}
}

async function checkFeed() {
  if (!CONFIG.FEED_URL || CONFIG.FEED_URL.includes("YOUR-USERNAME")) return;
  try {
    const r = await fetch(CONFIG.FEED_URL + "?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return;
    const feed = await r.json();
    if (feed.latestVersion) await chrome.storage.local.set({ latestVersion: str(feed.latestVersion, 20) });
    if (feed.announcement) await setPending(await clean(feed.announcement, false));
  } catch (e) {}
}

async function checkExtensionUpdate() {
  try { await chrome.runtime.requestUpdateCheck(); } catch (e) {}
}

function schedule() {
  chrome.alarms.create("feed", { delayInMinutes: 1, periodInMinutes: Math.max(15, CONFIG.CHECK_EVERY_MINUTES) });
}

chrome.runtime.onInstalled.addListener(async (d) => {
  schedule();
  if (d.reason === "install" || d.reason === "update") await loadBundled(d.reason);
  checkFeed();
});
chrome.runtime.onStartup.addListener(() => { schedule(); checkFeed(); checkExtensionUpdate(); });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "feed") { checkFeed(); checkExtensionUpdate(); } });

// New version downloaded (Web Store / managed install) -> apply it right away.
chrome.runtime.onUpdateAvailable.addListener(() => chrome.runtime.reload());

// Once the announcement is dismissed anywhere, clear the badge and the pending item.
chrome.storage.onChanged.addListener(async (ch) => {
  if (!ch.seen) return;
  const { pending } = await chrome.storage.local.get("pending");
  if (pending && (ch.seen.newValue || []).includes(pending.id)) {
    await chrome.storage.local.remove("pending");
    chrome.action.setBadgeText({ text: "" });
  }
});
