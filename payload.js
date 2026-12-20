// Shared payload helpers (same logic as the Python script)
export const NO_NAME = "(item name nahi mila)";
const MERCHANT_KEYS = ["merchant_id", "merchantId", "merchantid"];
const TITLE_KEYS = ["title", "item_name", "itemName", "item_title"];

export function merchantKey(d) {
  for (const k of MERCHANT_KEYS) {
    if (k in d && String(d[k]).trim() === "-1") return k;
  }
  return null;
}

// Yields [dict, itemTitle, merchantKey] for every dict whose merchant id is -1.
// Merchant id often sits inside the item's "category" (which only has "name"),
// so the item name comes from the nearest parent that has a "title".
export function* iterBad(obj, owner = NO_NAME) {
  if (Array.isArray(obj)) {
    for (const v of obj) yield* iterBad(v, owner);
    return;
  }
  if (obj && typeof obj === "object") {
    for (const k of TITLE_KEYS) {
      const v = obj[k];
      if (typeof v === "string" && v.trim()) { owner = v.trim(); break; }
    }
    const mk = merchantKey(obj);
    if (mk) {
      let name = owner;
      if (name === NO_NAME && typeof obj.name === "string" && obj.name.trim()) name = obj.name.trim();
      yield [obj, name, mk];
    }
    for (const v of Object.values(obj)) yield* iterBad(v, owner);
  }
}

export function toIdValue(text) {
  const t = String(text).trim();
  if (/^\d+$/.test(t)) {
    const n = Number(t);
    if (Number.isSafeInteger(n)) return n;
  }
  return t;
}

export function uniqueBadNames(payload) {
  const names = [];
  for (const [, name] of iterBad(payload)) if (!names.includes(name)) names.push(name);
  return names;
}

export function cmpVersion(a, b) {
  const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}
