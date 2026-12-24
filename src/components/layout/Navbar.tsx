import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bell,
  Home,
  LayoutGrid,
  Search,
  User,
  Sun,
  Moon,
} from 'lucide-react';
import { MarufLogoMark } from '../brand/MarufLogoMark';
import { useAuth } from '../../contexts/AuthContext';
import { useStore } from '../../contexts/StoreContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  filterVisibleNotifications,
  loadUserPreferences,
  PREFS_UPDATED_EVENT,
} from '../../utils/userPreferences';
import { NotificationSheet } from '../common/NotificationSheet';

const DESKTOP_LINKS = [
  { to: '/', label: 'Home', match: (p: string) => p === '/' },
  { to: '/explore', label: 'Explore', match: (p: string) => p.startsWith('/explore') || p.startsWith('/apps') && p.split('/').length <= 2 || p.startsWith('/games') },
  { to: '/search', label: 'Search', match: (p: string) => p.startsWith('/search') },
  { to: '/profile', label: 'Profile', match: (p: string) => p.startsWith('/profile') || p.startsWith('/you') || p.startsWith('/account') },
  { to: '/developer', label: 'Developers', match: (p: string) => p.startsWith('/developer') },
  { to: '/admin', label: 'Admin', match: (p: string) => p.startsWith('/admin'), adminOnly: true },
] as const;

export function Navbar() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { notifications, settings } = useStore();
  const { theme, toggleTheme } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);
  const [prefsTick, setPrefsTick] = useState(0);

  useEffect(() => {
    const sync = () => setPrefsTick((t) => t + 1);
    window.addEventListener(PREFS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PREFS_UPDATED_EVENT, sync);
  }, []);

  const visibleNotifications = useMemo(() => {
    const prefs = loadUserPreferences({
      appUpdateNotifications: settings.defaultReleaseNotifications !== false,
    });
    return filterVisibleNotifications(notifications, prefs);
  }, [notifications, settings.defaultReleaseNotifications, prefsTick]);

  const initials = user?.displayName
    ? user.displayName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : null;

  const isHomeActive = pathname === '/';
  const isExploreActive =
    pathname.startsWith('/explore') ||
    pathname === '/apps' ||
    pathname.startsWith('/games');
  const isSearchActive = pathname.startsWith('/search');
  const isProfileActive =
    pathname.startsWith('/profile') ||
    pathname.startsWith('/you') ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/auth') ||
    pathname.startsWith('/developer') ||
    pathname.startsWith('/admin');

  return (
    <>
      <header className="sticky top-0 z-40 h-[52px] sm:h-16 border-b maruf-nav-bar">
        <div className="max-w-[1280px] mx-auto h-full px-3.5 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
          {/* Signature circular gold M emblem + stacked MARUF / APP STORE wordmark */}
          <Link
            to="/"
            className="flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 group focus-visible:rounded-xl"
          >
            <span className="scale-[0.82] sm:scale-100 origin-left -mr-1.5 sm:mr-0 inline-flex">
              <MarufLogoMark size={38} className="shrink-0 drop-shadow-[0_0_12px_rgba(244,207,106,0.35)]" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-[15px] sm:text-[17px] font-bold tracking-[0.06em] text-[#F7F7FA] group-hover:text-[#F4CF6A] transition-colors">
                MARUF
              </span>
              <span className="font-display text-[8.5px] sm:text-[9.5px] font-semibold tracking-[0.16em] text-[#F4CF6A] mt-0.5">
                APP STORE
              </span>
            </span>
          </Link>

          {/* Desktop 3-zone center navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {DESKTOP_LINKS.filter(
              (link) => !('adminOnly' in link && link.adminOnly) || user?.role === 'admin',
            ).map((link) => {
              const active = link.match(pathname);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-[#F4CF6A]' : 'text-[#A8A8B3] hover:text-[#F7F7FA]'
                  }`}
                >
                  {link.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-[21px] h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#F4CF6A] to-transparent shadow-[0_0_10px_rgba(244,207,106,0.85)]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Theme Toggle, Notification Bell, Glowing Gold-Ring Avatar / Sign In */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full glass-subtle flex items-center justify-center text-[#A8A8B3] hover:text-[#F4CF6A] hover:border-[#F4CF6A]/45 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Open notifications"
              className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full glass-subtle flex items-center justify-center text-[#F7F7FA] hover:text-[#F4CF6A] hover:border-[#F4CF6A]/45 transition-colors"
            >
              <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {visibleNotifications.length > 0 && (
                <span
                  className="absolute top-1.5 right-1.5 w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#F4CF6A] shadow-[0_0_8px_rgba(244,207,106,0.9)]"
                  aria-hidden="true"
                />
              )}
            </button>

            {user ? (
              <Link
                to="/profile"
                aria-label="Open your profile"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full p-[2px] bg-gradient-to-br from-[#FFF0B8] via-[#E0AD3E] to-[#8F6510] shadow-[0_0_16px_-2px_rgba(244,207,106,0.55)] shrink-0"
              >
                <span className="w-full h-full rounded-full bg-[#101014] flex items-center justify-center text-[10px] sm:text-[11px] font-bold text-[#F4CF6A]">
                  {initials}
                </span>
              </Link>
            ) : (
              <Link
                to="/auth"
                className="px-3 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-semibold rounded-full gold-button whitespace-nowrap shrink-0"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Signature 4-Tab Mobile Bottom Bar with glowing gold active glass tab */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 rounded-t-[18px] maruf-bottom-bar pb-safe"
      >
        <div className="grid grid-cols-4 h-[54px] px-1.5 items-center gap-1">
          {[
            { to: '/', label: 'Home', icon: Home, active: isHomeActive },
            { to: '/explore', label: 'Explore', icon: LayoutGrid, active: isExploreActive },
            { to: '/search', label: 'Search', icon: Search, active: isSearchActive },
            { to: user ? '/profile' : '/auth', label: 'Profile', icon: User, active: isProfileActive },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                to={item.to}
                className={`relative flex flex-col items-center justify-center gap-0.5 h-[44px] rounded-xl transition-all duration-200 select-none ${
                  item.active ? 'maruf-active-tab' : 'text-[#A8A8B3]'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] transition-colors ${
                    item.active ? 'text-[#F4CF6A]' : 'text-[#A8A8B3]'
                  }`}
                  strokeWidth={item.active ? 2.3 : 1.8}
                />
                <span
                  className={`text-[9.5px] font-semibold tracking-wide leading-none mt-0.5 ${
                    item.active ? 'text-[#F4CF6A]' : 'text-[#A8A8B3]'
                  }`}
                >
                  {item.label}
                </span>
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="w-5 h-[2px] rounded-full bg-[#F4CF6A] shadow-[0_0_8px_rgba(244,207,106,0.95)] mt-0.5"
                  />
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      <NotificationSheet
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={visibleNotifications}
      />
    </>
  );
}
