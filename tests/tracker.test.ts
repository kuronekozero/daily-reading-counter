import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePagesRead,
  countWords,
  createEmptyState,
  deletePageEntry,
  extractDomain,
  formatBadgeCount,
  formatDateLabel,
  formatDayCsv,
  formatDaySummaryText,
  formatPagesRead,
  getAvailableDateKeys,
  getDayStats,
  getLocalDateKey,
  logSelection,
  measureText,
  normalizePageUrl,
  sanitizeState,
  undoLastLog,
} from '../extension/shared/tracker.js';

test('measureText accurately counts characters with and without whitespace', () => {
  assert.deepEqual(measureText('   \n\t '), {
    charsWithSpaces: 0,
    charsWithoutSpaces: 0,
    words: 0,
    preview: '',
  });

  const sample = '  Hello,   world!\nNext line.  ';
  const result = measureText(sample);
  assert.equal(result.charsWithSpaces, 26);
  assert.equal(result.charsWithoutSpaces, 21);
  assert.equal(result.words, 4);
});

test('countWords accurately segments European and Asian languages (Japanese, Chinese, Korean)', () => {
  assert.equal(countWords("L'été dernier, j'ai lu trois articles intéressants."), 7);
  // Chinese: 今天 我 读了 一篇 关于 浏览 器 扩展 开发 的 深度 文章 (12)
  assert.equal(countWords('今天我读了一篇关于浏览器扩展开发的深度文章。'), 12);
  // Japanese: 今日 は ブラウザ 拡張 機能 について の 記事 を 読み ま した (12)
  assert.equal(countWords('今日はブラウザ拡張機能についての記事を読みました。'), 12);
  // Korean (7)
  assert.equal(countWords('오늘은 브라우저 확장 프로그램에 대한 글을 읽었습니다.'), 7);
  // Mixed English + Japanese + Chinese
  assert.equal(countWords('Read 1500 chars of 日本語 and 中文 today!'), 8);
});

test('getLocalDateKey shifts local reading day cleanly for night owls / shift workers', () => {
  const twoAm = new Date(2026, 11, 18, 2, 30, 0);
  const fiveAm = new Date(2026, 11, 18, 5, 0, 0);

  // Midnight default
  assert.equal(getLocalDateKey(twoAm, 0), '2026-12-18');
  // 4:00 AM rollover: 2:30 AM still belongs to Dec 17; 5:00 AM starts Dec 18
  assert.equal(getLocalDateKey(twoAm, 4), '2026-12-17');
  assert.equal(getLocalDateKey(fiveAm, 4), '2026-12-18');

  let state = { ...createEmptyState(), dayStartHour: 4 };
  const res = logSelection(
    state,
    { url: 'https://nightshift.dev/post', title: 'Late Night Read', text: 'Reading at 2 AM.' },
    twoAm
  );
  assert.ok(res);
  assert.equal(res.dateKey, '2026-12-17');
});

test('calculatePagesRead and formatPagesRead respect configurable charsPerPage', () => {
  assert.equal(calculatePagesRead(1500, 1500), 1);
  assert.equal(formatPagesRead(1500, 1500), '1 page');
  assert.equal(formatPagesRead(2250, 1500), '1.5 pages');
  assert.equal(formatPagesRead(1800, 1800), '1 page');
  assert.equal(formatPagesRead(0, 1500), '0 pages');
});

test('normalizePageUrl strips hash fragments while preserving query params', () => {
  assert.equal(
    normalizePageUrl('https://news.ycombinator.com/item?id=42#comment-1'),
    'https://news.ycombinator.com/item?id=42'
  );
  assert.equal(extractDomain('https://www.nytimes.com/2026/article.html'), 'nytimes.com');
});

test('formatBadgeCount formats numbers compactly for the toolbar badge', () => {
  assert.equal(formatBadgeCount(0), '');
  assert.equal(formatBadgeCount(95), '95');
  assert.equal(formatBadgeCount(999), '999');
  assert.equal(formatBadgeCount(1000), '1k');
  assert.equal(formatBadgeCount(4230), '4.2k');
  assert.equal(formatBadgeCount(12400), '12k');
  assert.equal(formatBadgeCount(1250000), '1.3m');
});

test('logSelection accumulates chars and words on the same page URL and ranks highest first', () => {
  let state = createEmptyState();
  const day = new Date(2026, 11, 17, 10, 0, 0);
  const dateKey = getLocalDateKey(day);

  const r1 = logSelection(
    state,
    {
      url: 'https://example.com/essay#section-1',
      title: 'Deep Reading Essay',
      text: 'First paragraph read.',
    },
    day
  );
  assert.ok(r1);
  state = r1.nextState;

  const r2 = logSelection(
    state,
    {
      url: 'https://example.com/essay#section-2',
      title: 'Deep Reading Essay',
      text: 'Second longer paragraph that also belongs to the same page.',
    },
    new Date(2026, 11, 17, 10, 5, 0)
  );
  assert.ok(r2);
  state = r2.nextState;

  const r3 = logSelection(
    state,
    {
      url: 'https://another.org/short-note',
      title: 'Short Note',
      text: 'Brief note.',
    },
    new Date(2026, 11, 17, 10, 10, 0)
  );
  assert.ok(r3);
  state = r3.nextState;

  const stats = getDayStats(state, dateKey);
  assert.equal(stats.pageCount, 2);
  assert.equal(stats.pages[0].url, 'https://example.com/essay');
  assert.equal(stats.pages[0].logCount, 2);
  assert.equal(stats.pages[0].charsWithSpaces, 21 + 59);
  assert.equal(stats.pages[0].words, 3 + 10);
  assert.equal(stats.totalWords, 15);
  assert.equal(stats.totalChars, 21 + 59 + 11);

  state = { ...state, countSpaces: false };
  const noSpaceStats = getDayStats(state, dateKey);
  assert.equal(noSpaceStats.countSpaces, false);
  assert.ok(noSpaceStats.totalChars < stats.totalChars);
});

test('undoLastLog reverts chars and words and removes page when count reaches 0', () => {
  let state = createEmptyState();
  const day = new Date(2026, 11, 17, 12, 0, 0);
  const dateKey = getLocalDateKey(day);

  state = logSelection(
    state,
    { url: 'https://a.com/1', title: 'Page A', text: 'Alpha beta' },
    day
  )!.nextState;
  state = logSelection(
    state,
    { url: 'https://a.com/1', title: 'Page A', text: 'Gamma delta' },
    day
  )!.nextState;

  let stats = getDayStats(state, dateKey);
  assert.equal(stats.totalWords, 4);

  const u1 = undoLastLog(state, dateKey);
  assert.ok(u1);
  state = u1.nextState;
  stats = getDayStats(state, dateKey);
  assert.equal(stats.totalChars, 10);
  assert.equal(stats.totalWords, 2);
  assert.equal(stats.pages[0].logCount, 1);

  const u2 = undoLastLog(state, dateKey);
  assert.ok(u2);
  state = u2.nextState;
  stats = getDayStats(state, dateKey);
  assert.equal(stats.totalChars, 0);
  assert.equal(stats.totalWords, 0);
  assert.equal(stats.pageCount, 0);
});

test('deletePageEntry, sanitizeState defaults, and export formatting include words and pages', () => {
  const migrated = sanitizeState({ countSpaces: false, days: {} });
  assert.equal(migrated.dayStartHour, 0);
  assert.equal(migrated.charsPerPage, 1500);
  assert.equal(migrated.theme, 'light');

  let state = createEmptyState();
  const yesterday = new Date(2026, 11, 16, 18, 0, 0);
  const today = new Date(2026, 11, 17, 9, 0, 0);
  const yKey = getLocalDateKey(yesterday);
  const tKey = getLocalDateKey(today);

  state = logSelection(
    state,
    { url: 'https://old.com/a', title: 'Yesterday Read', text: 'Yesterday text' },
    yesterday
  )!.nextState;
  state = logSelection(
    state,
    { url: 'https://drop.com/b', title: 'Drop', text: 'Drop this' },
    yesterday
  )!.nextState;
  state = deletePageEntry(state, yKey, 'https://drop.com/b');

  state = logSelection(
    state,
    { url: 'https://new.com/b', title: 'Today Read', text: 'Today text' },
    today
  )!.nextState;

  assert.equal(formatDateLabel(tKey, tKey), 'Today');
  assert.equal(formatDateLabel(yKey, tKey), 'Yesterday');
  assert.deepEqual(getAvailableDateKeys(state, tKey), [tKey, yKey]);

  const summary = formatDaySummaryText(state, yKey, tKey);
  assert.match(summary, /Daily Reading Log — Yesterday \(2026-12-16\)/);
  assert.match(summary, /2 words/);
  assert.match(summary, /Yesterday Read \(old\.com\) — 14 chars · 2 words/);

  const csv = formatDayCsv(state, yKey);
  assert.match(
    csv,
    /Rank,Title,Domain,URL,Chars \(With Spaces\),Chars \(No Spaces\),Words,Pages Read,Logs/
  );
  assert.match(csv, /"Yesterday Read","old\.com"/);
});
