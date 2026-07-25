const STORAGE_KEY = "urlSaverSessions";

const elements = {
  tabCount: document.querySelector("#tabCount"),
  refreshTabs: document.querySelector("#refreshTabs"),
  saveTabs: document.querySelector("#saveTabs"),
  saveTabsBookmark: document.querySelector("#saveTabsBookmark"),
  exportAll: document.querySelector("#exportAll"),
  status: document.querySelector("#status"),
  sessionCount: document.querySelector("#sessionCount"),
  sessions: document.querySelector("#sessions"),
  template: document.querySelector("#sessionTemplate")
};

document.addEventListener("DOMContentLoaded", init);

function init() {
  elements.refreshTabs.addEventListener("click", refreshTabCount);
  elements.saveTabs.addEventListener("click", () => saveOpenTabs({ bookmark: false }));
  elements.saveTabsBookmark.addEventListener("click", () => saveOpenTabs({ bookmark: true }));
  elements.exportAll.addEventListener("click", exportAllSessions);
  refreshTabCount();
  renderSessions();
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

async function refreshTabCount() {
  try {
    const tabs = await queryOpenTabs();
    elements.tabCount.textContent = `${tabs.length} readable open tab${tabs.length === 1 ? "" : "s"}`;
    setStatus("");
  } catch (error) {
    setStatus(`Could not read tabs: ${error.message}`, true);
    elements.tabCount.textContent = "Tab count unavailable";
  }
}

async function saveOpenTabs(options = { bookmark: false }) {
  try {
    const tabs = await queryOpenTabs();
    if (tabs.length === 0) {
      setStatus("No readable tabs found.", true);
      return;
    }

    const createdAt = new Date();
    const session = {
      id: createdAt.toISOString().replace(/[:.]/g, "-"),
      createdAt: createdAt.toISOString(),
      name: `Saved tabs - ${formatDateTime(createdAt)}`,
      tabCount: tabs.length,
      tabs
    };

    const sessions = await getSessions();
    sessions.unshift(session);
    await setSessions(sessions);
    if (options.bookmark) {
      await bookmarkSession(session);
    }

    setStatus(`Saved ${tabs.length} tab${tabs.length === 1 ? "" : "s"}${options.bookmark ? " and added bookmarks" : ""}.`);
    renderSessions();
  } catch (error) {
    setStatus(`Save failed: ${error.message}`, true);
  }
}

async function renderSessions() {
  try {
    const sessions = await getSessions();
    elements.sessionCount.textContent = String(sessions.length);
    elements.sessions.replaceChildren();

    if (sessions.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "No saved sessions yet.";
      elements.sessions.append(empty);
      return;
    }

    for (const session of sessions) {
      elements.sessions.append(createSessionNode(session));
    }
  } catch (error) {
    setStatus(`Could not load saved sessions: ${error.message}`, true);
  }
}

function createSessionNode(session) {
  const node = elements.template.content.firstElementChild.cloneNode(true);
  const title = node.querySelector("h3");
  const meta = node.querySelector("p");
  const open = node.querySelector(".open");
  const bookmark = node.querySelector(".bookmark");
  const copy = node.querySelector(".copy");
  const download = node.querySelector(".download");
  const remove = node.querySelector(".delete");

  title.textContent = session.name;
  meta.textContent = `${session.tabCount} tab${session.tabCount === 1 ? "" : "s"} captured`;

  open.addEventListener("click", () => openSession(session));
  bookmark.addEventListener("click", () => saveSessionBookmarks(session));
  copy.addEventListener("click", () => copySession(session));
  download.addEventListener("click", () => downloadSession(session));
  remove.addEventListener("click", () => deleteSession(session.id));

  return node;
}

async function openSession(session) {
  try {
    const urls = getOpenableSessionUrls(session);
    if (urls.length === 0) {
      setStatus("No URLs to open.", true);
      return;
    }

    const window = await getTargetWindow();
    const firstUrl = urls.shift();
    await chrome.tabs.create({ windowId: window.id, url: firstUrl, active: true });
    for (const url of urls) {
      await chrome.tabs.create({ windowId: window.id, url, active: false });
    }
    setStatus(`Opened ${urls.length + 1} tab${urls.length === 0 ? "" : "s"}.`);
  } catch (error) {
    setStatus(`Open failed: ${error.message}`, true);
  }
}

async function getTargetWindow() {
  try {
    return await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
  } catch {
    return chrome.windows.getCurrent();
  }
}

async function saveSessionBookmarks(session) {
  try {
    await bookmarkSession(session);
    setStatus("Added session to bookmarks.");
  } catch (error) {
    setStatus(`Bookmark failed: ${error.message}`, true);
  }
}

async function copySession(session) {
  try {
    await navigator.clipboard.writeText(formatSessionText(session));
    setStatus("Copied session URLs.");
  } catch (error) {
    setStatus(`Copy failed: ${error.message}`, true);
  }
}

async function downloadSession(session) {
  try {
    await downloadTextFile(formatSessionText(session), `${session.id}-urls.txt`);
    setStatus("Downloaded session text file.");
  } catch (error) {
    setStatus(`Download failed: ${error.message}`, true);
  }
}

async function exportAllSessions() {
  try {
    const sessions = await getSessions();
    if (sessions.length === 0) {
      setStatus("No saved sessions to export.", true);
      return;
    }

    const text = sessions.map(formatSessionText).join("\n\n");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await downloadTextFile(text, `url-saver-all-${stamp}.txt`);
    setStatus("Exported all saved sessions.");
  } catch (error) {
    setStatus(`Export failed: ${error.message}`, true);
  }
}

async function deleteSession(sessionId) {
  try {
    const sessions = await getSessions();
    await setSessions(sessions.filter((session) => session.id !== sessionId));
    setStatus("Deleted saved session.");
    renderSessions();
  } catch (error) {
    setStatus(`Delete failed: ${error.message}`, true);
  }
}

async function bookmarkSession(session) {
  const folder = await chrome.bookmarks.create({
    title: `URL Saver - ${session.name}`
  });
  const categoryFolders = new Map();

  for (const tab of session.tabs) {
    if (isBookmarkableUrl(tab.url)) {
      const category = categorizeTab(tab);
      let parentId = categoryFolders.get(category);
      if (!parentId) {
        const categoryFolder = await chrome.bookmarks.create({
          parentId: folder.id,
          title: category
        });
        parentId = categoryFolder.id;
        categoryFolders.set(category, parentId);
      }

      await chrome.bookmarks.create({
        parentId,
        title: tab.title || tab.url,
        url: tab.url
      });
    }
  }

  return folder;
}

function isBookmarkableUrl(url) {
  return /^https?:\/\//i.test(url) || /^file:\/\//i.test(url);
}

function categorizeTab(tab) {
  if (/^file:\/\//i.test(tab.url)) {
    return "Local Files";
  }

  let hostname = "";
  let pathname = "";
  try {
    const parsed = new URL(tab.url);
    hostname = parsed.hostname.replace(/^www\./i, "").toLowerCase();
    pathname = parsed.pathname.toLowerCase();
  } catch {
    return "Other";
  }

  const searchable = `${hostname} ${pathname} ${tab.title || ""}`.toLowerCase();

  if (matchesAny(searchable, ["github", "gitlab", "bitbucket", "stackoverflow", "developer.", "docs.", "api.", "localhost", "127.0.0.1", "npmjs", "pypi", "microsoft.com/en-us/dotnet"])) {
    return "Development";
  }

  if (matchesAny(searchable, ["mail.google", "outlook", "teams.microsoft", "slack", "discord", "zoom.us", "meet.google", "linkedin.com/messaging", "whatsapp"])) {
    return "Communication";
  }

  if (matchesAny(searchable, ["youtube", "netflix", "spotify", "twitch", "vimeo", "soundcloud", "podcast", "imdb"])) {
    return "Media";
  }

  if (matchesAny(searchable, ["amazon", "ebay", "etsy", "shop", "cart", "checkout", "product", "store", "walmart", "target"])) {
    return "Shopping";
  }

  if (matchesAny(searchable, ["bank", "paypal", "stripe", "wise", "revolut", "coinbase", "finance", "invoice", "billing", "accounting"])) {
    return "Finance";
  }

  if (matchesAny(searchable, ["maps.google", "booking", "airbnb", "tripadvisor", "expedia", "flight", "hotel", "travel", "trainline", "uber"])) {
    return "Travel";
  }

  if (matchesAny(searchable, ["wikipedia", "medium", "substack", "coursera", "udemy", "khanacademy", "learn", "tutorial", "course", "research", "paper", "docs"])) {
    return "Reading and Learning";
  }

  if (matchesAny(searchable, ["notion", "trello", "asana", "jira", "linear", "calendar", "drive.google", "docs.google", "sheets.google", "office.com", "todoist"])) {
    return "Work and Productivity";
  }

  if (matchesAny(searchable, ["x.com", "twitter", "facebook", "instagram", "reddit", "tiktok", "pinterest", "linkedin.com"])) {
    return "Social";
  }

  return "Other";
}

function matchesAny(value, needles) {
  return needles.some((needle) => value.includes(needle));
}

function getOpenableSessionUrls(session) {
  return session.tabs
    .map((tab) => tab.url)
    .filter(isOpenableUrl);
}

function isOpenableUrl(url) {
  return /^https?:\/\//i.test(url) || /^file:\/\//i.test(url);
}

function getSessions() {
  return chrome.storage.local.get({ [STORAGE_KEY]: [] }).then((result) => result[STORAGE_KEY]);
}

function setSessions(sessions) {
  return chrome.storage.local.set({ [STORAGE_KEY]: sessions });
}

function formatSessionText(session) {
  const lines = [
    session.name,
    `Captured: ${formatDateTime(new Date(session.createdAt))}`,
    `Tabs: ${session.tabCount}`,
    ""
  ];

  for (const tab of session.tabs) {
    lines.push(tab.title);
    lines.push(tab.url);
    lines.push("");
  }

  return lines.join("\n").trimEnd();
}

async function downloadTextFile(text, filename) {
  const blob = new Blob([text], { type: "text/plain" });
  const url = URL.createObjectURL(blob);

  try {
    await chrome.downloads.download({
      url,
      filename,
      saveAs: true,
      conflictAction: "uniquify"
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function formatDateTime(date) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

function setStatus(message, isError = false) {
  elements.status.textContent = message;
  elements.status.classList.toggle("error", isError);
}
