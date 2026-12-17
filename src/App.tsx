/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Download } from 'lucide-react';
import {
  STORAGE_KEY,
  deletePageEntry,
  getDayStats,
  getLocalDateKey,
  logSelection,
  measureText,
  sanitizeState,
  undoLastLog,
} from '../extension/shared/tracker.js';
import { ExtensionPopupSimulator } from './components/ExtensionPopupSimulator';
import { InstallGuideSection } from './components/InstallGuideSection';
import { SAMPLE_ARTICLES, createSeededTrackerState } from './data/articles';

interface ToastState {
  id: number;
  primary: string;
  secondary: string;
}

interface ContextMenuState {
  x: number;
  y: number;
  text: string;
  chars: number;
  words: number;
}

const LOCAL_SIM_STORAGE_KEY = `${STORAGE_KEY}_web_sandbox_v2`;

function loadInitialTrackerState() {
  try {
    const raw = localStorage.getItem(LOCAL_SIM_STORAGE_KEY);
    if (raw) {
      return sanitizeState(JSON.parse(raw));
    }
  } catch {
    // Fallback to seeded sample state
  }
  return createSeededTrackerState();
}

export default function App() {
  const [trackerState, setTrackerState] = useState(loadInitialTrackerState);
  const [selectedDateKey, setSelectedDateKey] = useState(() =>
    getLocalDateKey(new Date(), trackerState.dayStartHour)
  );
  const [activeArticleId, setActiveArticleId] = useState(SAMPLE_ARTICLES[0].id);
  const [activeSelection, setActiveSelection] = useState<{
    text: string;
    url: string;
    title: string;
  } | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const articleBodyRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const activeArticle =
    SAMPLE_ARTICLES.find((a) => a.id === activeArticleId) || SAMPLE_ARTICLES[0];

  useEffect(() => {
    document.documentElement.classList.toggle('dark', trackerState.theme === 'dark');
    try {
      localStorage.setItem(LOCAL_SIM_STORAGE_KEY, JSON.stringify(trackerState));
    } catch {
      // Ignore storage quota errors
    }
  }, [trackerState]);

  const showToast = useCallback((primary: string, secondary: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), primary, secondary });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  const commitSelectionLog = useCallback(
    (textToLog: string) => {
      const result = logSelection(trackerState, {
        url: activeArticle.url,
        title: activeArticle.title,
        text: textToLog,
      });
      if (!result) return;

      setTrackerState(result.nextState);
      setSelectedDateKey(result.dateKey);
      setActiveSelection(null);
      setContextMenu(null);
      window.getSelection()?.removeAllRanges();

      const stats = getDayStats(result.nextState, result.dateKey);
      const added = stats.countSpaces ? result.addedWithSpaces : result.addedWithoutSpaces;
      showToast(
        `+${added.toLocaleString()} chars · ${result.addedWords.toLocaleString()} ${
          result.addedWords === 1 ? 'word' : 'words'
        }`,
        `${stats.totalChars.toLocaleString()} chars · ${stats.totalWords.toLocaleString()} words · ${stats.readPagesLabel}`
      );
    },
    [activeArticle.title, activeArticle.url, showToast, trackerState]
  );

  const syncSelectionFromDom = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !articleBodyRef.current) {
      setActiveSelection(null);
      return;
    }

    const anchorInside = articleBodyRef.current.contains(sel.anchorNode);
    const focusInside = articleBodyRef.current.contains(sel.focusNode);
    if (!anchorInside && !focusInside) {
      return;
    }

    const text = sel.toString();
    const { charsWithSpaces } = measureText(text);
    if (charsWithSpaces > 0) {
      setActiveSelection({
        text,
        url: activeArticle.url,
        title: activeArticle.title,
      });
    } else {
      setActiveSelection(null);
    }
  }, [activeArticle.title, activeArticle.url]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
      }
    };

    const onGlobalClick = () => {
      setContextMenu(null);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('click', onGlobalClick);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('click', onGlobalClick);
    };
  }, []);

  const handleArticleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    const sel = window.getSelection();
    const selectedText = sel && !sel.isCollapsed ? sel.toString() : activeSelection?.text || '';
    const metrics = measureText(selectedText);
    if (metrics.charsWithSpaces === 0) {
      setContextMenu(null);
      return;
    }

    e.preventDefault();
    const chars = trackerState.countSpaces ? metrics.charsWithSpaces : metrics.charsWithoutSpaces;
    const x = Math.min(e.clientX, window.innerWidth - 260);
    const y = Math.min(e.clientY, window.innerHeight - 80);
    setContextMenu({ x, y, text: selectedText, chars, words: metrics.words });
  };

  const handleHighlightFirstParagraph = () => {
    if (!articleBodyRef.current) return;
    const firstParagraph = articleBodyRef.current.querySelector('p');
    if (!firstParagraph) return;

    const range = document.createRange();
    range.selectNodeContents(firstParagraph);
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }

    const text = firstParagraph.textContent || '';
    setActiveSelection({
      text,
      url: activeArticle.url,
      title: activeArticle.title,
    });
  };

  const handleOpenPageUrl = (url: string) => {
    const match = SAMPLE_ARTICLES.find((a) => a.url === url);
    if (match) {
      setActiveArticleId(match.id);
      setActiveSelection(null);
      window.getSelection()?.removeAllRanges();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] dark:bg-[#111114] text-[#18181B] dark:text-[#F4F4F5]">
      {/* 3-Zone Top Bar */}
      <header className="bg-white dark:bg-[#18181C] border-b border-[#E4E4E0] dark:border-[#2B2B33]">
        <div className="max-w-[1160px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5] whitespace-nowrap shrink-0"
          >
            Daily Reading Counter
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#52525B] dark:text-[#A1A1AA]">
            <a
              href="#sandbox"
              className="hover:text-[#18181B] dark:hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              Interactive Sandbox
            </a>
            <a
              href="#install"
              className="hover:text-[#18181B] dark:hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              Install Extension
            </a>
            <a
              href="#workflows"
              className="hover:text-[#18181B] dark:hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
          </nav>

          <div className="shrink-0">
            <a
              href="/daily-reading-counter.zip"
              download="daily-reading-counter.zip"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#18181B] hover:bg-[#27272A] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .zip</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main id="sandbox" className="flex-1">
        <div className="max-w-[1160px] mx-auto px-6 py-10 md:py-12">
          <div className="max-w-2xl mb-8">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5] text-balance">
              Track every character, word, and page you read without breaking focus
            </h1>
            <p className="text-[15px] text-[#52525B] dark:text-[#A1A1AA] mt-2.5 leading-relaxed">
              Highlight any passage in English, Japanese, or Chinese below, then right-click{' '}
              <strong>Log Read Text</strong> or click <strong>Log</strong> in the live extension
              popup beside it.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Simulated Web Page Reader */}
            <section
              className="lg:col-span-7 bg-white dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#2B2B33] rounded-xl overflow-hidden"
              aria-label="Interactive article reading sandbox"
            >
              {/* Browser Tab & URL Strip */}
              <div className="px-4 py-3 bg-[#EFEFE9] dark:bg-[#232329] border-b border-[#E4E4E0] dark:border-[#2B2B33] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {SAMPLE_ARTICLES.map((article) => {
                    const isActive = article.id === activeArticle.id;
                    return (
                      <button
                        key={article.id}
                        type="button"
                        onClick={() => {
                          setActiveArticleId(article.id);
                          setActiveSelection(null);
                          setContextMenu(null);
                          window.getSelection()?.removeAllRanges();
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'bg-white dark:bg-[#18181C] text-[#18181B] dark:text-[#F4F4F5] font-semibold shadow-xs'
                            : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F4F4F5]'
                        }`}
                      >
                        {article.domain}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleHighlightFirstParagraph}
                  className="px-3 py-1.5 rounded-lg border border-[#D4D4CE] dark:border-[#3C3C47] bg-white dark:bg-[#18181C] hover:bg-[#F7F7F5] dark:hover:bg-[#232329] text-xs font-medium text-[#18181B] dark:text-[#F4F4F5] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Select passage
                </button>
              </div>

              {/* Simulated Address Bar */}
              <div className="px-5 py-2 border-b border-[#E4E4E0] dark:border-[#2B2B33] bg-[#FAFAF8] dark:bg-[#141418] flex items-center justify-between gap-3">
                <span className="text-xs text-[#71717A] dark:text-[#8B8B96] font-mono-tabular truncate">
                  {activeArticle.url}
                </span>
                <span className="text-xs text-[#71717A] dark:text-[#8B8B96] whitespace-nowrap shrink-0">
                  Right-click selection to log
                </span>
              </div>

              {/* Article Content */}
              <article
                ref={articleBodyRef}
                onMouseUp={syncSelectionFromDom}
                onKeyUp={syncSelectionFromDom}
                onContextMenu={handleArticleContextMenu}
                className="px-6 py-8 md:px-10 md:py-10 select-text"
                data-testid="reading-sandbox-article"
              >
                <div className="text-xs text-[#71717A] dark:text-[#8B8B96] mb-3">
                  <span>{activeArticle.byline}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{activeArticle.readTime}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{activeArticle.domain}</span>
                </div>

                <h2 className="font-editorial text-2xl md:text-[28px] font-semibold leading-tight tracking-tight text-[#18181B] dark:text-[#F4F4F5] mb-6 text-balance">
                  {activeArticle.title}
                </h2>

                <div className="space-y-5 font-editorial text-[17px] leading-[1.72] text-[#27272A] dark:text-[#D4D4D8]">
                  {activeArticle.paragraphs.map((paragraph, index) => (
                    <p key={index} className="m-0">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </article>
            </section>

            {/* Right Column: Live Extension Popup Simulator */}
            <aside className="lg:col-span-5 flex flex-col items-center lg:items-end">
              <ExtensionPopupSimulator
                trackerState={trackerState}
                selectedDateKey={selectedDateKey}
                onSelectDateKey={setSelectedDateKey}
                activeSelection={activeSelection}
                onLogSelection={() => {
                  if (activeSelection) {
                    commitSelectionLog(activeSelection.text);
                  }
                }}
                onToggleSpaces={(countSpaces) => {
                  setTrackerState((prev: any) => ({ ...prev, countSpaces }));
                }}
                onToggleTheme={(theme) => {
                  setTrackerState((prev: any) => ({ ...prev, theme }));
                }}
                onChangeDayStartHour={(dayStartHour) => {
                  setTrackerState((prev: any) => ({ ...prev, dayStartHour }));
                  setSelectedDateKey(getLocalDateKey(new Date(), dayStartHour));
                }}
                onChangeCharsPerPage={(charsPerPage) => {
                  setTrackerState((prev: any) => ({ ...prev, charsPerPage }));
                }}
                onUndo={() => {
                  const res = undoLastLog(trackerState, selectedDateKey);
                  if (res) {
                    setTrackerState(res.nextState);
                  }
                }}
                onDeletePage={(pageUrl) => {
                  setTrackerState((prev: any) => deletePageEntry(prev, selectedDateKey, pageUrl));
                }}
                onOpenPageUrl={handleOpenPageUrl}
              />

              <div className="w-full max-w-[436px] mt-3 flex items-center justify-between px-1">
                <span className="text-xs text-[#71717A] dark:text-[#8B8B96]">
                  Live offline simulation in browser storage
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const fresh = createSeededTrackerState();
                    setTrackerState(fresh);
                    setSelectedDateKey(getLocalDateKey(new Date(), fresh.dayStartHour));
                    setActiveSelection(null);
                  }}
                  className="text-xs font-medium text-[#52525B] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F4F4F5] underline underline-offset-2 cursor-pointer"
                >
                  Reset sample data
                </button>
              </div>
            </aside>
          </div>
        </div>

        <InstallGuideSection />
      </main>

      <footer className="border-t border-[#E4E4E0] dark:border-[#2B2B33] bg-[#F7F7F5] dark:bg-[#111114]">
        <div className="max-w-[1160px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#71717A] dark:text-[#8B8B96]">
          <span>Daily Reading Counter v1.0.0 · Manifest V3 Browser Extension</span>
          <span>100% offline · Zero external accounts or tracking</span>
        </div>
      </footer>

      {/* Simulated Right-Click Context Menu */}
      {contextMenu && (
        <div
          role="menu"
          aria-label="Selection context menu"
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
          className="fixed z-50 min-w-[250px] py-1.5 bg-white dark:bg-[#18181C] border border-[#D4D4CE] dark:border-[#3C3C47] rounded-lg shadow-lg"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => commitSelectionLog(contextMenu.text)}
            className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-[#18181B] dark:text-[#F4F4F5] hover:bg-[#1D4ED8] hover:text-white flex items-center justify-between gap-3 cursor-pointer"
          >
            <span>Log Read Text</span>
            <span className="text-xs opacity-75 font-mono-tabular">
              +{contextMenu.chars.toLocaleString()} ch · {contextMenu.words.toLocaleString()} w
            </span>
          </button>
        </div>
      )}

      {/* Instant Unobtrusive On-Page Toast Confirmation */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="on-page-toast"
          className="fixed right-5 bottom-5 z-50 pointer-events-none flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#18181B] text-[#FAFAFA] shadow-lg border border-white/10"
        >
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#2563EB] text-white shrink-0">
            <Check className="w-3 h-3" />
          </span>
          <div className="flex flex-col">
            <span className="text-[13px] font-semibold leading-tight font-mono-tabular">
              {toast.primary}
            </span>
            <span className="text-[11.5px] text-[#D4D4D8] leading-tight mt-0.5 font-mono-tabular">
              {toast.secondary}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
