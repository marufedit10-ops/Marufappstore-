import type { AppListing } from '../types/app';
import type {
  SearchConfig,
  SearchRankingWeights,
  SearchSynonymGroup,
} from '../types/moderation';
import { CATEGORIES } from '../config/brand';

export const DEFAULT_RANKING_WEIGHTS: SearchRankingWeights = {
  exactName: 1200,
  prefixName: 720,
  partialName: 420,
  alternativeName: 520,
  keyword: 260,
  category: 220,
  typoFuzzy: 190,
  ratingBoost: 18,
  popularityBoost: 24,
};

export const DEFAULT_SYNONYM_GROUPS: SearchSynonymGroup[] = [
  {
    id: 'syn-esports',
    canonical: 'tournament',
    terms: ['tournament', 'esports', 'e-sports', 'competition', 'championship', 'battle', 'match', 'contest', 'gaming', 'game', 'games', 'khela', 'khelo', 'টুর্নামেন্ট', 'টূর্নামেন্ট', 'খেলা', 'গেম', 'গেমিং'],
  },
  {
    id: 'syn-bangladesh',
    canonical: 'bangladesh',
    terms: ['bangladesh', 'bd', 'bangla', 'bengali', 'বাংলাদেশ', 'বাংলা', 'দেশি'],
  },
  {
    id: 'syn-video',
    canonical: 'video',
    terms: ['video', 'videos', 'youtube', 'tube', 'stream', 'streaming', 'player', 'watch', 'movie', 'reel', 'reels', 'ভিডিও', 'টিউব', 'মুভি'],
  },
  {
    id: 'syn-social',
    canonical: 'social',
    terms: ['social', 'chat', 'message', 'messenger', 'whatsapp', 'facebook', 'instagram', 'connect', 'community', 'চ্যাট', 'মেসেজ', 'সোশ্যাল'],
  },
  {
    id: 'syn-photo',
    canonical: 'photo',
    terms: ['photo', 'image', 'picture', 'pic', 'camera', 'gallery', 'editor', 'edit', 'filter', 'ফটো', 'ছবি', 'ক্যামেরা', 'এডিটর'],
  },
  {
    id: 'syn-music',
    canonical: 'music',
    terms: ['music', 'audio', 'song', 'songs', 'mp3', 'sound', 'player', 'radio', 'podcast', 'গান', 'মিউজিক', 'অডিও'],
  },
  {
    id: 'syn-tools',
    canonical: 'tools',
    terms: ['tools', 'tool', 'utility', 'utilities', 'scanner', 'calculator', 'cleaner', 'manager', 'file', 'files', 'টুলস', 'ইউটিলিটি'],
  },
  {
    id: 'syn-education',
    canonical: 'education',
    terms: ['education', 'learn', 'learning', 'study', 'course', 'book', 'books', 'dictionary', 'quiz', 'শিক্ষা', 'পড়া', 'বই'],
  },
  {
    id: 'syn-news',
    canonical: 'news',
    terms: ['news', 'media', 'magazine', 'article', 'headline', 'khobor', 'খবর', 'নিউজ', 'পত্রিকা'],
  },
];

export const DEFAULT_CATEGORY_KEYWORDS: Record<string, string[]> = {
  action: ['action', 'battle', 'fight', 'combat', 'shooter', 'fps', 'esports', 'tournament', 'competition', 'khela', 'game', 'gaming', 'গেম', 'খেলা'],
  arcade: ['arcade', 'casual', 'runner', 'classic', 'retro', 'fun', 'game', 'gaming', 'গেম'],
  racing: ['racing', 'car', 'bike', 'drift', 'speed', 'track', 'drive', 'race', 'gaming', 'গাড়ি', 'রেস'],
  puzzle: ['puzzle', 'brain', 'logic', 'chess', 'quiz', 'card', 'board', 'smart', 'gaming', 'পাজল'],
  sports: ['sports', 'cricket', 'football', 'soccer', 'match', 'score', 'tournament', 'esports', 'competition', 'khela', 'khelo', 'gaming', 'খেলা', 'ক্রিকেট', 'ফুটবল'],
  strategy: ['strategy', 'tactics', 'tower', 'defense', 'war', 'clan', 'battle', 'esports', 'competition', 'gaming'],
  productivity: ['productivity', 'notes', 'todo', 'task', 'calendar', 'office', 'pdf', 'docs', 'work', 'scan'],
  tools: ['tools', 'utility', 'file', 'manager', 'cleaner', 'battery', 'vpn', 'wifi', 'qr', 'calculator', 'টুলস'],
  social: ['social', 'chat', 'messenger', 'messaging', 'community', 'network', 'talk', 'call', 'friends', 'চ্যাট'],
  media: ['media', 'video', 'youtube', 'tube', 'streaming', 'music', 'audio', 'song', 'player', 'watch', 'movie', 'ভিডিও', 'গান'],
  photography: ['photo', 'camera', 'editor', 'filter', 'selfie', 'gallery', 'collage', 'image', 'pic', 'ফটো', 'ছবি'],
  education: ['education', 'learn', 'study', 'school', 'course', 'book', 'dictionary', 'quran', 'exam', 'শিক্ষা', 'বই'],
  finance: ['finance', 'wallet', 'money', 'budget', 'expense', 'bank', 'pay', 'payment', 'calculator', 'টাকা', 'বাজেট'],
  news: ['news', 'newspaper', 'magazine', 'headline', 'khobor', 'weather', 'updates', 'খবর', 'নিউজ'],
  health: ['health', 'fitness', 'workout', 'exercise', 'step', 'diet', 'yoga', 'tracker', 'স্বাস্থ্য'],
};

export const DEFAULT_SEARCH_CONFIG: SearchConfig = {
  synonyms: DEFAULT_SYNONYM_GROUPS,
  categoryKeywords: DEFAULT_CATEGORY_KEYWORDS,
  rankingWeights: DEFAULT_RANKING_WEIGHTS,
};

/**
 * Bangla Unicode & phonetic Banglish transliteration aliases mapped to English search stems.
 * Keeps bidirectional matching clean without inventing unrelated matches.
 */
const BANGLA_TRANSLIT_MAP: Array<[RegExp, string]> = [
  [/বাংলাদেশ/g, 'bangladesh'],
  [/বাংলা/g, 'bangla'],
  [/খেলাধুলা/g, 'khela game sports'],
  [/খেলো/g, 'khelo khela'],
  [/খেলা/g, 'khela khelo game'],
  [/গেমিং/g, 'gaming game'],
  [/গেমস/g, 'games game'],
  [/গেম/g, 'game'],
  [/টুর্নামেন্ট/g, 'tournament'],
  [/টূর্নামেন্ট/g, 'tournament'],
  [/প্রতিযোগিতা/g, 'competition tournament'],
  [/ইস্পোর্টস/g, 'esports'],
  [/ভিডিও/g, 'video'],
  [/টিউব/g, 'tube'],
  [/ফটো/g, 'photo'],
  [/ছবি/g, 'photo image'],
  [/ক্যামেরা/g, 'camera'],
  [/এডিটর/g, 'editor'],
  [/গান/g, 'music song'],
  [/মিউজিক/g, 'music'],
  [/অডিও/g, 'audio music'],
  [/চ্যাট/g, 'chat social'],
  [/মেসেজ/g, 'message chat'],
  [/খবর/g, 'news'],
  [/নিউজ/g, 'news'],
  [/পত্রিকা/g, 'news magazine'],
  [/শিক্ষা/g, 'education learn'],
  [/পড়াশোনা/g, 'education study'],
  [/বই/g, 'book education'],
  [/টুলস/g, 'tools utility'],
  [/টুল/g, 'tool tools'],
  [/ক্রিকেট/g, 'cricket sports'],
  [/ফুটবল/g, 'football sports'],
  [/রেসিং/g, 'racing game'],
  [/গাড়ি|গাড়ি/g, 'car racing'],
  [/টাকা/g, 'money finance'],
  [/স্বাস্থ্য/g, 'health fitness'],
  [/ফাইল/g, 'file tools'],
];

const PHONETIC_EQUIVALENTS: Record<string, string[]> = {
  khela: ['khelo', 'game', 'sports', 'play'],
  khelo: ['khela', 'game', 'sports', 'play'],
  bd: ['bangladesh', 'bangla'],
  bangla: ['bangladesh', 'bd', 'bengali'],
  bangladesh: ['bd', 'bangla'],
  khobor: ['news'],
  gaan: ['music', 'song'],
  gan: ['music', 'song'],
  chobi: ['photo', 'image'],
  boi: ['book', 'education'],
  taka: ['money', 'finance'],
  // Common brand/category transliteration stems for "Similar Apps" discovery
  youtube: ['tube', 'video', 'streaming', 'player'],
  yt: ['youtube', 'video', 'tube'],
  facebook: ['fb', 'social', 'chat'],
  fb: ['facebook', 'social'],
  instagram: ['insta', 'photo', 'social'],
  insta: ['instagram', 'photo', 'social'],
  whatsapp: ['wa', 'chat', 'messenger', 'messaging'],
  telegram: ['tg', 'chat', 'messenger'],
  pubg: ['battle', 'shooter', 'action', 'esports', 'tournament'],
  freefire: ['battle', 'shooter', 'action', 'esports', 'tournament'],
};

const STOP_WORDS = new Set(['app', 'apps', 'apk', 'the', 'for', 'and', 'with', 'free', 'download', 'pro', 'new', 'best']);

export type MatchReason =
  | 'exact_name'
  | 'prefix_name'
  | 'partial_name'
  | 'alternative_name'
  | 'keyword'
  | 'category'
  | 'transliteration'
  | 'synonym'
  | 'fuzzy_typo'
  | 'similar_app';

export interface SearchResultItem {
  app: AppListing;
  score: number;
  matchReason: MatchReason;
  matchedTerm?: string;
}

export interface SearchSuggestionItem {
  text: string;
  type: 'app' | 'category' | 'correction' | 'keyword';
  slug?: string;
}

export interface IntelligentSearchResponse {
  query: string;
  normalizedQuery: string;
  exactOrRelevant: SearchResultItem[];
  bestMatch: SearchResultItem | null;
  similarApps: SearchResultItem[];
  didYouMean: string | null;
  totalDirectMatches: number;
}

export interface SearchOptions {
  categorySlug?: string;
  appType?: 'all' | 'app' | 'game';
  config?: Partial<SearchConfig>;
  includeAllStatuses?: boolean;
  isLiveCheck?: (app: AppListing) => boolean;
}

export function mergeSearchConfig(partial?: Partial<SearchConfig> | null): SearchConfig {
  if (!partial) return DEFAULT_SEARCH_CONFIG;
  return {
    synonyms:
      Array.isArray(partial.synonyms) && partial.synonyms.length > 0
        ? partial.synonyms
        : DEFAULT_SYNONYM_GROUPS,
    categoryKeywords:
      partial.categoryKeywords && Object.keys(partial.categoryKeywords).length > 0
        ? { ...DEFAULT_CATEGORY_KEYWORDS, ...partial.categoryKeywords }
        : DEFAULT_CATEGORY_KEYWORDS,
    rankingWeights: {
      ...DEFAULT_RANKING_WEIGHTS,
      ...(partial.rankingWeights || {}),
    },
    updatedAt: partial.updatedAt,
  };
}

/**
 * Normalizes text for resilient matching across spacing, punctuation, casing, and Unicode.
 */
export function normalizeSearchText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFKC')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[^\p{L}\p{M}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Applies Bangla-to-English transliteration hints while preserving original text.
 */
export function transliterateQuery(raw: string): string {
  let out = raw.toLowerCase().normalize('NFKC');
  for (const [pattern, replacement] of BANGLA_TRANSLIT_MAP) {
    out = out.replace(pattern, ` ${replacement} `);
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function tokenizeText(raw: string): string[] {
  const norm = normalizeSearchText(raw);
  if (!norm) return [];
  return Array.from(new Set(norm.split(' ').filter((t) => t.length >= 1)));
}

/**
 * Bounded Damerau-Levenshtein edit distance supporting adjacent transpositions
 * (e.g., "instgram" -> "instagram", "facebok" -> "facebook", "whatsap" -> "whatsapp").
 */
export function damerauLevenshtein(a: string, b: string, maxDist = 2): number {
  const la = a.length;
  const lb = b.length;
  if (a === b) return 0;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const dp: number[][] = Array.from({ length: la + 1 }, () => Array<number>(lb + 1).fill(0));
  for (let i = 0; i <= la; i += 1) dp[i][0] = i;
  for (let j = 0; j <= lb; j += 1) dp[0][j] = j;

  for (let i = 1; i <= la; i += 1) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= lb; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[la][lb];
}

function getMaxTypos(tokenLength: number): number {
  if (tokenLength <= 3) return 0;
  if (tokenLength <= 5) return 1;
  return 2;
}

/**
 * Checks if a single query token fuzzy-matches any target token, accounting for
 * single-character omissions ("facebok", "phot", "whatsap"), extra letters ("gamming"),
 * and transpositions ("khela" vs "khelo").
 */
function fuzzyMatchToken(queryTok: string, targetTokens: readonly string[]): { matched: boolean; dist: number; target?: string } {
  const maxD = getMaxTypos(queryTok.length);
  if (maxD === 0) return { matched: false, dist: 99 };
  let bestDist = maxD + 1;
  let bestTarget: string | undefined;
  for (const target of targetTokens) {
    if (target.length < 3) continue;
    const d = damerauLevenshtein(queryTok, target, maxD);
    if (d > 0 && d <= maxD && d < bestDist) {
      bestDist = d;
      bestTarget = target;
      if (d === 1) break;
    }
  }
  return bestTarget
    ? { matched: true, dist: bestDist, target: bestTarget }
    : { matched: false, dist: 99 };
}

function buildSynonymLookup(config: SearchConfig): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  const addGroup = (terms: readonly string[]) => {
    const clean = terms.map((t) => normalizeSearchText(t)).filter(Boolean);
    for (const t of clean) {
      let bucket = map.get(t);
      if (!bucket) {
        bucket = new Set<string>();
        map.set(t, bucket);
      }
      for (const other of clean) {
        if (other !== t) bucket.add(other);
      }
    }
  };
  for (const group of config.synonyms) {
    addGroup([group.canonical, ...group.terms]);
  }
  for (const [k, vals] of Object.entries(PHONETIC_EQUIVALENTS)) {
    addGroup([k, ...vals]);
  }
  return map;
}

function expandTokens(
  rawTokens: readonly string[],
  synonymMap: Map<string, Set<string>>,
): { expanded: Set<string>; translitHits: Set<string>; synonymHits: Set<string> } {
  const expanded = new Set<string>();
  const translitHits = new Set<string>();
  const synonymHits = new Set<string>();

  for (const tok of rawTokens) {
    expanded.add(tok);
    const trans = tokenizeText(transliterateQuery(tok));
    for (const t of trans) {
      if (t !== tok) {
        translitHits.add(t);
        expanded.add(t);
      }
    }
    const phon = PHONETIC_EQUIVALENTS[tok];
    if (phon) {
      for (const p of phon) {
        translitHits.add(p);
        expanded.add(p);
      }
    }
    const syns = synonymMap.get(tok);
    if (syns) {
      for (const s of syns) {
        synonymHits.add(s);
        expanded.add(s);
      }
    }
  }
  return { expanded, translitHits, synonymHits };
}

function getCategoryMeta(slug: string): { name: string; group: string } {
  const found = CATEGORIES.find((c) => c.slug === slug);
  return found ? { name: found.name, group: found.group } : { name: slug, group: 'app' };
}

/**
 * Precomputes bounded, normalized search tokens for storage on AppListing documents
 * so Firestore stores lightweight index metadata without client-side brute force.
 */
export function computeSearchTokens(
  app: Pick<
    AppListing,
    'name' | 'developerName' | 'categorySlug' | 'tags' | 'shortDescription' | 'alternativeNames' | 'searchKeywords' | 'packageName'
  >,
  partialConfig?: Partial<SearchConfig>,
): string[] {
  const config = mergeSearchConfig(partialConfig);
  const catMeta = getCategoryMeta(app.categorySlug);
  const catKeywords = config.categoryKeywords[app.categorySlug] || [];
  const rawParts = [
    app.name,
    ...(app.alternativeNames || []),
    ...(app.searchKeywords || []),
    app.developerName,
    catMeta.name,
    app.categorySlug,
    ...catKeywords,
    ...(app.tags || []),
    app.shortDescription,
  ];

  const out = new Set<string>();
  for (const part of rawParts) {
    for (const tok of tokenizeText(part)) {
      if (tok.length >= 2 && tok.length <= 40) out.add(tok);
    }
    const trans = transliterateQuery(part);
    for (const tok of tokenizeText(trans)) {
      if (tok.length >= 2 && tok.length <= 40) out.add(tok);
    }
  }
  return Array.from(out).slice(0, 80);
}

/**
 * Collects distinct searchable vocabulary from live apps for typo correction ("Did you mean...").
 */
export function findDidYouMeanSuggestion(
  apps: readonly AppListing[],
  rawQuery: string,
  partialConfig?: Partial<SearchConfig>,
): string | null {
  const queryNorm = normalizeSearchText(rawQuery);
  if (!queryNorm || queryNorm.length < 3) return null;

  // Check if any app already matches closely by substring on name
  if (apps.some((a) => normalizeSearchText(a.name).includes(queryNorm))) return null;

  const config = mergeSearchConfig(partialConfig);
  const vocab = new Set<string>();
  for (const app of apps) {
    vocab.add(normalizeSearchText(app.name));
    for (const tok of tokenizeText(app.name)) {
      if (tok.length >= 3) vocab.add(tok);
    }
    for (const alt of app.alternativeNames || []) {
      const n = normalizeSearchText(alt);
      if (n.length >= 3) vocab.add(n);
    }
    for (const kw of app.searchKeywords || []) {
      for (const tok of tokenizeText(kw)) {
        if (tok.length >= 3) vocab.add(tok);
      }
    }
  }
  for (const group of config.synonyms) {
    vocab.add(normalizeSearchText(group.canonical));
  }

  // First try full-phrase fuzzy match against app names / aliases
  let bestCandidate: string | null = null;
  let bestScore = Infinity;
  const maxPhraseDist = queryNorm.length <= 6 ? 1 : 2;
  for (const app of apps) {
    const appNameNorm = normalizeSearchText(app.name);
    const d = damerauLevenshtein(queryNorm, appNameNorm, maxPhraseDist);
    if (d > 0 && d <= maxPhraseDist && d < bestScore) {
      bestScore = d;
      bestCandidate = app.name;
    }
  }
  if (bestCandidate) return bestCandidate;

  // Otherwise try token-by-token correction (e.g. "phot editor" -> "photo editor")
  const tokens = tokenizeText(queryNorm);
  if (tokens.length === 0) return null;
  let changed = false;
  const vocabList = Array.from(vocab);
  const corrected = tokens.map((tok) => {
    if (vocab.has(tok) || tok.length < 4) return tok;
    const match = fuzzyMatchToken(tok, vocabList);
    if (match.matched && match.target) {
      changed = true;
      return match.target;
    }
    return tok;
  });

  if (!changed) return null;
  const rebuilt = corrected.join(' ');
  return rebuilt === queryNorm ? null : rebuilt;
}

/**
 * Generates instant autocomplete suggestions from live catalog apps, categories, and typo fixes.
 */
export function getSearchSuggestions(
  apps: readonly AppListing[],
  rawDraft: string,
  partialConfig?: Partial<SearchConfig>,
  maxItems = 7,
): SearchSuggestionItem[] {
  const norm = normalizeSearchText(rawDraft);
  if (!norm) return [];

  const config = mergeSearchConfig(partialConfig);
  const searchRes = searchAppsIntelligent(apps, rawDraft, { config });
  const out: SearchSuggestionItem[] = [];
  const seen = new Set<string>();

  const push = (item: SearchSuggestionItem) => {
    const key = `${item.type}:${normalizeSearchText(item.text)}`;
    if (seen.has(key) || out.length >= maxItems) return;
    seen.add(key);
    out.push(item);
  };

  if (searchRes.didYouMean) {
    push({ text: searchRes.didYouMean, type: 'correction' });
  }

  for (const r of searchRes.exactOrRelevant.slice(0, 4)) {
    push({ text: r.app.name, type: 'app', slug: r.app.slug });
  }

  const transNorm = transliterateQuery(norm);
  for (const cat of CATEGORIES) {
    const catNorm = normalizeSearchText(cat.name);
    const catKws = config.categoryKeywords[cat.slug] || [];
    if (
      catNorm.includes(norm) ||
      catNorm.includes(transNorm) ||
      catKws.some((k) => normalizeSearchText(k).includes(norm))
    ) {
      push({ text: cat.name, type: 'category', slug: cat.slug });
    }
  }

  for (const r of searchRes.similarApps.slice(0, 2)) {
    push({ text: r.app.name, type: 'app', slug: r.app.slug });
  }

  return out;
}

/**
 * 10-Stage Intelligent Search Engine:
 * 1. Exact Name  2. Prefix Name  3. Partial Substring  4. Token Match
 * 5. Typo/Fuzzy  6. Synonyms     7. Bangla–English Transliteration
 * 8. Category & Admin Keywords   9. Clearly Labeled Similar Apps
 * 10. Configurable Relevance Ranking
 *
 * Strictly filters to published, visible, non-archived apps unless includeAllStatuses is true.
 */
export function searchAppsIntelligent(
  apps: readonly AppListing[],
  rawQuery: string,
  options: SearchOptions = {},
): IntelligentSearchResponse {
  const config = mergeSearchConfig(options.config);
  const w = config.rankingWeights;
  const queryNorm = normalizeSearchText(rawQuery);
  const categoryFilter = options.categorySlug && options.categorySlug !== 'all' ? options.categorySlug : null;
  const typeFilter = options.appType && options.appType !== 'all' ? options.appType : null;

  // Strictly exclude unpublished, hidden, rejected, suspended, or archived apps for public search
  const eligible = apps.filter((app) => {
    if (!options.includeAllStatuses) {
      if (app.status !== 'published') return false;
      if (app.visible === false || app.softDeleted) return false;
      if (options.isLiveCheck && !options.isLiveCheck(app)) return false;
    }
    if (categoryFilter && app.categorySlug !== categoryFilter) return false;
    if (typeFilter && app.appType !== typeFilter) return false;
    return true;
  });

  if (!queryNorm) {
    const browse = eligible
      .slice()
      .sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0) || (b.avgRating || 0) - (a.avgRating || 0))
      .map<SearchResultItem>((app) => ({
        app,
        score: (app.clickCount || 0) * 0.5 + (app.avgRating || 0) * 10,
        matchReason: 'category',
      }));
    return {
      query: rawQuery,
      normalizedQuery: '',
      exactOrRelevant: browse,
      bestMatch: null,
      similarApps: [],
      didYouMean: null,
      totalDirectMatches: browse.length,
    };
  }

  const synonymMap = buildSynonymLookup(config);
  const rawTokens = tokenizeText(queryNorm);
  const meaningfulTokens = rawTokens.filter((t) => !STOP_WORDS.has(t));
  const activeTokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;
  const transQuery = normalizeSearchText(transliterateQuery(rawQuery));
  const transTokens = tokenizeText(transQuery);
  const { expanded: expandedTokens, translitHits, synonymHits } = expandTokens(
    Array.from(new Set([...activeTokens, ...transTokens])),
    synonymMap,
  );

  // Extract query intent tokens for detecting "Similar Apps" without falsely claiming identity
  const intentVideo = expandedTokens.has('video') || expandedTokens.has('tube') || expandedTokens.has('streaming') || queryNorm.includes('youtube');
  const intentSocial = expandedTokens.has('social') || expandedTokens.has('chat') || expandedTokens.has('messenger') || expandedTokens.has('facebook') || expandedTokens.has('instagram') || expandedTokens.has('whatsapp');
  const intentPhoto = expandedTokens.has('photo') || expandedTokens.has('camera') || expandedTokens.has('editor');
  const intentGame = expandedTokens.has('game') || expandedTokens.has('gaming') || expandedTokens.has('esports') || expandedTokens.has('tournament') || expandedTokens.has('competition') || expandedTokens.has('battle');

  const directResults: SearchResultItem[] = [];
  const similarResults: SearchResultItem[] = [];

  for (const app of eligible) {
    const nameNorm = normalizeSearchText(app.name);
    const nameTokens = tokenizeText(nameNorm);
    const altNames = (app.alternativeNames || []).map(normalizeSearchText).filter(Boolean);
    const altTokens = altNames.flatMap(tokenizeText);
    const kwList = [...(app.searchKeywords || []), ...(app.tags || [])].map(normalizeSearchText).filter(Boolean);
    const kwTokens = kwList.flatMap(tokenizeText);
    const catMeta = getCategoryMeta(app.categorySlug);
    const catNameNorm = normalizeSearchText(catMeta.name);
    const catKws = (config.categoryKeywords[app.categorySlug] || []).map(normalizeSearchText);
    const devNorm = normalizeSearchText(app.developerName);
    const shortNorm = normalizeSearchText(app.shortDescription);
    const pkgNorm = normalizeSearchText(app.packageName);
    const allSearchTokens = Array.from(
      new Set([
        ...nameTokens,
        ...altTokens,
        ...kwTokens,
        ...tokenizeText(catNameNorm),
        ...catKws.flatMap(tokenizeText),
        ...tokenizeText(devNorm),
        ...tokenizeText(shortNorm),
      ]),
    );

    let score = 0;
    let bestReason: MatchReason | null = null;
    let matchedTerm: string | undefined;

    const bumpReason = (reason: MatchReason, weight: number, term?: string) => {
      score += weight;
      if (!bestReason) {
        bestReason = reason;
        matchedTerm = term;
      }
    };

    // Stage 1: Exact Name Match
    if (nameNorm === queryNorm || (transQuery && nameNorm === transQuery)) {
      bumpReason('exact_name', w.exactName, app.name);
    }
    // Stage 2: Strong Name Prefix Match
    else if (nameNorm.startsWith(queryNorm) || (transQuery && nameNorm.startsWith(transQuery))) {
      bumpReason('prefix_name', w.prefixName, app.name);
    }
    // Stage 3: Partial Name Substring Match
    else if (nameNorm.includes(queryNorm) || (transQuery && nameNorm.includes(transQuery))) {
      bumpReason('partial_name', w.partialName, app.name);
    }

    // Stage 4: Alternative Names (Admin-configured aliases)
    for (const alt of altNames) {
      if (alt === queryNorm) {
        bumpReason('alternative_name', w.alternativeName + 180, alt);
      } else if (alt.startsWith(queryNorm) || alt.includes(queryNorm)) {
        bumpReason('alternative_name', w.alternativeName, alt);
      }
    }

    // Stage 5: Token-based Matching on App Name (e.g., "BS Tournament" -> "BS KHELO BANGLADESH", "KHELO BANGLADESH" -> "BS KHELO BANGLADESH")
    let nameTokenHits = 0;
    let nameFuzzyHits = 0;
    let altOrKwHits = 0;
    let catHits = 0;
    let descHits = 0;
    let synonymMatchCount = 0;
    let translitMatchCount = 0;

    for (const qTok of activeTokens) {
      if (nameTokens.some((nt) => nt === qTok)) {
        nameTokenHits += 1;
        continue;
      }
      if (nameTokens.some((nt) => nt.startsWith(qTok) && qTok.length >= 2)) {
        nameTokenHits += 0.75;
        continue;
      }
      if (altTokens.includes(qTok) || kwTokens.includes(qTok)) {
        altOrKwHits += 1;
        continue;
      }
      if (catNameNorm.includes(qTok) || catKws.some((ck) => ck === qTok || ck.includes(qTok))) {
        catHits += 1;
        continue;
      }
      if (devNorm.includes(qTok) || pkgNorm.includes(qTok)) {
        altOrKwHits += 0.7;
        continue;
      }
      if (shortNorm.includes(qTok)) {
        descHits += 1;
        continue;
      }
      // Stage 5b: Typo / Fuzzy tolerance (e.g., "BS KHELA", "Facebok", "Instgram", "Whatsap", "Phot editor", "Gamming")
      const fuzzyName = fuzzyMatchToken(qTok, nameTokens);
      if (fuzzyName.matched) {
        nameFuzzyHits += fuzzyName.dist === 1 ? 1 : 0.75;
        if (!bestReason) {
          bestReason = 'fuzzy_typo';
          matchedTerm = fuzzyName.target;
        }
        continue;
      }
      const fuzzyAltKw = fuzzyMatchToken(qTok, [...altTokens, ...kwTokens]);
      if (fuzzyAltKw.matched) {
        altOrKwHits += 0.65;
        if (!bestReason) {
          bestReason = 'fuzzy_typo';
          matchedTerm = fuzzyAltKw.target;
        }
        continue;
      }
      const fuzzyCat = fuzzyMatchToken(qTok, [...catKws, ...tokenizeText(catNameNorm)]);
      if (fuzzyCat.matched) {
        catHits += 0.85;
        if (!bestReason) {
          bestReason = 'fuzzy_typo';
          matchedTerm = fuzzyCat.target;
        }
      }
    }

    if (nameTokenHits > 0) {
      const coverage = nameTokenHits / activeTokens.length;
      const tokenScore = Math.round((w.partialName * 0.72) * coverage + nameTokenHits * 65);
      bumpReason('partial_name', tokenScore, app.name);
    }

    if (nameFuzzyHits > 0) {
      score += Math.round(w.typoFuzzy * nameFuzzyHits);
      if (!bestReason) bestReason = 'fuzzy_typo';
    }

    if (altOrKwHits > 0) {
      bumpReason('keyword', Math.round(w.keyword * Math.min(2.2, altOrKwHits)), app.name);
    }

    if (catHits > 0) {
      bumpReason('category', Math.round(w.category * Math.min(2, catHits)), catMeta.name);
    }

    if (descHits > 0) {
      score += Math.round(w.keyword * 0.45 * descHits);
      if (!bestReason) bestReason = 'keyword';
    }

    // Stage 6 & 7: Transliteration & Synonym Expansion (Bangla ↔ English, Esports ↔ Tournament ↔ Competition)
    for (const tHit of translitHits) {
      if (activeTokens.includes(tHit)) continue;
      if (nameTokens.includes(tHit) || altTokens.includes(tHit) || kwTokens.includes(tHit) || catKws.includes(tHit)) {
        translitMatchCount += 1;
      } else if (fuzzyMatchToken(tHit, nameTokens).matched) {
        translitMatchCount += 0.75;
      }
    }
    if (translitMatchCount > 0) {
      score += Math.round(w.keyword * 0.9 * Math.min(2, translitMatchCount));
      if (!bestReason) bestReason = 'transliteration';
    }

    for (const sHit of synonymHits) {
      if (activeTokens.includes(sHit) || translitHits.has(sHit)) continue;
      if (nameTokens.includes(sHit) || altTokens.includes(sHit) || kwTokens.includes(sHit)) {
        synonymMatchCount += 1;
      } else if (catKws.includes(sHit) || catNameNorm.includes(sHit)) {
        synonymMatchCount += 0.6;
      }
    }
    if (synonymMatchCount > 0) {
      score += Math.round(w.category * 0.75 * Math.min(2, synonymMatchCount));
      if (!bestReason) bestReason = 'synonym';
    }

    // Check if the query itself is a brand/category alias that matches a related app (ONLY under Similar Apps!)
    const resolvedReason = bestReason as MatchReason | null;
    const isDirectHit =
      resolvedReason === 'exact_name' ||
      resolvedReason === 'prefix_name' ||
      resolvedReason === 'partial_name' ||
      resolvedReason === 'alternative_name' ||
      (score >= w.keyword * 0.85 && nameTokenHits + altOrKwHits + nameFuzzyHits > 0) ||
      (resolvedReason === 'transliteration' && nameTokenHits + translitMatchCount >= 1) ||
      (resolvedReason === 'fuzzy_typo' && (nameFuzzyHits >= 0.75 || catHits >= 0.8));

    // Stage 9: Similar Apps detection (never claims an app IS another brand)
    if (!isDirectHit) {
      let simScore = score;
      const appIsVideo = app.categorySlug === 'media' || allSearchTokens.some((t) => ['video', 'tube', 'stream', 'streaming', 'player', 'movie'].includes(t));
      const appIsSocial = app.categorySlug === 'social' || allSearchTokens.some((t) => ['social', 'chat', 'messenger', 'message'].includes(t));
      const appIsPhoto = app.categorySlug === 'photography' || allSearchTokens.some((t) => ['photo', 'camera', 'editor', 'image'].includes(t));
      const appIsGame = app.appType === 'game' || ['action', 'arcade', 'racing', 'puzzle', 'sports', 'strategy'].includes(app.categorySlug);

      if (intentVideo && appIsVideo) simScore += 140;
      if (intentSocial && appIsSocial) simScore += 140;
      if (intentPhoto && appIsPhoto) simScore += 140;
      if (intentGame && appIsGame) simScore += 110;

      // Also catch substring similarity on name stem (e.g., "YouTube" -> "DekhoTube" via shared "tube")
      if (queryNorm.length >= 4 && nameNorm.length >= 4) {
        const suffix4 = queryNorm.slice(-4);
        if (suffix4.length === 4 && !STOP_WORDS.has(suffix4) && nameNorm.includes(suffix4)) {
          simScore += 130;
        }
      }

      if (simScore >= 100) {
        const qualityBoost =
          (app.avgRating || 0) * (w.ratingBoost * 0.5) +
          Math.log10((app.clickCount || 0) + 1) * (w.popularityBoost * 0.5);
        similarResults.push({
          app,
          score: Math.round(simScore + qualityBoost),
          matchReason: 'similar_app',
          matchedTerm: catMeta.name,
        });
      }
      continue;
    }

    // Stage 10: Configurable Quality & Popularity Ranking Boost
    const ratingBoost = (app.avgRating || 0) * w.ratingBoost;
    const popBoost = Math.log10((app.clickCount || 0) + 1) * w.popularityBoost;
    const featuredBoost = app.featured ? 22 : 0;

    directResults.push({
      app,
      score: Math.round(score + ratingBoost + popBoost + featuredBoost),
      matchReason: bestReason || 'keyword',
      matchedTerm,
    });
  }

  directResults.sort((a, b) => b.score - a.score || (b.app.clickCount || 0) - (a.app.clickCount || 0));
  similarResults.sort((a, b) => b.score - a.score || (b.app.avgRating || 0) - (a.app.avgRating || 0));

  const bestMatch =
    directResults.length > 0 &&
    directResults[0].score >= w.prefixName * 0.8 &&
    ['exact_name', 'prefix_name', 'alternative_name'].includes(directResults[0].matchReason)
      ? directResults[0]
      : null;

  const didYouMean =
    directResults.length === 0 || (directResults[0].matchReason === 'fuzzy_typo' && !bestMatch)
      ? findDidYouMeanSuggestion(eligible, rawQuery, config)
      : null;

  return {
    query: rawQuery,
    normalizedQuery: queryNorm,
    exactOrRelevant: directResults,
    bestMatch,
    similarApps: similarResults.slice(0, 8),
    didYouMean,
    totalDirectMatches: directResults.length,
  };
}
