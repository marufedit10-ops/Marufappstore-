import { Link } from 'react-router-dom';
import {
  Home,
  Users,
  Code2,
  LayoutGrid,
  FolderKanban,
  Star,
  Flame,
  MessageSquareText,
  ShieldAlert,
  Bell,
  SlidersHorizontal,
  Wrench,
  ChevronLeft,
  ChevronRight,
  Crown,
  ArrowUpRight,
  X,
  Megaphone,
  CreditCard,
  Activity,
  ShieldCheck,
  Sparkles,
  Search,
} from 'lucide-react';
import { MarufLogoMark } from '../brand/MarufLogoMark';

export type AdminSectionId =
  | 'dashboard'
  | 'users'
  | 'developers'
  | 'apps'
  | 'promotions'
  | 'payment-methods'
  | 'categories'
  | 'featured'
  | 'trending'
  | 'reviews'
  | 'reports'
  | 'notifications'
  | 'security-monitor'
  | 'firebase-monitor'
  | 'premium-controls'
  | 'search-management'
  | 'settings'
  | 'maintenance';

interface AdminSidebarProps {
  activeSection: AdminSectionId;
  onSelectSection: (section: AdminSectionId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  badges: {
    pendingApps: number;
    pendingDevs: number;
    openReports: number;
    pendingPromotions?: number;
    paymentMethodsCount?: number;
    pendingDataRequests?: number;
    maintenanceOn: boolean;
  };
}

interface NavItem {
  id: AdminSectionId;
  label: string;
  icon: typeof Home;
  badge?: number;
  statusTag?: string;
}

export function AdminSidebar({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  badges,
}: AdminSidebarProps) {
  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'users', label: 'Manage Users', icon: Users },
    { id: 'developers', label: 'Manage Developers', icon: Code2, badge: badges.pendingDevs },
    { id: 'apps', label: 'Manage Apps', icon: LayoutGrid, badge: badges.pendingApps },
    { id: 'promotions', label: 'Promotion Management', icon: Megaphone, badge: badges.pendingPromotions },
    { id: 'payment-methods', label: 'Payment Methods', icon: CreditCard, badge: badges.paymentMethodsCount },
    { id: 'categories', label: 'Manage Categories', icon: FolderKanban },
    { id: 'featured', label: 'Featured Apps', icon: Star },
    { id: 'trending', label: 'Trending Apps', icon: Flame },
    { id: 'reviews', label: 'Reviews', icon: MessageSquareText },
    { id: 'reports', label: 'Reports', icon: ShieldAlert, badge: badges.openReports },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security-monitor', label: 'Security Monitoring', icon: ShieldCheck },
    { id: 'firebase-monitor', label: 'Firebase Monitoring', icon: Activity, badge: badges.pendingDataRequests },
    { id: 'premium-controls', label: 'Premium Controls', icon: Sparkles },
    { id: 'search-management', label: 'Search Management', icon: Search },
    { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
    {
      id: 'maintenance',
      label: 'Maintenance Mode',
      icon: Wrench,
      statusTag: badges.maintenanceOn ? 'ON' : undefined,
    },
  ];

  const renderSidebarInner = (isMobileDrawer: boolean) => {
    const showText = isMobileDrawer || !collapsed;

    return (
      <div className="flex flex-col h-full">
        {/* Brand Header */}
        <div
          className={`flex items-center ${
            showText ? 'justify-between px-4' : 'justify-center px-2'
          } pt-5 pb-4 border-b border-white/[0.08]`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <MarufLogoMark size={showText ? 40 : 34} />
            </div>
            {showText && (
              <div className="min-w-0">
                <p className="font-display font-bold text-sm tracking-[0.14em] text-[#F7F7FA] leading-tight truncate">
                  MARUF
                </p>
                <p className="text-[10px] tracking-[0.18em] text-[#A8A8B3] uppercase truncate">
                  APP STORE
                </p>
                <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#D9A438]/15 border border-[#F4CF6A]/45 text-[#F4CF6A]">
                  Admin Panel
                </span>
              </div>
            )}
          </div>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close admin navigation drawer"
              className="w-8 h-8 rounded-lg border border-white/15 flex items-center justify-center text-[#A8A8B3] hover:text-[#F7F7FA] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex w-7 h-7 rounded-lg border border-white/12 bg-white/[0.03] items-center justify-center text-[#A8A8B3] hover:text-[#F4CF6A] hover:border-[#F4CF6A]/40 transition-colors shrink-0"
            >
              {collapsed ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Admin dashboard sections"
          className="flex-1 overflow-y-auto no-scrollbar px-3 py-3 space-y-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  if (isMobileDrawer) onCloseMobile();
                }}
                aria-current={active ? 'page' : undefined}
                title={!showText ? item.label : undefined}
                className={`w-full flex items-center ${
                  showText ? 'justify-between px-3.5' : 'justify-center px-2'
                } py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                  active
                    ? 'maruf-active-tab text-[#F4CF6A]'
                    : 'text-[#A8A8B3] hover:text-[#F7F7FA] hover:bg-white/[0.045] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[#F4CF6A]' : 'text-[#A8A8B3]'
                    }`}
                  />
                  {showText && <span className="truncate">{item.label}</span>}
                </span>

                {showText && typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="ml-2 px-1.5 py-0.5 min-w-[20px] text-center rounded-md text-[10px] font-semibold tabular-nums bg-[#D9A438]/20 border border-[#F4CF6A]/40 text-[#F4CF6A]">
                    {item.badge}
                  </span>
                )}

                {showText && item.statusTag && (
                  <span className="ml-2 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/20 border border-amber-400/40 text-amber-300">
                    {item.statusTag}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Control Panel Card + Storefront Link */}
        <div className="p-3 border-t border-white/[0.08] space-y-2.5">
          {showText ? (
            <div className="gold-rimmed-panel rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl maruf-icon-well-gold flex items-center justify-center shrink-0">
                  <Crown className="w-4 h-4 text-[#F4CF6A]" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F7F7FA] truncate">
                    MARUF APP STORE
                  </p>
                  <p className="text-[11px] text-[#F4CF6A]">Control Panel</p>
                </div>
              </div>
              <p className="text-[10px] tracking-[0.12em] uppercase text-[#A8A8B3]">
                Manage · Monitor · Grow
              </p>
              <Link
                to="/"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/12 text-[11px] font-medium text-[#F7F7FA] hover:border-[#F4CF6A]/45 hover:text-[#F4CF6A] transition-colors"
              >
                <span>Open Storefront</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <Link
              to="/"
              title="Open Storefront"
              aria-label="Open Storefront"
              className="w-full h-10 rounded-xl gold-rimmed-panel flex items-center justify-center text-[#F4CF6A] hover:brightness-110 transition-all"
            >
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Collapsible Sidebar */}
      <aside
        aria-label="Admin sidebar navigation"
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen admin-sidebar-surface border-r border-white/[0.08] transition-[width] duration-200 ease-out z-30 ${
          collapsed ? 'w-[78px]' : 'w-[260px]'
        }`}
      >
        {renderSidebarInner(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Dismiss navigation drawer"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />
          <aside
            aria-label="Mobile admin navigation drawer"
            className="relative w-[276px] max-w-[85vw] h-full admin-sidebar-surface border-r border-white/15 z-10 shadow-2xl"
          >
            {renderSidebarInner(true)}
          </aside>
        </div>
      )}
    </>
  );
}
