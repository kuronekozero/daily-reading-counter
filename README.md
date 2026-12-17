# Daily Reading Counter

> **Track how many characters, words, and pages you actually read across the web each day — without breaking focus.**

![Version](https://img.shields.io/badge/version-v1.0.0-1d4ed8?style=flat-square)
![Manifest](https://img.shields.io/badge/Manifest-V3-18181b?style=flat-square)
![Offline](https://img.shields.io/badge/privacy-100%25%20offline-15803d?style=flat-square)
![Browsers](https://img.shields.io/badge/Chromium-Chrome%20%7C%20Brave%20%7C%20Edge%20%7C%20Arc-52525b?style=flat-square)

---

## Why It Exists

Most word-counter extensions only measure one highlighted snippet and forget it immediately. **Daily Reading Counter** was built for people who read articles, docs, and essays all day and want a quiet, honest total of what they actually finished—accumulated per page, ranked from most-read to least-read, and kept completely offline.

---

## Screenshots

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/popup-light.png" alt="Daily Reading Counter popup in light mode" width="100%" />
      <br /><sub><b>Light Mode</b> · Ranked pages & quick-log</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/popup-dark.png" alt="Daily Reading Counter popup in dark mode" width="100%" />
      <br /><sub><b>Dark Mode</b> · Instant header toggle</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/settings.png" alt="Daily Reading Counter settings menu" width="100%" />
      <br /><sub><b>Settings</b> · Day rollover & page size</sub>
    </td>
  </tr>
</table>

---

## Key Features

- **2-Click Logging:** Highlight text -> right-click **Log Read Text**, or open the popup and click **Log**. An unobtrusive on-page toast confirms what was added and disappears automatically.
- **Same-Page Accumulation:** Log multiple sections from a long article and they merge under one ranked entry instead of creating duplicates.
- **Chars, Multilingual Words & Pages:** Tracks characters (`With spaces` / `No spaces`), accurate word counts across European and CJK scripts (Japanese, Chinese, Korean via `Intl.Segmenter`), and equivalent reading pages.
- **Custom Day Rollover:** Set when your "new day" begins (e.g., `4:00 AM`) so late-night reading stays on today's total.
- **Configurable Page Length:** Set how many characters count as 1 page (defaults to `1,500`).
- **Live Toolbar Badge & History:** Compact badge count (`4.2k`) on the toolbar icon, past-day navigation, **Undo**, single-site delete, **Copy summary**, and **Export CSV**.
- **Light & Dark Themes:** One-click sun/moon toggle in the popup header.

---

## Install (30 Seconds)

1. Clone or download this repository.
2. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the [`extension/`](./extension) folder.

Pin **Daily Reading Counter** to your toolbar to keep your live daily count visible.

---

## Privacy

`100% offline.` Zero accounts, zero telemetry, zero external requests. All reading logs and settings stay locally in `chrome.storage.local`.

---

## Repository Structure

```text
├── extension/            # Ready-to-load Manifest V3 extension
│   ├── manifest.json
│   ├── background.js
│   ├── popup.html / .css / .js
│   ├── shared/tracker.js # Counting, CJK segmentation & day-rollover logic
│   └── icons/
├── docs/screenshots/     # Addon preview screenshots
├── tests/                # Unit tests (node:test)
└── src/                  # Interactive web preview & sandbox
```
