// Runs inside the Atlas page (MAIN world): listens to JSON responses and
// forwards the ones that look like an order payload to the extension.
(() => {
  if (window.__payloadExtHooked) return;
  window.__payloadExtHooked = true;

  const looks = (t) => typeof t === "string" && t.length > 50 &&
    t.includes('"customer"') && t.includes('"order"');
  const send = (text) => {
    try { if (looks(text)) window.postMessage({ __payloadExt: true, type: "RAW", text }, "*"); } catch (e) {}
  };

  const origFetch = window.fetch;
  window.fetch = function (...args) {
    const p = origFetch.apply(this, args);
    p.then((r) => {
      try {
        const ct = r.headers.get("content-type") || "";
        if (ct.includes("json") || ct.includes("text")) r.clone().text().then(send).catch(() => {});
      } catch (e) {}
    }).catch(() => {});
    return p;
  };

  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener("load", () => {
      try { if (this.responseType === "" || this.responseType === "text") send(this.responseText); } catch (e) {}
    });
    return origSend.apply(this, args);
  };
})();
