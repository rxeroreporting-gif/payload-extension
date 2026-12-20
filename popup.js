import { iterBad, toIdValue, uniqueBadNames, cmpVersion } from "../lib/payload.js";

const $ = (id) => document.getElementById(id);
const ATLAS = "https://atlas.urbanpiper.com/";
let tab = null;
let data = null;

// ---------- small UI helpers ----------
let toastTimer;
function toast(msg, type = "ok") {
  const t = $("toast");
  t.textContent = msg;
  t.className = "toast show" + (type === "err" ? " err" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = "toast"), 2600);
}

function setStatus(kind, text) {
  $("status").className = "status " + kind;
  $("statusText").textContent = text;
}

document.addEventListener("click", (e) => {
  const b = e.target.closest(".btn");
  if (!b || b.disabled) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height);
  const s = document.createElement("span");
  s.className = "ripple";
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.appendChild(s);
  setTimeout(() => s.remove(), 600);
});

async function flashCopied(btn, label) {
  const lbl = btn.querySelector(".lbl");
  const old = lbl.textContent;
  btn.classList.add("ok");
  lbl.textContent = "\u2713 Copied";
  setTimeout(() => { btn.classList.remove("ok"); lbl.textContent = label || old; }, 1500);
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy"); ta.remove(); return ok;
  }
}

// ---------- talking to the Atlas page ----------
async function ask(type) {
  try { return await chrome.tabs.sendMessage(tab.id, { type }); }
  catch (e) { return { error: "NO_RECEIVER" }; }
}

function show(id, on) { $(id).classList.toggle("hidden", !on); }

function render() {
  const has = !!(data && data.payload);
  const bad = has ? uniqueBadNames(data.payload) : [];

  $("vOrder").textContent = has ? (data.orderId || "\u2014") : "\u2014";
  $("vSize").textContent = has ? (JSON.stringify(data.payload).length / 1024).toFixed(1) + " KB" : "\u2014";
  const vb = $("vBad");
  if (!has) { vb.textContent = "\u2014"; vb.className = "v"; }
  else if (bad.length) { vb.textContent = bad.length + " item" + (bad.length > 1 ? "s" : ""); vb.className = "v bad"; }
  else { vb.textContent = "None \u2713"; vb.className = "v good"; }

  $("btnCopy").disabled = !has;
  $("hint").classList.toggle("hidden", has);

  const stale = has && data.currentOrderId && data.orderId && data.currentOrderId !== data.orderId;
  const sb = $("staleBanner");
  sb.classList.toggle("hidden", !stale);
  if (stale) sb.textContent = `Ye payload order ${data.orderId} ka hai, page par ${data.currentOrderId} khula hai. Fetch dobara karo.`;

  // Merchant ID fix card
  show("fixCard", bad.length > 0);
  $("fixCount").textContent = bad.length;
  const list = $("fixList");
  const typed = {};
  list.querySelectorAll("input").forEach((i) => (typed[i.dataset.name] = i.value));
  list.textContent = "";
  bad.forEach((name, i) => {
    const row = document.createElement("div");
    row.className = "fix-item";
    row.style.animationDelay = i * 50 + "ms";
    const n = document.createElement("div");
    n.className = "fix-name"; n.textContent = name; n.title = name;
    const inp = document.createElement("input");
    inp.placeholder = "Correct ID"; inp.inputMode = "numeric"; inp.dataset.name = name;
    inp.value = typed[name] || "";
    row.append(n, inp);
    list.appendChild(row);
  });
}

// ---------- actions ----------
$("btnFetch").addEventListener("click", async () => {
  const b = $("btnFetch");
  b.classList.add("loading");
  $("btnFetch").querySelector(".lbl").textContent = "Fetching...";
  const r = await ask("AUTO_FETCH");
  b.classList.remove("loading");
  b.querySelector(".lbl").textContent = "Fetch Payload";
  if (r && r.ok) { data = r.state; render(); toast("Payload mil gaya"); }
  else if (r && r.error === "NO_RECEIVER") { show("ready", false); show("needRefresh", true); }
  else toast((r && r.error) || "Fetch nahi hua", "err");
});

$("btnCopy").addEventListener("click", async () => {
  if (!data || !data.payload) return;
  const ok = await copyText(JSON.stringify(data.payload));
  if (ok) { flashCopied($("btnCopy"), "Copy Payload"); toast("Compact payload copy ho gaya"); }
  else toast("Copy fail hua", "err");
});

$("btnReplace").addEventListener("click", async () => {
  if (!data || !data.payload) return;
  const values = {};
  $("fixList").querySelectorAll("input").forEach((i) => { if (i.value.trim()) values[i.dataset.name] = i.value.trim(); });
  if (!Object.keys(values).length) { toast("Pehle Correct ID bharo", "err"); return; }

  const clone = structuredClone(data.payload);
  let changed = 0;
  for (const [d, name, mk] of [...iterBad(clone)]) {
    if (values[name]) { d[mk] = toIdValue(values[name]); changed++; }
  }
  data = { ...data, payload: clone };
  const ok = await copyText(JSON.stringify(clone));
  const left = uniqueBadNames(clone).length;
  render();
  if (ok) {
    flashCopied($("btnReplace"), "Replace & Copy");
    toast(left ? `${changed} replace, ${left} item abhi -1 hai` : "Sab replace ho gaya, payload copy hua");
  } else toast("Copy fail hua", "err");
});

$("btnOpenAtlas").addEventListener("click", () => chrome.tabs.create({ url: ATLAS + "orders" }));
$("btnReload").addEventListener("click", () => { chrome.tabs.reload(tab.id); window.close(); });

// ---------- "What's new" modal (shows once) ----------
async function maybeAnnouncement() {
  const { pending, seen = [] } = await chrome.storage.local.get(["pending", "seen"]);
  if (!pending || seen.includes(pending.id)) return;

  $("mTitle").textContent = pending.title;
  $("mMsg").textContent = pending.message;
  const ul = $("mPoints");
  ul.textContent = "";
  (pending.points || []).forEach((p) => { const li = document.createElement("li"); li.textContent = p; ul.appendChild(li); });
  const img = $("mImg");
  if (pending.imageData) { img.src = pending.imageData; img.classList.remove("hidden"); img.onerror = () => img.classList.add("hidden"); }
  const link = $("mLink");
  if (pending.link) { link.href = pending.link; link.textContent = pending.linkText || "Details"; link.classList.remove("hidden"); }
  show("modal", true);

  $("mOk").onclick = async () => {
    const cur = (await chrome.storage.local.get("seen")).seen || [];
    if (!cur.includes(pending.id)) cur.push(pending.id);
    await chrome.storage.local.set({ seen: cur.slice(-50) });
    $("modal").classList.add("closing");
    setTimeout(() => { show("modal", false); $("modal").classList.remove("closing"); }, 200);
  };
}

// ---------- init ----------
(async function init() {
  const version = chrome.runtime.getManifest().version;
  $("ver").textContent = "v" + version;

  const { latestVersion } = await chrome.storage.local.get("latestVersion");
  if (latestVersion && cmpVersion(latestVersion, version) > 0) {
    const b = $("updateBanner");
    b.textContent = `v${latestVersion} available hai - Chrome apne aap update kar dega.`;
    b.classList.remove("hidden");
  }

  maybeAnnouncement();

  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const onAtlas = !!(tab && tab.url && tab.url.startsWith(ATLAS));
  if (!onAtlas) {
    setStatus("off", "Open Atlas");
    show("notAtlas", true);
    return;
  }
  const st = await ask("GET_STATE");
  if (st && st.error === "NO_RECEIVER") {
    setStatus("off", "Reload page");
    show("needRefresh", true);
    return;
  }
  setStatus("on", "Atlas connected");
  data = st;
  show("ready", true);
  render();
})();
