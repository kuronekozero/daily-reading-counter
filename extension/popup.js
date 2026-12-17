import {
  DEFAULT_CHARS_PER_PAGE,
  STORAGE_KEY,
  createEmptyState,
  deletePageEntry,
  formatDateLabel,
  formatDayCsv,
  formatDaySummaryText,
  formatHourLabel,
  getAvailableDateKeys,
  getDayStats,
  getLocalDateKey,
  logSelection,
  measureText,
  normalizeCharsPerPage,
  normalizeDayStartHour,
  sanitizeState,
  undoLastLog,
} from './shared/tracker.js';

const el = {
  modeWith: document.getElementById('mode-with-spaces'),
  modeWithout: document.getElementById('mode-no-spaces'),
  themeToggleBtn: document.getElementById('theme-toggle-btn'),
  themeIconMoon: document.getElementById('theme-icon-moon'),
  themeIconSun: document.getElementById('theme-icon-sun'),
  settingsToggleBtn: document.getElementById('settings-toggle-btn'),
  settingsDoneBtn: document.getElementById('settings-done-btn'),
  mainView: document.getElementById('main-view'),
  settingsView: document.getElementById('settings-view'),
  dayStartSelect: document.getElementById('day-start-select'),
  dayStartHelp: document.getElementById('day-start-help'),
  charsPerPageInput: document.getElementById('chars-per-page-input'),
  resetCppBtn: document.getElementById('reset-cpp-btn'),
  settingThemeLight: document.getElementById('setting-theme-light'),
  settingThemeDark: document.getElementById('setting-theme-dark'),
  selectionBanner: document.getElementById('selection-banner'),
  selectionPreview: document.getElementById('selection-preview'),
  logSelectionBtn: document.getElementById('log-selection-btn'),
  prevDayBtn: document.getElementById('prev-day-btn'),
  nextDayBtn: document.getElementById('next-day-btn'),
  dateLabel: document.getElementById('date-label'),
  totalChars: document.getElementById('total-chars'),
  totalWords: document.getElementById('total-words'),
  totalReadPages: document.getElementById('total-read-pages'),
  charsPerPageHint: document.getElementById('chars-per-page-hint'),
  totalSites: document.getElementById('total-sites'),
  undoBtn: document.getElementById('undo-btn'),
  undoLabel: document.getElementById('undo-label'),
  pagesList: document.getElementById('pages-list'),
  emptyState: document.getElementById('empty-state'),
  emptyDayName: document.getElementById('empty-day-name'),
  copySummaryBtn: document.getElementById('copy-summary-btn'),
  exportCsvBtn: document.getElementById('export-csv-btn'),
};

let appState = createEmptyState();
let selectedDateKey = getLocalDateKey();
let pendingSelection = null;
let showSettings = false;

function populateHourSelect() {
  el.dayStartSelect.innerHTML = '';
  for (let h = 0; h < 24; h++) {
    const opt = document.createElement('option');
    opt.value = String(h);
    opt.textContent = formatHourLabel(h);
    el.dayStartSelect.appendChild(opt);
  }
}

async function loadState() {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  appState = sanitizeState(stored[STORAGE_KEY]);
  selectedDateKey = getLocalDateKey(new Date(), appState.dayStartHour);
}

async function saveState(nextState) {
  appState = nextState;
  await chrome.storage.local.set({ [STORAGE_KEY]: nextState });
  chrome.runtime.sendMessage({ type: 'REFRESH_BADGE' }).catch(() => {});
}

async function detectActiveSelection() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id || !tab.url || /^(chrome|edge|about|chrome-extension):/i.test(tab.url)) {
      pendingSelection = null;
      renderSelectionBanner();
      return;
    }

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const sel = window.getSelection();
        return sel ? sel.toString() : '';
      },
    });

    const text = results?.[0]?.result || '';
    const metrics = measureText(text);
    if (metrics.charsWithSpaces > 0) {
      pendingSelection = {
        tabId: tab.id,
        url: tab.url,
        title: tab.title || 'Untitled Page',
        text,
        metrics,
      };
    } else {
      pendingSelection = null;
    }
  } catch {
    pendingSelection = null;
  }
  renderSelectionBanner();
}

function renderSelectionBanner() {
  if (!pendingSelection) {
    el.selectionBanner.hidden = true;
    return;
  }

  const count = appState.countSpaces
    ? pendingSelection.metrics.charsWithSpaces
    : pendingSelection.metrics.charsWithoutSpaces;
  const words = pendingSelection.metrics.words;

  el.selectionBanner.hidden = false;
  el.selectionPreview.textContent = `"${pendingSelection.metrics.preview}"`;
  el.logSelectionBtn.textContent = `Log +${count.toLocaleString()} ch · ${words.toLocaleString()} w`;
}

async function openOrFocusPage(url) {
  try {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const existing = tabs.find((t) => (t.url || '').split('#')[0] === url.split('#')[0]);
    if (existing && existing.id) {
      await chrome.tabs.update(existing.id, { active: true });
    } else {
      await chrome.tabs.create({ url });
    }
  } catch {
    chrome.tabs.create({ url });
  }
}

function applyTheme() {
  const isDark = appState.theme === 'dark';
  document.documentElement.setAttribute('data-theme', appState.theme);
  el.themeIconMoon.hidden = isDark;
  el.themeIconSun.hidden = !isDark;
  el.themeToggleBtn.setAttribute(
    'aria-label',
    isDark ? 'Switch to light mode' : 'Switch to dark mode'
  );
  el.settingThemeLight.classList.toggle('is-active', !isDark);
  el.settingThemeDark.classList.toggle('is-active', isDark);
}

function renderSettings() {
  el.dayStartSelect.value = String(appState.dayStartHour);
  const currentReadingDay = getLocalDateKey(new Date(), appState.dayStartHour);
  el.dayStartHelp.textContent =
    appState.dayStartHour === 0
      ? `Active reading day: ${currentReadingDay} (resets at midnight).`
      : `Active reading day: ${currentReadingDay} — readings before ${formatHourLabel(
          appState.dayStartHour
        )} count toward the previous day.`;
  el.charsPerPageInput.value = String(appState.charsPerPage);
}

function render() {
  applyTheme();

  el.mainView.hidden = showSettings;
  el.settingsView.hidden = !showSettings;
  el.settingsToggleBtn.classList.toggle('is-active', showSettings);
  el.settingsToggleBtn.setAttribute('aria-expanded', String(showSettings));

  if (showSettings) {
    renderSettings();
  }

  const todayKey = getLocalDateKey(new Date(), appState.dayStartHour);
  const availableDates = getAvailableDateKeys(appState, todayKey);
  if (!availableDates.includes(selectedDateKey)) {
    selectedDateKey = todayKey;
  }

  const dateIndex = availableDates.indexOf(selectedDateKey);
  el.prevDayBtn.disabled = dateIndex >= availableDates.length - 1;
  el.nextDayBtn.disabled = dateIndex <= 0;

  const label = formatDateLabel(selectedDateKey, todayKey);
  el.dateLabel.textContent = label;
  el.emptyDayName.textContent = label.toLowerCase();

  el.modeWith.classList.toggle('is-active', appState.countSpaces);
  el.modeWithout.classList.toggle('is-active', !appState.countSpaces);

  const stats = getDayStats(appState, selectedDateKey);
  el.totalChars.textContent = stats.totalChars.toLocaleString();
  el.totalWords.textContent = stats.totalWords.toLocaleString();
  el.totalReadPages.textContent = stats.readPagesLabel;
  el.charsPerPageHint.textContent = stats.charsPerPage.toLocaleString();
  el.totalSites.textContent = `${stats.pageCount} ${stats.pageCount === 1 ? 'site' : 'sites'}`;

  if (stats.lastUndoItem) {
    const undoDelta = appState.countSpaces
      ? stats.lastUndoItem.charsWithSpaces
      : stats.lastUndoItem.charsWithoutSpaces;
    el.undoBtn.disabled = false;
    el.undoLabel.textContent = `Undo (-${undoDelta.toLocaleString()})`;
  } else {
    el.undoBtn.disabled = true;
    el.undoLabel.textContent = 'Undo';
  }

  renderSelectionBanner();

  el.pagesList.innerHTML = '';
  if (stats.pages.length === 0) {
    el.emptyState.hidden = false;
    return;
  }
  el.emptyState.hidden = true;

  const topChars = Math.max(1, stats.pages[0].activeChars);

  stats.pages.forEach((page, index) => {
    const li = document.createElement('li');
    li.className = 'page-row';

    const rank = document.createElement('span');
    rank.className = 'page-rank';
    rank.textContent = `${index + 1}.`;

    const main = document.createElement('div');
    main.className = 'page-main';

    const top = document.createElement('div');
    top.className = 'page-top';

    const titleBtn = document.createElement('button');
    titleBtn.type = 'button';
    titleBtn.className = 'page-title-btn';
    titleBtn.textContent = page.title;
    titleBtn.title = `${page.title}\n${page.url}`;
    titleBtn.addEventListener('click', () => openOrFocusPage(page.url));

    const chars = document.createElement('span');
    chars.className = 'page-chars';
    chars.textContent = `${page.activeChars.toLocaleString()} chars`;

    top.appendChild(titleBtn);
    top.appendChild(chars);

    const sub = document.createElement('div');
    sub.className = 'page-sub';
    const domainSpan = document.createElement('span');
    domainSpan.className = 'page-domain';
    domainSpan.textContent = `${page.domain} · ${page.words.toLocaleString()} ${
      page.words === 1 ? 'word' : 'words'
    } · ${page.logCount} ${page.logCount === 1 ? 'log' : 'logs'}`;
    sub.appendChild(domainSpan);

    const barTrack = document.createElement('div');
    barTrack.className = 'bar-track';
    const barFill = document.createElement('div');
    barFill.className = 'bar-fill';
    barFill.style.width = `${Math.max(4, Math.round((page.activeChars / topChars) * 100))}%`;
    barTrack.appendChild(barFill);

    main.appendChild(top);
    main.appendChild(sub);
    main.appendChild(barTrack);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'delete-btn';
    delBtn.setAttribute('aria-label', `Delete ${page.title}`);
    delBtn.title = 'Remove source entry';
    delBtn.innerHTML =
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    delBtn.addEventListener('click', async () => {
      const next = deletePageEntry(appState, selectedDateKey, page.url);
      await saveState(next);
      render();
    });

    li.appendChild(rank);
    li.appendChild(main);
    li.appendChild(delBtn);
    el.pagesList.appendChild(li);
  });
}

el.themeToggleBtn.addEventListener('click', async () => {
  const nextTheme = appState.theme === 'dark' ? 'light' : 'dark';
  await saveState({ ...appState, theme: nextTheme });
  render();
});

el.settingThemeLight.addEventListener('click', async () => {
  if (appState.theme === 'light') return;
  await saveState({ ...appState, theme: 'light' });
  render();
});

el.settingThemeDark.addEventListener('click', async () => {
  if (appState.theme === 'dark') return;
  await saveState({ ...appState, theme: 'dark' });
  render();
});

el.settingsToggleBtn.addEventListener('click', () => {
  showSettings = !showSettings;
  render();
});

el.settingsDoneBtn.addEventListener('click', () => {
  showSettings = false;
  render();
});

el.dayStartSelect.addEventListener('change', async () => {
  const nextHour = normalizeDayStartHour(el.dayStartSelect.value);
  await saveState({ ...appState, dayStartHour: nextHour });
  selectedDateKey = getLocalDateKey(new Date(), nextHour);
  render();
});

el.charsPerPageInput.addEventListener('change', async () => {
  const nextCpp = normalizeCharsPerPage(el.charsPerPageInput.value);
  await saveState({ ...appState, charsPerPage: nextCpp });
  render();
});

el.resetCppBtn.addEventListener('click', async () => {
  await saveState({ ...appState, charsPerPage: DEFAULT_CHARS_PER_PAGE });
  render();
});

el.modeWith.addEventListener('click', async () => {
  if (appState.countSpaces) return;
  await saveState({ ...appState, countSpaces: true });
  render();
});

el.modeWithout.addEventListener('click', async () => {
  if (!appState.countSpaces) return;
  await saveState({ ...appState, countSpaces: false });
  render();
});

el.logSelectionBtn.addEventListener('click', async () => {
  if (!pendingSelection) return;
  const result = logSelection(appState, {
    url: pendingSelection.url,
    title: pendingSelection.title,
    text: pendingSelection.text,
  });
  if (!result) return;
  pendingSelection = null;
  selectedDateKey = result.dateKey;
  await saveState(result.nextState);
  render();
});

el.prevDayBtn.addEventListener('click', () => {
  const todayKey = getLocalDateKey(new Date(), appState.dayStartHour);
  const dates = getAvailableDateKeys(appState, todayKey);
  const idx = dates.indexOf(selectedDateKey);
  if (idx < dates.length - 1) {
    selectedDateKey = dates[idx + 1];
    render();
  }
});

el.nextDayBtn.addEventListener('click', () => {
  const todayKey = getLocalDateKey(new Date(), appState.dayStartHour);
  const dates = getAvailableDateKeys(appState, todayKey);
  const idx = dates.indexOf(selectedDateKey);
  if (idx > 0) {
    selectedDateKey = dates[idx - 1];
    render();
  }
});

el.undoBtn.addEventListener('click', async () => {
  const result = undoLastLog(appState, selectedDateKey);
  if (!result) return;
  await saveState(result.nextState);
  render();
});

el.copySummaryBtn.addEventListener('click', async () => {
  const todayKey = getLocalDateKey(new Date(), appState.dayStartHour);
  const text = formatDaySummaryText(appState, selectedDateKey, todayKey);
  await navigator.clipboard.writeText(text);
  el.copySummaryBtn.textContent = 'Copied';
  el.copySummaryBtn.classList.add('is-copied');
  setTimeout(() => {
    el.copySummaryBtn.textContent = 'Copy summary';
    el.copySummaryBtn.classList.remove('is-copied');
  }, 1600);
});

el.exportCsvBtn.addEventListener('click', () => {
  const csv = formatDayCsv(appState, selectedDateKey);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `reading-log-${selectedDateKey}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

async function bootstrap() {
  populateHourSelect();
  await loadState();
  render();
  await detectActiveSelection();
}

bootstrap();
