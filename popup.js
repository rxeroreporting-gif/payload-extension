/**
 * Payload Extension - Popup Logic
 * Author: Arman R Bhardwaj
 */

const CURRENT_VERSION = "1.0.0";

// Simple backend version endpoint (replace with your real URL later)
// Example: a GitHub raw JSON or your own server
const UPDATE_CHECK_URL = "https://raw.githubusercontent.com/example/payload-updates/main/version.json";

// Fallback local update data (used when backend is unreachable)
const LOCAL_UPDATE = {
  version: "1.0.0",
  title: "Payload 1.0.0 is live",
  notes: [
    "Clean professional interface",
    "One-time team update alerts",
    "Comfort color system",
    "Smooth micro-interactions"
  ],
  image: null
};

document.addEventListener("DOMContentLoaded", async () => {
  const versionBadge = document.getElementById("versionBadge");
  const statusText = document.getElementById("statusText");
  const btnCheckUpdate = document.getElementById("btnCheckUpdate");
  const btnOpenGuide = document.getElementById("btnOpenGuide");
  const updateModal = document.getElementById("updateModal");
  const closeModal = document.getElementById("closeModal");
  const btnGotIt = document.getElementById("btnGotIt");
  const updateTitle = document.getElementById("updateTitle");
  const updateList = document.getElementById("updateList");

  versionBadge.textContent = `v${CURRENT_VERSION}`;

  // ---- One-time update popup logic ----
  const shown = await getStorage("updateShown_v1");
  if (!shown) {
    // Show once for the whole team (local storage)
    showUpdateModal(LOCAL_UPDATE);
  }

  // Close handlers
  closeModal.addEventListener("click", () => hideUpdateModal(true));
  btnGotIt.addEventListener("click", () => hideUpdateModal(true));
  updateModal.addEventListener("click", (e) => {
    if (e.target === updateModal) hideUpdateModal(true);
  });

  // Manual check
  btnCheckUpdate.addEventListener("click", async () => {
    statusText.textContent = "Checking for updates…";
    btnCheckUpdate.disabled = true;

    try {
      const data = await checkRemoteUpdate();
      if (data && isNewer(data.version, CURRENT_VERSION)) {
        showUpdateModal(data);
        statusText.textContent = "New update found";
      } else {
        statusText.textContent = "You are on the latest version";
        setTimeout(() => {
          statusText.textContent = "All systems ready";
        }, 2200);
      }
    } catch (err) {
      statusText.textContent = "Could not reach update server";
      setTimeout(() => {
        statusText.textContent = "All systems ready";
      }, 2500);
    } finally {
      btnCheckUpdate.disabled = false;
    }
  });

  btnOpenGuide.addEventListener("click", () => {
    statusText.textContent = "Guide coming soon";
    setTimeout(() => {
      statusText.textContent = "All systems ready";
    }, 1800);
  });

  // ---- Helpers ----
  function showUpdateModal(data) {
    updateTitle.textContent = data.title || `Payload ${data.version}`;
    updateList.innerHTML = "";
    (data.notes || []).forEach((note) => {
      const li = document.createElement("li");
      li.textContent = note;
      updateList.appendChild(li);
    });
    updateModal.classList.add("show");
  }

  function hideUpdateModal(markAsShown) {
    updateModal.classList.remove("show");
    if (markAsShown) {
      setStorage("updateShown_v1", true);
    }
  }

  async function checkRemoteUpdate() {
    // Try remote first
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(UPDATE_CHECK_URL, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        return await res.json();
      }
    } catch (_) {
      // fall through to local
    }
    return LOCAL_UPDATE;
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

  function getStorage(key) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result) => resolve(result[key] || false));
    });
  }

  function setStorage(key, value) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, resolve);
    });
  }
});
