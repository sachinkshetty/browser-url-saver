# Browser URL Saver

A small Chrome/Edge extension that saves all currently open browser tab URLs into local browser storage, can add them to bookmarks, can reopen a saved session, and can export them as text files for Notepad.

## Install Locally

1. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this folder: `D:\GitHub\browser-url-saver`.
5. Pin the extension if you want quick access.

## Use

1. Click the extension icon.
2. Click **Save All Tabs**.
3. Click **Save + Bookmark** when you also want the current tabs added to browser bookmarks.
4. Use **Open**, **Bookmark**, **Copy**, **Download**, or **Delete** on any saved session.
5. Use **Export All** to download every saved session as one text file.

## Notes

- The extension stores sessions locally in the browser profile.
- Bookmarks are added inside a folder named `URL Saver - ...` and grouped into category subfolders such as Development, Communication, Media, Shopping, Finance, Travel, Reading and Learning, Work and Productivity, Social, Local Files, and Other.
- Saved sessions can be reopened as new tabs in the current browser window with one click using **Open**.
- The extension keeps a recent background snapshot and tries to autosave before window/browser shutdown. Browser extensions cannot guarantee this for crashes, forced kills, or OS shutdowns where Chrome/Edge stops extensions immediately.
- Downloaded `.txt` files can be opened in Notepad.
- A browser extension cannot directly write into an arbitrary existing Notepad file without a separate native desktop helper.
