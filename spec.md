# Specification: Browser URL Saver

**Interview date:** 2026-07-18
**Version:** 1.0

## Executive Summary

Build a local browser extension that captures all currently open tab URLs and saves them as timestamped sessions. The first version targets Chrome and Microsoft Edge using Manifest V3, stores data inside the browser, and allows export to a plain text file that can be opened in Notepad.

## Problem Statement

Users often have many useful tabs open across browser windows and need a fast way to preserve them before restarting, switching tasks, researching, or closing the browser. Bookmarking each tab manually is slow, and a normal website cannot access all open browser tabs.

## Goals

- Capture all open tabs from the current browser profile in one click.
- Save captures as named, timestamped sessions in browser-local storage.
- Let the user copy or download saved URLs as a `.txt` file.
- Let the user add a session to browser bookmarks, grouped into category subfolders.
- Let the user reopen all URLs from a saved session in the current browser window with one click.
- Keep a best-effort background autosave before window/browser shutdown.
- Keep the app installable and runnable without a server or build tooling.

## Target Users

- Primary user: a Windows desktop user who wants an easy "save all my open URLs" workflow.
- Secondary user: any Chrome or Edge user who wants lightweight session snapshots without signing in to a service.

## Functional Requirements

- The extension can read all normal open tabs after the user grants the `tabs` permission.
- The popup shows the current tab count.
- The user can save all open tabs as a timestamped session.
- Each saved session stores tab title, URL, window ID, pinned state, active state, and capture time.
- The user can view saved sessions in the popup.
- The user can copy a session's URLs to the clipboard.
- The user can download a session as a text file.
- The user can bookmark a session into a dedicated bookmarks folder with category subfolders.
- The user can reopen all URLs in a saved session as tabs in the current browser window with one click.
- The user can delete an old session.
- The user can export all saved sessions as a single text file.
- The extension keeps a recent background snapshot and attempts to create an autosaved session when the browser or a window closes.
- Invalid or browser-internal pages are kept when available but missing URLs are skipped.

## Non-Goals

- Directly writing to an arbitrary Notepad file path. Browser extensions cannot safely write anywhere on disk without native host integration.
- Cloud sync, accounts, or remote storage.
- Firefox support in the first version.
- Guaranteed capture during browser crashes, forced process termination, or OS shutdowns where Chrome/Edge immediately stops extensions.

## Technical Architecture

- **Manifest V3 extension** for Chrome and Edge.
- **Popup UI** implemented with static HTML, CSS, and JavaScript.
- **Chrome extension APIs**:
  - `chrome.tabs.query({})` for reading open tabs.
  - `chrome.storage.local` for saved sessions.
  - `chrome.downloads.download` for text file export.
  - `chrome.bookmarks.create(...)` for optional bookmark folder export.
  - `chrome.windows` and `chrome.runtime` lifecycle events for best-effort autosave.
- **No dependencies** and no build step.

## Data Model

```json
{
  "id": "2026-07-18T12-30-00-000Z",
  "createdAt": "2026-07-18T12:30:00.000Z",
  "name": "Saved tabs - 18 Jul 2026, 12:30",
  "tabCount": 12,
  "tabs": [
    {
      "title": "Example",
      "url": "https://example.com",
      "windowId": 1,
      "pinned": false,
      "active": false
    }
  ]
}
```

## User Experience

1. User loads the unpacked extension in Chrome or Edge.
2. User clicks the extension icon.
3. Popup shows the number of currently readable open tabs.
4. User clicks **Save All Tabs**.
5. A new saved session appears at the top of the list.
6. User can copy URLs, download a `.txt` file, or delete the session.
7. User can bookmark a saved session into a new bookmarks folder grouped by category.
8. User can reopen a saved session as new tabs in the current browser window.

## Edge Cases

| Scenario | Expected Behavior |
| --- | --- |
| No tabs with readable URLs | Show a clear empty-state message and do not create an empty session. |
| Clipboard write fails | Show an error and keep the saved data intact. |
| Download fails | Show an error and keep the saved data intact. |
| Storage is unavailable | Show an error instead of silently losing data. |
| Many tabs are open | Save the session and keep the popup responsive for typical browser limits. |
| URL does not match a known category | Place the bookmark in `Other`. |
| Browser closes normally | Background service worker attempts to save the latest known tab snapshot. |
| Browser crashes or is force killed | Autosave may not run; last manually saved sessions remain intact. |

## Security and Privacy

- All data stays local to the browser profile unless the user exports it.
- No network requests are made by the extension.
- Permissions are limited to `tabs`, `storage`, `downloads`, and `bookmarks`.
- Exported text files may contain sensitive URLs, so filenames are descriptive but not content-derived.

## Testing Strategy

- Static validation of `manifest.json` as JSON.
- Manual extension load test in Chrome or Edge developer mode.
- Manual flow test: save tabs, copy URLs, download one session, export all sessions, delete a session.

## Deployment

Initial deployment is local unpacked extension loading:

1. Open `chrome://extensions` or `edge://extensions`.
2. Enable Developer mode.
3. Choose **Load unpacked**.
4. Select this repository directory.

Future deployment can package the extension as a ZIP for manual installation or Chrome Web Store submission.
