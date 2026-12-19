/**
 * Payload Extension - Background Service Worker
 * Author: Arman R Bhardwaj
 *
 * Periodically checks for backend updates so the whole team
 * receives the same one-time popup when a new version is published.
 */

const CURRENT_VERSION = "1.0.0";
const UPDATE_CHECK_URL = "https://raw.githubusercontent.com/example/payload-updates/main/version.json";
const CHECK_ALARM = "payload_update_check";

// Run once on install / update
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    // First install – show the welcome/update modal once
    chrome.storage.local.set({ updateShown_v1: false });
  }

  // Schedule daily silent check (team stays in sync)
  chrome.alarms.create(CHECK_ALARM, {
    delayInMinutes: 1,
    periodInMinutes: 60 * 12 // every 12 hours
  });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== CHECK_ALARM) return;

  try {
    const data = await fetchUpdate();
    if (data && isNewer(data.version, CURRENT_VERSION)) {
      // New version detected → reset the one-time flag
      // so the popup appears again for the team
      await chrome.storage.local.set({
        updateShown_v1: false,
        pendingUpdate: data
      });
    }
  } catch (e) {
    // Silent fail – network may be offline
  }
});

async function fetchUpdate() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(UPDATE_CHECK_URL, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    clearTimeout(timeout);
    return null;
  }
}

function isNewer(remote, current) {
  const r = remote.split(".").map(Number);
  const c = current.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((r[i] || 0) > (c[i] || 0)) return true;
    if ((r[i] || 0) < (c[i] || 0)) return false;
  }
  return false;
}
