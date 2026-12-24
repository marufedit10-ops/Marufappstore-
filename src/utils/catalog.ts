import { isGameCategory, normalizeCategorySlug } from '../config/brand';

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function formatCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return count.toLocaleString('en-US');
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffDays = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatDate(iso);
}

export function computeAverageRating(ratings: number[]): number {
  if (ratings.length === 0) return 0;
  const sum = ratings.reduce((acc, r) => acc + r, 0);
  return Math.round((sum / ratings.length) * 10) / 10;
}

export function isAppVisible(app: { status: string; visible?: boolean }): boolean {
  return app.status === 'published' && app.visible !== false;
}

export function inferAppType(app: { appType?: 'app' | 'game'; categorySlug: string }): 'app' | 'game' {
  if (app.appType === 'game' || app.appType === 'app') return app.appType;
  return isGameCategory(app.categorySlug) ? 'game' : 'app';
}

export function filterAndSortApps<
  T extends {
    name: string;
    shortDescription: string;
    developerName: string;
    categorySlug: string;
    appType?: 'app' | 'game';
    tags: string[];
    packageName: string;
    clickCount: number;
    avgRating: number;
    updatedAt: string;
    status: string;
    visible?: boolean;
    developerVerified: boolean;
  },
>(
  apps: T[],
  options: {
    query?: string;
    category?: string;
    appType?: 'all' | 'app' | 'game';
    sortBy?: 'popular' | 'rating' | 'recent';
    verifiedOnly?: boolean;
    publishedOnly?: boolean;
  },
): T[] {
  const {
    query = '',
    category = 'all',
    appType = 'all',
    sortBy = 'popular',
    verifiedOnly = false,
    publishedOnly = true,
  } = options;
  const q = query.trim().toLowerCase();
  const normalizedTargetCategory = category === 'all' ? 'all' : normalizeCategorySlug(category);

  const filtered = apps.filter((app) => {
    if (publishedOnly && !isAppVisible(app)) return false;
    if (appType !== 'all' && inferAppType(app) !== appType) return false;
    if (
      normalizedTargetCategory !== 'all' &&
      normalizeCategorySlug(app.categorySlug) !== normalizedTargetCategory
    ) {
      return false;
    }
    if (verifiedOnly && !app.developerVerified) return false;
    if (!q) return true;
    const catSlug = normalizeCategorySlug(app.categorySlug);
    return (
      app.name.toLowerCase().includes(q) ||
      app.shortDescription.toLowerCase().includes(q) ||
      app.developerName.toLowerCase().includes(q) ||
      app.packageName.toLowerCase().includes(q) ||
      catSlug.includes(q) ||
      app.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === 'rating') return b.avgRating - a.avgRating || b.clickCount - a.clickCount;
    if (sortBy === 'recent') return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    return b.clickCount - a.clickCount;
  });
}
