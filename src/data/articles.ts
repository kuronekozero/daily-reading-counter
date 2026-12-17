import { createEmptyState, getLocalDateKey, logSelection } from '../../extension/shared/tracker.js';

export interface SampleArticle {
  id: string;
  url: string;
  domain: string;
  title: string;
  byline: string;
  readTime: string;
  paragraphs: string[];
}

export const SAMPLE_ARTICLES: SampleArticle[] = [
  {
    id: 'attention',
    url: 'https://longform.press/architecture-of-attention',
    domain: 'longform.press',
    title: 'The Architecture of Unhurried Attention',
    byline: 'Clara Vance',
    readTime: '6 min read',
    paragraphs: [
      'Every medium subtly trains the eye in how quickly it expects to be consumed. A printed broadsheet rewards slow, deliberate scanning across wide columns, whereas a real-time feed fragments focus into three-second bursts of recognition.',
      'When readers slow down enough to track what they actually finish—rather than what they merely open in background tabs—their relationship with information changes. A single finished essay carries more durable insight than twenty skimmed headlines.',
      'Measuring reading volume by characters and words rather than tab count offers an honest signal. Whether you are moving through dense technical documentation, investigative journalism, or archival letters, each highlighted section represents genuine cognitive engagement.',
    ],
  },
  {
    id: 'typography',
    url: 'https://typecraft.journal/measure-and-cognitive-load',
    domain: 'typecraft.journal',
    title: 'Line Measure, Rhythm, and Cognitive Load',
    byline: 'Marcus Lindqvist',
    readTime: '5 min read',
    paragraphs: [
      'Typographers have known for centuries that the comfortable line measure sits between sixty and seventy-five characters. Too narrow, and the eye fatigues from constant line returns; too wide, and tracking back to the left margin becomes disorienting.',
      'Good digital reading tools stay invisible until the moment you need them. When an interface respects quiet whitespace and tabular alignment, numbers feel trustworthy without shouting for attention.',
    ],
  },
  {
    id: 'cjk-reading',
    url: 'https://eastasia.review/multilingual-reading-notes',
    domain: 'eastasia.review',
    title: 'Reading Across Scripts: Japanese & Chinese Notes',
    byline: 'Kenji Sato',
    readTime: '4 min read',
    paragraphs: [
      '今日はブラウザ拡張機能を使って、日本語の記事をどのくらい読んだか記録してみます。漢字と仮名が混ざる文章でも単語数が正確に計算されます。',
      '今天我读了一篇关于浏览器扩展开发的深度文章。即使没有空格分隔，中文文本依然可以准确统计词数与字符数。',
      'Switching seamlessly between English, Japanese, and Chinese articles lets bilingual readers maintain a single unified ledger for their daily reading habit.',
    ],
  },
];

export function createSeededTrackerState(now = new Date()) {
  let state = createEmptyState();

  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 17, 30, 0);
  const twoDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2, 19, 15, 0);

  state = logSelection(
    state,
    {
      url: SAMPLE_ARTICLES[0].url,
      title: SAMPLE_ARTICLES[0].title,
      text: SAMPLE_ARTICLES[0].paragraphs.slice(0, 2).join(' '),
      dateKey: getLocalDateKey(yesterday, state.dayStartHour),
    },
    yesterday
  )!.nextState;

  state = logSelection(
    state,
    {
      url: SAMPLE_ARTICLES[1].url,
      title: SAMPLE_ARTICLES[1].title,
      text: SAMPLE_ARTICLES[1].paragraphs[0],
      dateKey: getLocalDateKey(yesterday, state.dayStartHour),
    },
    new Date(yesterday.getTime() + 180000)
  )!.nextState;

  state = logSelection(
    state,
    {
      url: SAMPLE_ARTICLES[2].url,
      title: SAMPLE_ARTICLES[2].title,
      text: SAMPLE_ARTICLES[2].paragraphs.join(' '),
      dateKey: getLocalDateKey(twoDaysAgo, state.dayStartHour),
    },
    twoDaysAgo
  )!.nextState;

  state = logSelection(
    state,
    {
      url: SAMPLE_ARTICLES[1].url,
      title: SAMPLE_ARTICLES[1].title,
      text: SAMPLE_ARTICLES[1].paragraphs[0],
      dateKey: getLocalDateKey(now, state.dayStartHour),
    },
    now
  )!.nextState;

  return state;
}
