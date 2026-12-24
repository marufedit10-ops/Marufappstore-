import {
  Flame,
  Building2,
  Puzzle,
  Compass,
  Flag,
  Swords,
  Crown,
  Trophy,
  Spade,
  Dices,
  Users,
  MessageCircle,
  BookOpen,
  CheckSquare,
  Clapperboard,
  Music,
  Camera,
  Wrench,
  Briefcase,
  Sparkles,
  Wallet,
  LayoutGrid,
} from 'lucide-react';

const ICON_MAP = {
  flame: Flame,
  building: Building2,
  puzzle: Puzzle,
  compass: Compass,
  flag: Flag,
  swords: Swords,
  chess: Crown,
  trophy: Trophy,
  spade: Spade,
  dice: Dices,
  users: Users,
  message: MessageCircle,
  book: BookOpen,
  'check-square': CheckSquare,
  clapperboard: Clapperboard,
  music: Music,
  camera: Camera,
  wrench: Wrench,
  briefcase: Briefcase,
  sparkles: Sparkles,
  wallet: Wallet,
  grid: LayoutGrid,
} as const;

export function CategoryIcon({
  name,
  color,
  className = 'w-6 h-6',
}: {
  name: string;
  color: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name as keyof typeof ICON_MAP] || LayoutGrid;
  return <Icon className={className} style={{ color }} strokeWidth={1.9} aria-hidden="true" />;
}
