export const BRAND = {
  name: 'MARUF APP STORE',
  shortName: 'MARUF',
  tagline: 'Curated Android App & Game Discovery',
  appDescription:
    'A platform for discovering applications and accessing their authorized external download links.',
  developerName: 'MARUF TECHNOLOGY',
  developerLogoUrl:
    'https://user57080.na.imgto.link/public/20261224/a8d7df24a7c21b0f1f8ccede-file-00000000045c821193268064ab9cb54f.avif',
  logoReferenceUrl:
    'https://user57080.na.imgto.link/public/20261224/6688d4321e5f90db719c12f7-file-00000000b7149211a9deccb03850d443.avif',
  logoAssetUrl: '/maruf-logo.png',
  heroImage: '/src/assets/images/hero_liquid_glass_1798063239855.jpg',
  contactEmail: '',
  disclosure:
    'MARUF APP STORE is an independent app discovery and authorized external download link directory. We do not host APK files on our servers and never bypass external site CAPTCHAs, advertisements, or security protections.',
} as const;

export interface CategoryDefinition {
  slug: string;
  name: string;
  group: 'game' | 'app';
  icon: string;
  accent: string;
  description: string;
}

export const GAME_CATEGORIES: CategoryDefinition[] = [
  { slug: 'action', name: 'Action', group: 'game', icon: 'flame', accent: '#EF4444', description: 'Fast-paced combat and reflex titles' },
  { slug: 'simulation', name: 'Simulation', group: 'game', icon: 'building', accent: '#10B981', description: 'Worlds, builders, and life sims' },
  { slug: 'puzzle', name: 'Puzzle', group: 'game', icon: 'puzzle', accent: '#3B82F6', description: 'Logic, brain teasers, and match games' },
  { slug: 'adventure', name: 'Adventure', group: 'game', icon: 'compass', accent: '#DFC27D', description: 'Story quests and exploration' },
  { slug: 'racing', name: 'Racing', group: 'game', icon: 'flag', accent: '#A855F7', description: 'Speed, drift, and track competition' },
  { slug: 'role-playing', name: 'Role Playing', group: 'game', icon: 'swords', accent: '#38BDF8', description: 'RPG progression and quests' },
  { slug: 'strategy', name: 'Strategy', group: 'game', icon: 'chess', accent: '#14B8A6', description: 'Tactics, defense, and grand plans' },
  { slug: 'sports', name: 'Sports', group: 'game', icon: 'trophy', accent: '#EC4899', description: 'Football, cricket, and athletics' },
  { slug: 'card', name: 'Card', group: 'game', icon: 'spade', accent: '#F472B6', description: 'Deck builders and classic card play' },
  { slug: 'board', name: 'Board', group: 'game', icon: 'dice', accent: '#22C55E', description: 'Chess, tabletop, and turn-based play' },
];

export const APP_CATEGORIES: CategoryDefinition[] = [
  { slug: 'social', name: 'Social', group: 'app', icon: 'users', accent: '#3B82F6', description: 'Communities, feeds, and creators' },
  { slug: 'communication', name: 'Communication', group: 'app', icon: 'message', accent: '#06B6D4', description: 'Messaging, mail, and voice calls' },
  { slug: 'education', name: 'Education', group: 'app', icon: 'book', accent: '#10B981', description: 'Reading, research, and study aids' },
  { slug: 'productivity', name: 'Productivity', group: 'app', icon: 'check-square', accent: '#DFC27D', description: 'Notes, planning, and workflow tools' },
  { slug: 'entertainment', name: 'Entertainment', group: 'app', icon: 'clapperboard', accent: '#F43F5E', description: 'Video, streaming, and leisure' },
  { slug: 'music-audio', name: 'Music & Audio', group: 'app', icon: 'music', accent: '#22C55E', description: 'Players, podcasts, and sound tools' },
  { slug: 'photography', name: 'Photography', group: 'app', icon: 'camera', accent: '#F59E0B', description: 'Cameras, RAW editors, and optics' },
  { slug: 'tools', name: 'Tools', group: 'app', icon: 'wrench', accent: '#94A3B8', description: 'Utilities, vaults, and diagnostics' },
  { slug: 'business', name: 'Business', group: 'app', icon: 'briefcase', accent: '#6366F1', description: 'Invoices, teams, and operations' },
  { slug: 'lifestyle', name: 'Lifestyle', group: 'app', icon: 'sparkles', accent: '#EC4899', description: 'Habits, wellness, and daily life' },
  { slug: 'finance', name: 'Finance', group: 'app', icon: 'wallet', accent: '#14B8A6', description: 'Budgets, ledgers, and calculators' },
  { slug: 'other', name: 'Other', group: 'app', icon: 'grid', accent: '#A1A1AA', description: 'Specialized and emerging Android apps' },
];

export const CATEGORIES: CategoryDefinition[] = [...GAME_CATEGORIES, ...APP_CATEGORIES];

export type CategorySlug = string;

const LEGACY_CATEGORY_MAP: Record<string, string> = {
  audio: 'music-audio',
  security: 'tools',
  utilities: 'tools',
  games: 'strategy',
};

export function normalizeCategorySlug(slug: string): string {
  return LEGACY_CATEGORY_MAP[slug] || slug;
}

export function getCategoryMeta(slug: string): CategoryDefinition {
  const normalized = normalizeCategorySlug(slug);
  return (
    CATEGORIES.find((c) => c.slug === normalized) || {
      slug,
      name: slug.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
      group: 'app',
      icon: 'grid',
      accent: '#A1A1AA',
      description: '',
    }
  );
}

export function isGameCategory(slug: string): boolean {
  const normalized = normalizeCategorySlug(slug);
  return GAME_CATEGORIES.some((c) => c.slug === normalized);
}
