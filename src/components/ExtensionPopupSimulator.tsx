import React, { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Moon,
  RotateCcw,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import {
  DEFAULT_CHARS_PER_PAGE,
  formatBadgeCount,
  formatDateLabel,
  formatDayCsv,
  formatDaySummaryText,
  formatHourLabel,
  getAvailableDateKeys,
  getDayStats,
  getLocalDateKey,
  measureText,
  normalizeCharsPerPage,
  normalizeDayStartHour,
} from '../../extension/shared/tracker.js';

interface ExtensionPopupSimulatorProps {
  trackerState: any;
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
  activeSelection: { text: string; url: string; title: string } | null;
  onLogSelection: () => void;
  onToggleSpaces: (countSpaces: boolean) => void;
  onToggleTheme: (theme: 'light' | 'dark') => void;
  onChangeDayStartHour: (hour: number) => void;
  onChangeCharsPerPage: (charsPerPage: number) => void;
  onUndo: () => void;
  onDeletePage: (pageUrl: string) => void;
  onOpenPageUrl: (url: string) => void;
}

export const ExtensionPopupSimulator: React.FC<ExtensionPopupSimulatorProps> = ({
  trackerState,
  selectedDateKey,
  onSelectDateKey,
  activeSelection,
  onLogSelection,
  onToggleSpaces,
  onToggleTheme,
  onChangeDayStartHour,
  onChangeCharsPerPage,
  onUndo,
  onDeletePage,
  onOpenPageUrl,
}) => {
  const [copied, setCopied] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const isDark = trackerState.theme === 'dark';
  const todayKey = getLocalDateKey(new Date(), trackerState.dayStartHour);
  const availableDates = getAvailableDateKeys(trackerState, todayKey);
  const currentDateKey = availableDates.includes(selectedDateKey) ? selectedDateKey : todayKey;
  const dateIndex = availableDates.indexOf(currentDateKey);
  const stats = getDayStats(trackerState, currentDateKey);
  const todayStats = getDayStats(trackerState, todayKey);
  const badgeText = formatBadgeCount(todayStats.totalChars);

  const dateLabel = formatDateLabel(currentDateKey, todayKey);
  const selectionMetrics = activeSelection ? measureText(activeSelection.text) : null;
  const hasActiveSelection = Boolean(selectionMetrics && selectionMetrics.charsWithSpaces > 0);
  const pendingCount =
    selectionMetrics && trackerState.countSpaces
      ? selectionMetrics.charsWithSpaces
      : selectionMetrics?.charsWithoutSpaces || 0;
  const pendingWords = selectionMetrics?.words || 0;

  const topChars = stats.pages.length > 0 ? Math.max(1, stats.pages[0].activeChars) : 1;

  const handleCopySummary = async () => {
    const text = formatDaySummaryText(trackerState, currentDateKey, todayKey);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleExportCsv = () => {
    const csv = formatDayCsv(trackerState, currentDateKey);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reading-log-${currentDateKey}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="w-full max-w-[436px] mx-auto lg:mx-0">
      {/* Simulated Browser Toolbar Strip showing Live Badge */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#EFEFE9] dark:bg-[#232329] border border-[#E4E4E0] dark:border-[#2B2B33] border-b-0 rounded-t-xl">
        <span className="text-xs font-medium text-[#52525B] dark:text-[#A1A1AA] truncate">
          Extension Toolbar Preview
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <div
            className="relative inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white dark:bg-[#18181C] border border-[#D4D4CE] dark:border-[#3C3C47]"
            aria-label={`Toolbar badge showing ${badgeText || '0'} characters today`}
            data-testid="toolbar-badge-preview"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="4" fill="#18181B" />
              <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="#FAFAF8" />
              <rect x="8.5" y="9" width="6" height="1.4" rx="0.7" fill="#71717A" />
              <rect x="8.5" y="11.5" width="7" height="1.4" rx="0.7" fill="#2563EB" />
              <rect x="8.5" y="14" width="5" height="1.4" rx="0.7" fill="#71717A" />
            </svg>
            {badgeText && (
              <span
                className="absolute -bottom-1 -right-1.5 min-w-[18px] h-4 px-1 rounded-[4px] bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-[10px] font-semibold leading-4 text-center font-mono-tabular"
                data-testid="toolbar-badge-text"
              >
                {badgeText}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Actual Extension Popup Shell */}
      <div
        className="bg-[#F7F7F5] dark:bg-[#111114] border border-[#E4E4E0] dark:border-[#2B2B33] rounded-b-xl overflow-hidden shadow-sm"
        data-testid="popup-simulator"
      >
        {/* Popup Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white dark:bg-[#18181C] border-b border-[#E4E4E0] dark:border-[#2B2B33]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#18181B] dark:bg-[#2563EB] text-white text-[11px] font-bold shrink-0">
              D
            </span>
            <span className="text-[13px] font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5] truncate">
              Daily Reading Counter
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleTheme(isDark ? 'light' : 'dark')}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-[#E4E4E0] dark:border-[#2B2B33] bg-white dark:bg-[#18181C] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#F7F7F5] dark:hover:bg-[#232329] hover:text-[#18181B] dark:hover:text-[#F4F4F5] cursor-pointer"
              data-testid="theme-toggle-btn"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              aria-label={showSettings ? 'Close settings' : 'Open settings'}
              aria-expanded={showSettings}
              title="Settings"
              className={`inline-flex items-center justify-center w-7 h-7 rounded-md border cursor-pointer ${
                showSettings
                  ? 'border-[#DBEAFE] dark:border-[#1E3A8A] bg-[#EFF6FF] dark:bg-[#172554] text-[#1D4ED8] dark:text-[#60A5FA]'
                  : 'border-[#E4E4E0] dark:border-[#2B2B33] bg-white dark:bg-[#18181C] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#F7F7F5] dark:hover:bg-[#232329] hover:text-[#18181B] dark:hover:text-[#F4F4F5]'
              }`}
              data-testid="settings-toggle-btn"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>

            <div
              className="inline-flex items-center p-0.5 rounded-lg bg-[#EFEFE9] dark:bg-[#232329] border border-[#E4E4E0] dark:border-[#2B2B33]"
              role="group"
              aria-label="Character counting mode"
            >
              <button
                type="button"
                onClick={() => onToggleSpaces(true)}
                aria-pressed={trackerState.countSpaces}
                className={`px-2 py-1 text-[11.5px] rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  trackerState.countSpaces
                    ? 'bg-white dark:bg-[#18181C] text-[#18181B] dark:text-[#F4F4F5] font-semibold shadow-xs'
                    : 'text-[#52525B] dark:text-[#A1A1AA] font-medium hover:text-[#18181B] dark:hover:text-[#F4F4F5]'
                }`}
              >
                With spaces
              </button>
              <button
                type="button"
                onClick={() => onToggleSpaces(false)}
                aria-pressed={!trackerState.countSpaces}
                className={`px-2 py-1 text-[11.5px] rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  !trackerState.countSpaces
                    ? 'bg-white dark:bg-[#18181C] text-[#18181B] dark:text-[#F4F4F5] font-semibold shadow-xs'
                    : 'text-[#52525B] dark:text-[#A1A1AA] font-medium hover:text-[#18181B] dark:hover:text-[#F4F4F5]'
                }`}
              >
                No spaces
              </button>
            </div>
          </div>
        </div>

        {showSettings ? (
          /* Inline Settings Panel */
          <div className="p-3.5 space-y-3 bg-[#F7F7F5] dark:bg-[#111114]" data-testid="popup-settings-panel">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#18181B] dark:text-[#F4F4F5] m-0">
                Settings
              </h3>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="px-2.5 py-1 rounded-md border border-[#E4E4E0] dark:border-[#2B2B33] bg-white dark:bg-[#18181C] text-xs font-medium text-[#52525B] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F4F4F5] cursor-pointer"
              >
                Done
              </button>
            </div>

            <div className="p-3 rounded-lg bg-white dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#2B2B33] space-y-1.5">
              <label
                htmlFor="sim-day-start-hour"
                className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]"
              >
                New day starts at
              </label>
              <select
                id="sim-day-start-hour"
                value={trackerState.dayStartHour}
                onChange={(e) => onChangeDayStartHour(normalizeDayStartHour(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-md border border-[#E4E4E0] dark:border-[#2B2B33] bg-[#F7F7F5] dark:bg-[#111114] text-xs text-[#18181B] dark:text-[#F4F4F5]"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {formatHourLabel(h)}
                  </option>
                ))}
              </select>
              <p className="text-[11.5px] text-[#71717A] dark:text-[#8B8B96] m-0">
                {trackerState.dayStartHour === 0
                  ? `Active reading day: ${todayKey} (resets at midnight).`
                  : `Active reading day: ${todayKey} — readings before ${formatHourLabel(
                      trackerState.dayStartHour
                    )} count toward the previous day.`}
              </p>
            </div>

            <div className="p-3 rounded-lg bg-white dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#2B2B33] space-y-1.5">
              <label
                htmlFor="sim-chars-per-page"
                className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]"
              >
                Characters per 1 page
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="sim-chars-per-page"
                  type="number"
                  min={50}
                  max={100000}
                  step={50}
                  value={trackerState.charsPerPage}
                  onChange={(e) => onChangeCharsPerPage(normalizeCharsPerPage(e.target.value))}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md border border-[#E4E4E0] dark:border-[#2B2B33] bg-[#F7F7F5] dark:bg-[#111114] text-xs font-mono-tabular text-[#18181B] dark:text-[#F4F4F5]"
                />
                <button
                  type="button"
                  onClick={() => onChangeCharsPerPage(DEFAULT_CHARS_PER_PAGE)}
                  className="px-2.5 py-1.5 rounded-md border border-[#E4E4E0] dark:border-[#2B2B33] bg-[#F7F7F5] dark:bg-[#232329] text-[11.5px] font-medium text-[#52525B] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F4F4F5] whitespace-nowrap cursor-pointer"
                >
                  Default (1,500)
                </button>
              </div>
              <p className="text-[11.5px] text-[#71717A] dark:text-[#8B8B96] m-0">
                Controls how total characters convert into reading pages.
              </p>
            </div>

            <div className="p-3 rounded-lg bg-white dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#2B2B33] space-y-1.5">
              <span className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                Project Repository
              </span>
              <a
                href="https://github.com/your-username/daily-reading-counter"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline underline-offset-2 break-all"
                data-testid="settings-github-link"
              >
                <span>github.com/your-username/daily-reading-counter</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <p
                className="text-[11.5px] text-[#71717A] dark:text-[#8B8B96] m-0 pt-0.5 font-mono-tabular"
                data-testid="settings-version-text"
              >
                Extension version: v1.0.0
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Highlighted Selection Banner */}
            {hasActiveSelection && selectionMetrics && (
              <div
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#EFF6FF] dark:bg-[#172554] border-b border-[#DBEAFE] dark:border-[#1E3A8A]"
                data-testid="popup-selection-banner"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] m-0">
                    Highlighted on active page
                  </p>
                  <p className="text-[11.5px] text-[#52525B] dark:text-[#CBD5E1] truncate m-0">
                    &ldquo;{selectionMetrics.preview}&rdquo;
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onLogSelection}
                  className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Log +{pendingCount.toLocaleString()} ch · {pendingWords.toLocaleString()} w
                </button>
              </div>
            )}

            {/* Daily Total & Date Navigation */}
            <div className="px-3.5 py-3.5 bg-white dark:bg-[#18181C] border-b border-[#E4E4E0] dark:border-[#2B2B33]">
              <div className="flex items-center gap-1.5 mb-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (dateIndex < availableDates.length - 1) {
                      onSelectDateKey(availableDates[dateIndex + 1]);
                    }
                  }}
                  disabled={dateIndex >= availableDates.length - 1}
                  aria-label="Previous day"
                  className="inline-flex items-center justify-center w-6 h-6 rounded-md border border-[#E4E4E0] dark:border-[#2B2B33] bg-white dark:bg-[#18181C] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#F7F7F5] dark:hover:bg-[#232329] hover:text-[#18181B] dark:hover:text-[#F4F4F5] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span
                  className="text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA] min-w-[74px]"
                  data-testid="popup-date-label"
                >
                  {dateLabel}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (dateIndex > 0) {
                      onSelectDateKey(availableDates[dateIndex - 1]);
                    }
                  }}
                  disabled={dateIndex <= 0}
                  aria-label="Next day"
                  className="inline-flex items-center justify-center w-6 h-6 rounded-md border border-[#E4E4E0] dark:border-[#2B2B33] bg-white dark:bg-[#18181C] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#F7F7F5] dark:hover:bg-[#232329] hover:text-[#18181B] dark:hover:text-[#F4F4F5] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="flex items-baseline flex-wrap gap-1.5">
                    <span
                      className="text-[28px] font-bold leading-none tracking-tight text-[#18181B] dark:text-[#F4F4F5] font-mono-tabular"
                      data-testid="popup-total-chars"
                    >
                      {stats.totalChars.toLocaleString()}
                    </span>
                    <span className="text-xs text-[#71717A] dark:text-[#8B8B96]">chars</span>
                    <span className="text-sm text-[#71717A] dark:text-[#8B8B96]" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className="text-[19px] font-bold leading-none tracking-tight text-[#18181B] dark:text-[#F4F4F5] font-mono-tabular"
                      data-testid="popup-total-words"
                    >
                      {stats.totalWords.toLocaleString()}
                    </span>
                    <span className="text-xs text-[#71717A] dark:text-[#8B8B96]">words</span>
                  </div>
                  <div
                    className="text-[11.5px] text-[#71717A] dark:text-[#8B8B96] mt-1.5 font-mono-tabular"
                    data-testid="popup-pages-summary"
                  >
                    {stats.readPagesLabel} ({stats.charsPerPage.toLocaleString()} ch/pg) ·{' '}
                    {stats.pageCount} {stats.pageCount === 1 ? 'site' : 'sites'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onUndo}
                  disabled={!stats.lastUndoItem}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E4E4E0] dark:border-[#2B2B33] bg-white dark:bg-[#18181C] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#F7F7F5] dark:hover:bg-[#232329] hover:text-[#18181B] dark:hover:text-[#F4F4F5] text-xs font-medium whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {stats.lastUndoItem
                      ? `Undo (-${(trackerState.countSpaces
                          ? stats.lastUndoItem.charsWithSpaces
                          : stats.lastUndoItem.charsWithoutSpaces
                        ).toLocaleString()})`
                      : 'Undo'}
                  </span>
                </button>
              </div>
            </div>

            {/* Ranked Page Breakdown */}
            <div className="px-3.5 py-3 max-h-[300px] overflow-y-auto">
              <div className="flex items-baseline justify-between mb-2">
                <h3 className="text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA] m-0">
                  Pages Read Today
                </h3>
                <span className="text-[11px] text-[#71717A] dark:text-[#8B8B96]">Highest first</span>
              </div>

              {stats.pages.length === 0 ? (
                <div className="py-6 px-4 text-center bg-white dark:bg-[#18181C] border border-dashed border-[#E4E4E0] dark:border-[#2B2B33] rounded-lg">
                  <p className="text-[13px] font-semibold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                    No reading logged for {dateLabel.toLowerCase()}
                  </p>
                  <p className="text-xs text-[#52525B] dark:text-[#A1A1AA] m-0">
                    Highlight any passage in the article beside this popup to log it.
                  </p>
                </div>
              ) : (
                <ul className="space-y-1.5 list-none p-0 m-0" data-testid="popup-pages-list">
                  {stats.pages.map((page: any, idx: number) => {
                    const widthPct = Math.max(4, Math.round((page.activeChars / topChars) * 100));
                    return (
                      <li
                        key={page.url}
                        className="flex items-start gap-2.5 p-2.5 bg-white dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#2B2B33] rounded-lg hover:border-[#D4D4CE] dark:hover:border-[#3C3C47]"
                        data-testid="popup-page-row"
                      >
                        <span className="w-4 text-[11.5px] font-semibold text-[#71717A] dark:text-[#8B8B96] font-mono-tabular pt-0.5 shrink-0">
                          {idx + 1}.
                        </span>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenPageUrl(page.url)}
                              className="text-left text-[13px] font-semibold text-[#18181B] dark:text-[#F4F4F5] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] hover:underline underline-offset-2 truncate cursor-pointer"
                              title={`Open ${page.title}`}
                            >
                              {page.title}
                            </button>
                            <span className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5] font-mono-tabular whitespace-nowrap shrink-0">
                              {page.activeChars.toLocaleString()} chars
                            </span>
                          </div>

                          <div className="text-[11.5px] text-[#71717A] dark:text-[#8B8B96] truncate mt-0.5">
                            {page.domain} · {page.words.toLocaleString()}{' '}
                            {page.words === 1 ? 'word' : 'words'} · {page.logCount}{' '}
                            {page.logCount === 1 ? 'log' : 'logs'}
                          </div>

                          <div className="w-full h-[3px] rounded-full bg-[#EFEFE9] dark:bg-[#232329] mt-1.5 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] transition-all duration-200"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onDeletePage(page.url)}
                          aria-label={`Delete ${page.title}`}
                          className="inline-flex items-center justify-center w-6 h-6 rounded-md text-[#71717A] dark:text-[#8B8B96] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3B171B] shrink-0 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}

        {/* Popup Footer */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white dark:bg-[#18181C] border-t border-[#E4E4E0] dark:border-[#2B2B33]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySummary}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                copied
                  ? 'border-[#BBF7D0] dark:border-[#166534] bg-[#F0FDF4] dark:bg-[#132A1C] text-[#15803D] dark:text-[#4ADE80]'
                  : 'border-[#E4E4E0] dark:border-[#2B2B33] bg-white dark:bg-[#18181C] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#F7F7F5] dark:hover:bg-[#232329] hover:text-[#18181B] dark:hover:text-[#F4F4F5]'
              }`}
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copied' : 'Copy summary'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E4E4E0] dark:border-[#2B2B33] bg-white dark:bg-[#18181C] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#F7F7F5] dark:hover:bg-[#232329] hover:text-[#18181B] dark:hover:text-[#F4F4F5] text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>Export CSV</span>
            </button>
          </div>

          <span className="text-[11px] text-[#71717A] dark:text-[#8B8B96] whitespace-nowrap">
            Offline · Local storage
          </span>
        </div>
      </div>
    </div>
  );
};
