// Pure core tracking logic for FolioLedger (shared between the Chromium extension and web simulator)

export const STORAGE_KEY = 'readcount_state_v1';
export const MAX_UNDO_HISTORY = 50;
export const DEFAULT_DAY_START_HOUR = 0;
export const DEFAULT_CHARS_PER_PAGE = 1500;
export const DEFAULT_THEME = 'light';

const wordSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'word' })
    : null;

/**
 * Clamps dayStartHour to an integer in [0, 23].
 */
export function normalizeDayStartHour(hour) {
  const num = Number(hour);
  if (!Number.isFinite(num)) return DEFAULT_DAY_START_HOUR;
  const int = Math.trunc(num);
  if (int < 0) return 0;
  if (int > 23) return 23;
  return int;
}

/**
 * Sanitizes charsPerPage to a positive integer (default 1500).
 */
export function normalizeCharsPerPage(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 1) return DEFAULT_CHARS_PER_PAGE;
  return Math.max(50, Math.min(100000, Math.round(num)));
}

/**
 * Formats an hour (0-23) cleanly for display (e.g. 0 -> "12:00 AM", 4 -> "4:00 AM", 14 -> "2:00 PM").
 */
export function formatHourLabel(hour) {
  const h = normalizeDayStartHour(hour);
  if (h === 0) return '12:00 AM (Midnight)';
  if (h === 12) return '12:00 PM (Noon)';
  return h < 12 ? `${h}:00 AM` : `${h - 12}:00 PM`;
}

/**
 * Returns local reading-day key as YYYY-MM-DD, shifted by dayStartHour.
 * Example: with dayStartHour = 4, 2:30 AM on Dec 18 belongs to "2026-12-17".
 */
export function getLocalDateKey(date = new Date(), dayStartHour = DEFAULT_DAY_START_HOUR) {
  const safeHour = normalizeDayStartHour(dayStartHour);
  const shifted =
    safeHour === 0
      ? date
      : new Date(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          date.getHours() - safeHour,
          date.getMinutes(),
          date.getSeconds(),
          date.getMilliseconds()
        );

  const year = shifted.getFullYear();
  const month = String(shifted.getMonth() + 1).padStart(2, '0');
  const day = String(shifted.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats a YYYY-MM-DD date key into a readable label relative to todayKey.
 */
export function formatDateLabel(dateKey, todayKey = getLocalDateKey()) {
  if (dateKey === todayKey) return 'Today';
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const target = new Date(y, m - 1, d);
  const [ty, tm, td] = todayKey.split('-').map(Number);
  const today = new Date(ty, tm - 1, td);
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86400000);
  if (diffDays === 1) return 'Yesterday';
  return target.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Counts words accurately across European (space-delimited) and Asian (CJK: Chinese, Japanese, Korean, Thai) languages.
 */
export function countWords(rawText) {
  const text = typeof rawText === 'string' ? rawText.trim() : '';
  if (!text) return 0;

  if (wordSegmenter) {
    let count = 0;
    for (const seg of wordSegmenter.segment(text)) {
      if (seg.isWordLike) {
        count += 1;
      }
    }
    return count;
  }

  // Fallback for environments without Intl.Segmenter
  const matches = text.match(
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]|[\p{L}\p{N}_'-]+/gu
  );
  return matches ? matches.length : 0;
}

/**
 * Counts characters (with/without spaces) and words accurately.
 * Uses Array.from(text).length so multi-byte / emoji characters count as 1 character.
 */
export function measureText(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  const trimmed = text.trim();
  if (!trimmed) {
    return { charsWithSpaces: 0, charsWithoutSpaces: 0, words: 0, preview: '' };
  }
  const charsWithSpaces = Array.from(trimmed).length;
  const withoutSpaces = trimmed.replace(/\s+/g, '');
  const charsWithoutSpaces = Array.from(withoutSpaces).length;
  const words = countWords(trimmed);
  const compactPreview = trimmed.replace(/\s+/g, ' ').slice(0, 90);
  return {
    charsWithSpaces,
    charsWithoutSpaces,
    words,
    preview: compactPreview,
  };
}

/**
 * Calculates equivalent reading pages from a character count and charsPerPage setting.
 */
export function calculatePagesRead(charCount, charsPerPage = DEFAULT_CHARS_PER_PAGE) {
  const perPage = normalizeCharsPerPage(charsPerPage);
  if (!charCount || charCount <= 0) return 0;
  return charCount / perPage;
}

/**
 * Formats equivalent reading pages cleanly (e.g. 0 -> "0 pages", 1.0 -> "1 page", 2.4 -> "2.4 pages").
 */
export function formatPagesRead(charCount, charsPerPage = DEFAULT_CHARS_PER_PAGE) {
  const pages = calculatePagesRead(charCount, charsPerPage);
  if (pages === 0) return '0 pages';
  const rounded = Math.round(pages * 10) / 10;
  const formatted = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${formatted} ${rounded === 1 ? 'page' : 'pages'}`;
}

/**
 * Normalizes a page URL for same-page accumulation (strips hash fragments while preserving path + search).
 */
export function normalizePageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl);
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return rawUrl.split('#')[0];
  }
}

/**
 * Extracts a clean display domain from a URL.
 */
export function extractDomain(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return 'local page';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'file:') return 'local file';
    return parsed.hostname.replace(/^www\./i, '') || parsed.protocol.replace(':', '');
  } catch {
    return 'web page';
  }
}

/**
 * Formats badge text compactly (e.g. 0 -> "", 842 -> "842", 4230 -> "4.2k", 12500 -> "12k", 1200000 -> "1.2m").
 */
export function formatBadgeCount(count) {
  if (!count || count <= 0) return '';
  if (count < 1000) return String(count);
  if (count < 10000) {
    const val = (count / 1000).toFixed(1);
    return val.endsWith('.0') ? `${val.slice(0, -2)}k` : `${val}k`;
  }
  if (count < 1000000) {
    return `${Math.round(count / 1000)}k`;
  }
  const millions = (count / 1000000).toFixed(1);
  return millions.endsWith('.0') ? `${millions.slice(0, -2)}m` : `${millions}m`;
}

/**
 * Creates a clean initial state object.
 */
export function createEmptyState() {
  return {
    countSpaces: true,
    dayStartHour: DEFAULT_DAY_START_HOUR,
    charsPerPage: DEFAULT_CHARS_PER_PAGE,
    theme: DEFAULT_THEME,
    days: {},
  };
}

/**
 * Ensures a state object has the expected structure and defaults.
 */
export function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object') return createEmptyState();
  return {
    countSpaces: typeof raw.countSpaces === 'boolean' ? raw.countSpaces : true,
    dayStartHour: normalizeDayStartHour(raw.dayStartHour),
    charsPerPage: normalizeCharsPerPage(raw.charsPerPage),
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    days: raw.days && typeof raw.days === 'object' ? raw.days : {},
  };
}

/**
 * Logs a highlighted text selection under a local reading day and page URL.
 * Returns { nextState, addedWithSpaces, addedWithoutSpaces, addedWords, pageEntry, dateKey } or null if text is empty.
 */
export function logSelection(state, payload, now = new Date()) {
  const { charsWithSpaces, charsWithoutSpaces, words, preview } = measureText(payload?.text);
  if (charsWithSpaces === 0) return null;

  const cleanState = sanitizeState(state);
  const dateKey = payload?.dateKey || getLocalDateKey(now, cleanState.dayStartHour);
  const normalizedUrl = normalizePageUrl(payload?.url || 'about:blank');
  const domain = extractDomain(normalizedUrl);
  const title = (payload?.title && payload.title.trim()) || domain || 'Untitled Page';
  const timestamp = now.getTime();

  const existingDay = cleanState.days[dateKey] || { pages: {}, undoStack: [] };
  const existingPage = existingDay.pages[normalizedUrl];

  const updatedPage = existingPage
    ? {
        ...existingPage,
        title: title || existingPage.title,
        domain,
        charsWithSpaces: existingPage.charsWithSpaces + charsWithSpaces,
        charsWithoutSpaces: existingPage.charsWithoutSpaces + charsWithoutSpaces,
        words: (existingPage.words || 0) + words,
        logCount: existingPage.logCount + 1,
        lastUpdatedAt: timestamp,
      }
    : {
        url: normalizedUrl,
        title,
        domain,
        charsWithSpaces,
        charsWithoutSpaces,
        words,
        logCount: 1,
        firstLoggedAt: timestamp,
        lastUpdatedAt: timestamp,
      };

  const undoItem = {
    id: `${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
    url: normalizedUrl,
    title: updatedPage.title,
    charsWithSpaces,
    charsWithoutSpaces,
    words,
    preview,
    loggedAt: timestamp,
  };

  const nextUndoStack = [undoItem, ...(existingDay.undoStack || [])].slice(0, MAX_UNDO_HISTORY);

  const nextState = {
    ...cleanState,
    days: {
      ...cleanState.days,
      [dateKey]: {
        pages: {
          ...existingDay.pages,
          [normalizedUrl]: updatedPage,
        },
        undoStack: nextUndoStack,
      },
    },
  };

  return {
    nextState,
    dateKey,
    addedWithSpaces: charsWithSpaces,
    addedWithoutSpaces: charsWithoutSpaces,
    addedWords: words,
    pageEntry: updatedPage,
    undoItem,
  };
}

/**
 * Reverts the most recent logged selection for a given dateKey.
 * Returns { nextState, revertedItem } or null if nothing to undo.
 */
export function undoLastLog(state, dateKey) {
  const cleanState = sanitizeState(state);
  const resolvedDateKey = dateKey || getLocalDateKey(new Date(), cleanState.dayStartHour);
  const day = cleanState.days[resolvedDateKey];
  if (!day || !Array.isArray(day.undoStack) || day.undoStack.length === 0) {
    return null;
  }

  const [lastItem, ...remainingUndo] = day.undoStack;
  const nextPages = { ...day.pages };
  const targetPage = nextPages[lastItem.url];

  if (targetPage) {
    const remainingWithSpaces = Math.max(0, targetPage.charsWithSpaces - lastItem.charsWithSpaces);
    const remainingWithoutSpaces = Math.max(
      0,
      targetPage.charsWithoutSpaces - lastItem.charsWithoutSpaces
    );
    const remainingWords = Math.max(0, (targetPage.words || 0) - (lastItem.words || 0));
    const remainingLogs = Math.max(0, targetPage.logCount - 1);

    if (remainingLogs === 0 || (remainingWithSpaces === 0 && remainingWithoutSpaces === 0)) {
      delete nextPages[lastItem.url];
    } else {
      nextPages[lastItem.url] = {
        ...targetPage,
        charsWithSpaces: remainingWithSpaces,
        charsWithoutSpaces: remainingWithoutSpaces,
        words: remainingWords,
        logCount: remainingLogs,
      };
    }
  }

  const nextDays = { ...cleanState.days };
  if (Object.keys(nextPages).length === 0 && remainingUndo.length === 0) {
    delete nextDays[resolvedDateKey];
  } else {
    nextDays[resolvedDateKey] = {
      pages: nextPages,
      undoStack: remainingUndo,
    };
  }

  return {
    nextState: {
      ...cleanState,
      days: nextDays,
    },
    revertedItem: lastItem,
  };
}

/**
 * Deletes an entire page entry from a given day (and cleans matching undo entries for that page).
 */
export function deletePageEntry(state, dateKey, pageUrl) {
  const cleanState = sanitizeState(state);
  const day = cleanState.days[dateKey];
  if (!day || !day.pages || !day.pages[pageUrl]) {
    return cleanState;
  }

  const nextPages = { ...day.pages };
  delete nextPages[pageUrl];

  const nextUndo = (day.undoStack || []).filter((item) => item.url !== pageUrl);
  const nextDays = { ...cleanState.days };

  if (Object.keys(nextPages).length === 0 && nextUndo.length === 0) {
    delete nextDays[dateKey];
  } else {
    nextDays[dateKey] = {
      pages: nextPages,
      undoStack: nextUndo,
    };
  }

  return {
    ...cleanState,
    days: nextDays,
  };
}

/**
 * Computes sorted pages and summary totals for a specific dateKey.
 */
export function getDayStats(state, dateKey) {
  const cleanState = sanitizeState(state);
  const resolvedDateKey = dateKey || getLocalDateKey(new Date(), cleanState.dayStartHour);
  const countSpaces = cleanState.countSpaces;
  const charsPerPage = cleanState.charsPerPage;
  const day = cleanState.days[resolvedDateKey];

  if (!day || !day.pages) {
    return {
      dateKey: resolvedDateKey,
      countSpaces,
      charsPerPage,
      totalChars: 0,
      totalCharsWithSpaces: 0,
      totalCharsWithoutSpaces: 0,
      totalWords: 0,
      readPages: 0,
      readPagesLabel: '0 pages',
      pageCount: 0,
      pages: [],
      lastUndoItem: null,
      undoCount: 0,
    };
  }

  const rawPages = Object.values(day.pages).map((page) => {
    const activeChars = countSpaces ? page.charsWithSpaces : page.charsWithoutSpaces;
    return {
      ...page,
      words: page.words || 0,
      activeChars,
      readPages: calculatePagesRead(activeChars, charsPerPage),
    };
  });

  rawPages.sort((a, b) => {
    if (b.activeChars !== a.activeChars) return b.activeChars - a.activeChars;
    return (b.lastUpdatedAt || 0) - (a.lastUpdatedAt || 0);
  });

  let totalCharsWithSpaces = 0;
  let totalCharsWithoutSpaces = 0;
  let totalWords = 0;
  for (const p of rawPages) {
    totalCharsWithSpaces += p.charsWithSpaces;
    totalCharsWithoutSpaces += p.charsWithoutSpaces;
    totalWords += p.words;
  }

  const totalChars = countSpaces ? totalCharsWithSpaces : totalCharsWithoutSpaces;
  const undoStack = Array.isArray(day.undoStack) ? day.undoStack : [];

  return {
    dateKey: resolvedDateKey,
    countSpaces,
    charsPerPage,
    totalChars,
    totalCharsWithSpaces,
    totalCharsWithoutSpaces,
    totalWords,
    readPages: calculatePagesRead(totalChars, charsPerPage),
    readPagesLabel: formatPagesRead(totalChars, charsPerPage),
    pageCount: rawPages.length,
    pages: rawPages,
    lastUndoItem: undoStack[0] || null,
    undoCount: undoStack.length,
  };
}

/**
 * Returns sorted list of available date keys (always includes todayKey, newest first).
 */
export function getAvailableDateKeys(state, todayKey) {
  const cleanState = sanitizeState(state);
  const resolvedToday = todayKey || getLocalDateKey(new Date(), cleanState.dayStartHour);
  const set = new Set([resolvedToday, ...Object.keys(cleanState.days)]);
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

/**
 * Formats a clean Markdown/plain-text summary of a single day for clipboard copy.
 */
export function formatDaySummaryText(state, dateKey, todayKey) {
  const cleanState = sanitizeState(state);
  const resolvedToday = todayKey || getLocalDateKey(new Date(), cleanState.dayStartHour);
  const stats = getDayStats(cleanState, dateKey);
  const label = formatDateLabel(dateKey, resolvedToday);
  const modeLabel = stats.countSpaces ? 'with spaces' : 'without spaces';
  const header = `Daily Reading Log — ${label} (${dateKey})`;
  const summary = `Total: ${stats.totalChars.toLocaleString()} chars (${modeLabel}) · ${stats.totalWords.toLocaleString()} words · ${stats.readPagesLabel} (${stats.charsPerPage.toLocaleString()} ch/page) across ${stats.pageCount} ${stats.pageCount === 1 ? 'site' : 'sites'}`;

  if (stats.pages.length === 0) {
    return `${header}\n${summary}\n\nNo reading logged.`;
  }

  const lines = stats.pages.map(
    (p, idx) =>
      `${idx + 1}. ${p.title} (${p.domain}) — ${p.activeChars.toLocaleString()} chars · ${p.words.toLocaleString()} words\n   ${p.url}`
  );

  return `${header}\n${summary}\n\n${lines.join('\n')}`;
}

/**
 * Formats a clean CSV export of a single day's pages.
 */
export function formatDayCsv(state, dateKey) {
  const stats = getDayStats(state, dateKey);
  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const rows = [
    [
      'Rank',
      'Title',
      'Domain',
      'URL',
      'Chars (With Spaces)',
      'Chars (No Spaces)',
      'Words',
      'Pages Read',
      'Logs',
    ].join(','),
  ];

  stats.pages.forEach((p, idx) => {
    rows.push(
      [
        idx + 1,
        escapeCsv(p.title),
        escapeCsv(p.domain),
        escapeCsv(p.url),
        p.charsWithSpaces,
        p.charsWithoutSpaces,
        p.words,
        (Math.round(p.readPages * 100) / 100).toFixed(2),
        p.logCount,
      ].join(',')
    );
  });

  return rows.join('\n');
}
