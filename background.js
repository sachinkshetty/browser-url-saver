const STORAGE_KEY = "urlSaverSessions";
const SNAPSHOT_KEY = "urlSaverLastOpenTabs";
const LAST_AUTOSAVE_KEY = "urlSaverLastAutosaveSignature";

let snapshotTimer;

chrome.runtime.onInstalled.addListener(() => {
  scheduleSnapshot();
});

chrome.runtime.onStartup.addListener(() => {
  scheduleSnapshot();
});

chrome.runtime.onSuspend.addListener(() => {
  saveAutosession("Browser shutdown autosave");
});

chrome.tabs.onCreated.addListener(scheduleSnapshot);
chrome.tabs.onUpdated.addListener(scheduleSnapshot);
chrome.tabs.onMoved.addListener(scheduleSnapshot);
chrome.tabs.onAttached.addListener(scheduleSnapshot);
chrome.tabs.onDetached.addListener(scheduleSnapshot);
chrome.tabs.onRemoved.addListener((tabId, removeInfo) => {
  if (removeInfo.isWindowClosing) {
    saveAutosession("Window or browser close autosave");
  } else {
    scheduleSnapshot();
  }
});

chrome.windows.onCreated.addListener(scheduleSnapshot);
chrome.windows.onRemoved.addListener(() => {
  saveAutosession("Window or browser close autosave");
});

function scheduleSnapshot() {
  clearTimeout(snapshotTimer);
  snapshotTimer = setTimeout(captureSnapshot, 500);
}

async function captureSnapshot() {
  try {
    const tabs = await queryOpenTabs();
    if (tabs.length > 0) {
      await chrome.storage.local.set({ [SNAPSHOT_KEY]: tabs });
    }
  } catch {
    // Background snapshots are best effort. Popup actions report user-visible failures.
  }
}

async function saveAutosession(reason) {
  try {
    const stored = await chrome.storage.local.get({
      [SNAPSHOT_KEY]: [],
      [STORAGE_KEY]: [],
      [LAST_AUTOSAVE_KEY]: ""
    });
    const tabs = stored[SNAPSHOT_KEY];
    if (!Array.isArray(tabs) || tabs.length === 0) {
      return;
    }

    const signature = tabs.map((tab) => tab.url).join("\n");
    if (signature === stored[LAST_AUTOSAVE_KEY]) {
      return;
    }

    const createdAt = new Date();
    const session = createSession(tabs, createdAt, reason);
    await chrome.storage.local.set({
      [STORAGE_KEY]: [session, ...stored[STORAGE_KEY]],
      [LAST_AUTOSAVE_KEY]: signature
    });
  } catch {
    // Chrome may stop the service worker quickly during shutdown. This is best effort.
  }
}

async function queryOpenTabs() {
  const tabs = await chrome.tabs.query({});
  return tabs
    .filter((tab) => typeof tab.url === "string" && tab.url.length > 0)
    .map((tab) => ({
      title: tab.title || "Untitled",
      url: tab.url,
      windowId: tab.windowId,
      pinned: Boolean(tab.pinned),
      active: Boolean(tab.active)
    }));
}

function createSession(tabs, createdAt, prefix) {
  return {
    id: createdAt.toISOString().replace(/[:.]/g, "-"),
    createdAt: createdAt.toISOString(),
    name: `${prefix} - ${formatDateTime(createdAt)}`,
    tabCount: tabs.length,
    tabs
  };
}

function formatDateTime(date) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}
