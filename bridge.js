// Content script (isolated world): stores the captured payload, talks to the popup,
// auto-clicks Webhooks > Order placed, and shows the one-time "What's new" overlay.
(() => {
  let latest = null;
  let waiters = [];

  const orderIdFromUrl = () => (location.pathname.match(/\/orders\/online\/(\d+)/) || [])[1] || null;

  function findPayload(obj) {
    if (Array.isArray(obj)) {
      for (const v of obj) { const r = findPayload(v); if (r) return r; }
    } else if (obj && typeof obj === "object") {
      if ("customer" in obj && "order" in obj) return obj;
      for (const v of Object.values(obj)) { const r = findPayload(v); if (r) return r; }
    } else if (typeof obj === "string" && obj.trim().startsWith("{") && obj.includes('"customer"')) {
      try { return findPayload(JSON.parse(obj)); } catch (e) { return null; }
    }
    return null;
  }

  function accept(text) {
    try {
      const found = findPayload(JSON.parse(text));
      if (!found) return false;
      latest = { payload: found, orderId: orderIdFromUrl(), capturedAt: Date.now() };
      waiters.splice(0).forEach((w) => w(latest));
      return true;
    } catch (e) { return false; }
  }

  window.addEventListener("message", (e) => {
    const m = e.data;
    if (e.source !== window || !m || m.__payloadExt !== true || m.type !== "RAW") return;
    accept(m.text);
  });

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => (s || "").replace(/\s+/g, " ").trim().toLowerCase();

  function findByText(text) {
    const t = text.toLowerCase();
    const c = [...document.querySelectorAll('a,button,li,span,div,p,h3,h4,[role="tab"],[role="button"]')]
      .filter((el) => norm(el.textContent) === t && el.offsetParent !== null);
    c.sort((a, b) => a.querySelectorAll("*").length - b.querySelectorAll("*").length);
    return c[0] || null;
  }

  async function waitFor(text, ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const el = findByText(text);
      if (el) return el;
      await sleep(250);
    }
    return null;
  }

  function scanDom() {
    for (const el of document.querySelectorAll("pre, code, [class*=payload], [class*=json]")) {
      const t = (el.innerText || "").trim();
      if (t.startsWith("{") && t.includes('"customer"') && accept(t)) return true;
    }
    return false;
  }

  async function autoFetch() {
    latest = null;
    let op = findByText("order placed");
    if (!op) {
      const wh = await waitFor("webhooks", 6000);
      if (!wh) return { ok: false, error: "Webhooks tab nahi mila. Order detail page kholo." };
      wh.click();
      await sleep(1500);
      op = await waitFor("order placed", 6000);
    }
    if (!op) return { ok: false, error: "'Order placed' nahi mila." };

    const got = new Promise((res) => { waiters.push(res); setTimeout(() => res(null), 8000); });
    op.click();
    let r = await got;
    if (!r && scanDom()) r = latest;
    return r ? { ok: true, state: state() } : { ok: false, error: "Payload capture nahi hua. Dobara try karo." };
  }

  const state = () => ({
    payload: latest ? latest.payload : null,
    orderId: latest ? latest.orderId : null,
    capturedAt: latest ? latest.capturedAt : null,
    currentOrderId: orderIdFromUrl()
  });

  chrome.runtime.onMessage.addListener((msg, _s, send) => {
    if (msg && msg.type === "GET_STATE") { send(state()); return; }
    if (msg && msg.type === "AUTO_FETCH") { autoFetch().then(send); return true; }
  });

  // ---------------- one-time "What's new" overlay ----------------
  let host = null;

  const CSS = `
  :host{all:initial}
  .wrap{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;
    background:rgba(15,28,26,.45);backdrop-filter:blur(4px);font:14px/1.5 "Segoe UI",system-ui,sans-serif;
    animation:fade .25s ease both}
  .card{width:min(420px,92vw);background:#fff;color:#1E2D2B;border-radius:18px;overflow:hidden;
    box-shadow:0 24px 60px rgba(0,0,0,.28);animation:pop .4s cubic-bezier(.2,.9,.3,1.2) both}
  .img{width:100%;display:block;max-height:190px;object-fit:cover}
  .body{padding:18px 20px 20px}
  .chip{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.06em;color:#fff;
    background:linear-gradient(135deg,#2E8B7E,#3A7CA5);padding:3px 10px;border-radius:99px}
  h2{margin:10px 0 4px;font-size:18px}
  p{margin:0;color:#5E706D}
  ul{margin:12px 0 0;padding:0;list-style:none}
  li{padding:4px 0 4px 22px;position:relative}
  li:before{content:"";position:absolute;left:2px;top:11px;width:8px;height:8px;border-radius:50%;background:#2E8B7E}
  .row{display:flex;gap:10px;margin-top:18px}
  button,a.btn{flex:1;border:0;border-radius:11px;padding:10px 14px;font:600 14px inherit;cursor:pointer;text-align:center;
    text-decoration:none;color:#fff;background:linear-gradient(135deg,#2E8B7E,#3A7CA5);transition:transform .15s,box-shadow .15s}
  button:hover,a.btn:hover{transform:translateY(-1px);box-shadow:0 6px 16px rgba(46,139,126,.35)}
  a.btn.alt{background:#E3F1EE;color:#236F65}
  .by{margin-top:14px;text-align:center;font-size:12px;color:#8FA09C}
  @keyframes fade{from{opacity:0}to{opacity:1}}
  @keyframes pop{from{opacity:0;transform:translateY(14px) scale(.94)}to{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

  function el(tag, props = {}, children = []) {
    const n = document.createElement(tag);
    Object.assign(n, props);
    children.forEach((c) => n.appendChild(c));
    return n;
  }

  function removeOverlay() { if (host) { host.remove(); host = null; } }

  async function dismiss(id) {
    const { seen = [] } = await chrome.storage.local.get("seen");
    if (!seen.includes(id)) seen.push(id);
    await chrome.storage.local.set({ seen: seen.slice(-50) });
    removeOverlay();
  }

  function showOverlay(a) {
    if (host || !a) return;
    host = el("div");
    const root = host.attachShadow({ mode: "open" });
    root.appendChild(el("style", { textContent: CSS }));

    const img = a.imageData || "";
    const body = el("div", { className: "body" }, [
      el("span", { className: "chip", textContent: "NEW UPDATE" }),
      el("h2", { textContent: a.title }),
      el("p", { textContent: a.message })
    ]);
    if (a.points && a.points.length) {
      body.appendChild(el("ul", {}, a.points.map((p) => el("li", { textContent: p }))));
    }
    const row = el("div", { className: "row" });
    if (a.link) row.appendChild(el("a", { className: "btn alt", href: a.link, target: "_blank", rel: "noopener", textContent: a.linkText || "Details" }));
    row.appendChild(el("button", { textContent: "Got it", onclick: () => dismiss(a.id) }));
    body.appendChild(row);
    body.appendChild(el("div", { className: "by", textContent: "Payload \u2022 Arman R Bhardwaj" }));

    const card = el("div", { className: "card" });
    if (img) card.appendChild(el("img", { className: "img", src: img, alt: "", onerror: function () { this.remove(); } }));
    card.appendChild(body);
    const wrap = el("div", { className: "wrap" }, [card]);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) dismiss(a.id); });
    root.appendChild(wrap);
    document.documentElement.appendChild(host);
  }

  async function maybeShow() {
    const { pending, seen = [] } = await chrome.storage.local.get(["pending", "seen"]);
    if (pending && !seen.includes(pending.id)) showOverlay(pending);
  }

  const start = () => setTimeout(maybeShow, 1200);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  chrome.storage.onChanged.addListener((ch) => {
    if (ch.pending && ch.pending.newValue) { removeOverlay(); maybeShow(); }
    if (ch.seen && host) maybeShow().then(() => {});
    if (ch.seen) {
      chrome.storage.local.get(["pending"]).then(({ pending }) => {
        if (pending && (ch.seen.newValue || []).includes(pending.id)) removeOverlay();
      });
    }
  });
})();
