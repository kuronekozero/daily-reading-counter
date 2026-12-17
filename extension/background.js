import {
  STORAGE_KEY,
  formatBadgeCount,
  getDayStats,
  getLocalDateKey,
  logSelection,
  normalizeDayStartHour,
  sanitizeState,
} from './shared/tracker.js';

const CONTEXT_MENU_ID = 'daily-reading-counter-log-selection';
const DAY_ROLLOVER_ALARM_NAME = 'daily-reading-counter-day-rollover';

async function loadState() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return sanitizeState(result[STORAGE_KEY]);
}

async function saveState(state) {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
}

async function updateBadge(stateOverride = null) {
  try {
    const state = stateOverride || (await loadState());
    const todayKey = getLocalDateKey(new Date(), state.dayStartHour);
    const stats = getDayStats(state, todayKey);
    const badgeText = formatBadgeCount(stats.totalChars);

    await chrome.action.setBadgeText({ text: badgeText });
    await chrome.action.setBadgeBackgroundColor({ color: '#1D4ED8' });
    if (chrome.action.setBadgeTextColor) {
      await chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
    }
  } catch {
    // Ignore transient badge errors on shutdown
  }
}

function ensureContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: 'Log Read Text',
      contexts: ['selection'],
    });
  });
}

async function scheduleDayRolloverRefresh(dayStartHourOverride = null) {
  const state = dayStartHourOverride === null ? await loadState() : null;
  const rolloverHour = normalizeDayStartHour(
    dayStartHourOverride !== null ? dayStartHourOverride : state?.dayStartHour
  );

  const now = new Date();
  const nextRollover = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    rolloverHour,
    0,
    5
  );
  if (nextRollover.getTime() <= now.getTime()) {
    nextRollover.setDate(nextRollover.getDate() + 1);
  }

  await chrome.alarms.clear(DAY_ROLLOVER_ALARM_NAME);
  chrome.alarms.create(DAY_ROLLOVER_ALARM_NAME, {
    when: nextRollover.getTime(),
    periodInMinutes: 24 * 60,
  });
}

async function readSelectionFromTab(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const sel = window.getSelection();
        const text = sel ? sel.toString() : '';
        if (text && text.trim()) return text;

        const active = document.activeElement;
        if (
          active &&
          (active.tagName === 'TEXTAREA' ||
            (active.tagName === 'INPUT' &&
              /^(text|search|url|email|tel)$/i.test(active.type)))
        ) {
          const start = active.selectionStart ?? 0;
          const end = active.selectionEnd ?? 0;
          if (end > start) {
            return active.value.slice(start, end);
          }
        }
        return '';
      },
    });
    return results?.[0]?.result || '';
  } catch {
    return '';
  }
}

async function showOnPageToast(tabId, primaryText, secondaryText = '') {
  if (!tabId) return;
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      args: [primaryText, secondaryText],
      func: (primary, secondary) => {
        const HOST_ID = 'daily-reading-counter-toast-host';
        const prev = document.getElementById(HOST_ID);
        if (prev) prev.remove();

        const host = document.createElement('div');
        host.id = HOST_ID;
        host.setAttribute('aria-live', 'polite');
        host.style.cssText =
          'position:fixed;right:20px;bottom:20px;z-index:2147483647;pointer-events:none;';

        const shadow = host.attachShadow({ mode: 'open' });
        const wrapper = document.createElement('div');
        wrapper.style.cssText = `
          display:flex;
          align-items:center;
          gap:10px;
          padding:10px 14px;
          border-radius:10px;
          background:#18181B;
          color:#FAFAFA;
          font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
          font-size:13px;
          line-height:1.35;
          box-shadow:0 10px 28px rgba(0,0,0,0.22),0 0 0 1px rgba(255,255,255,0.08);
          opacity:0;
          transform:translateY(8px);
          transition:opacity 180ms cubic-bezier(0.16,1,0.3,1),transform 180ms cubic-bezier(0.16,1,0.3,1);
        `;

        const iconWrap = document.createElement('span');
        iconWrap.style.cssText = `
          display:inline-flex;
          align-items:center;
          justify-content:center;
          width:20px;
          height:20px;
          border-radius:6px;
          background:#2563EB;
          color:#FFFFFF;
          flex-shrink:0;
        `;
        iconWrap.innerHTML =
          '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

        const textCol = document.createElement('div');
        textCol.style.cssText = 'display:flex;flex-direction:column;gap:1px;';

        const mainLine = document.createElement('span');
        mainLine.style.cssText =
          'font-weight:600;letter-spacing:-0.01em;font-variant-numeric:tabular-nums;';
        mainLine.textContent = primary;
        textCol.appendChild(mainLine);

        if (secondary) {
          const subLine = document.createElement('span');
          subLine.style.cssText =
            'font-size:11.5px;color:#D4D4D8;font-variant-numeric:tabular-nums;';
          subLine.textContent = secondary;
          textCol.appendChild(subLine);
        }

        wrapper.appendChild(iconWrap);
        wrapper.appendChild(textCol);
        shadow.appendChild(wrapper);
        (document.body || document.documentElement).appendChild(host);

        requestAnimationFrame(() => {
          wrapper.style.opacity = '1';
          wrapper.style.transform = 'translateY(0)';
        });

        setTimeout(() => {
          wrapper.style.opacity = '0';
          wrapper.style.transform = 'translateY(6px)';
          setTimeout(() => {
            if (host.parentNode) host.remove();
          }, 220);
        }, 2400);
      },
    });
  } catch {
    // Restricted page (e.g. chrome:// or PDF viewer)
  }
}

async function handleLogFromTab(tab, fallbackSelectionText = '') {
  if (!tab || !tab.id) return;

  const domSelection = await readSelectionFromTab(tab.id);
  const text = domSelection && domSelection.trim() ? domSelection : fallbackSelectionText;

  if (!text || !text.trim()) return;

  const state = await loadState();
  const result = logSelection(state, {
    url: tab.url || 'about:blank',
    title: tab.title || 'Untitled Page',
    text,
  });

  if (!result) return;

  await saveState(result.nextState);
  await updateBadge(result.nextState);

  const stats = getDayStats(result.nextState, result.dateKey);
  const addedCount = stats.countSpaces ? result.addedWithSpaces : result.addedWithoutSpaces;
  await showOnPageToast(
    tab.id,
    `+${addedCount.toLocaleString()} chars · ${result.addedWords.toLocaleString()} ${
      result.addedWords === 1 ? 'word' : 'words'
    }`,
    `${stats.totalChars.toLocaleString()} chars · ${stats.totalWords.toLocaleString()} words · ${stats.readPagesLabel}`
  );
}

chrome.runtime.onInstalled.addListener(() => {
  ensureContextMenu();
  scheduleDayRolloverRefresh();
  updateBadge();
});

chrome.runtime.onStartup.addListener(() => {
  ensureContextMenu();
  scheduleDayRolloverRefresh();
  updateBadge();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === DAY_ROLLOVER_ALARM_NAME) {
    updateBadge();
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes[STORAGE_KEY]) {
    const next = sanitizeState(changes[STORAGE_KEY].newValue);
    const prev = sanitizeState(changes[STORAGE_KEY].oldValue);
    updateBadge(next);
    if (next.dayStartHour !== prev.dayStartHour) {
      scheduleDayRolloverRefresh(next.dayStartHour);
    }
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== CONTEXT_MENU_ID) return;
  await handleLogFromTab(tab, info.selectionText || '');
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'REFRESH_BADGE') {
    updateBadge().then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});
