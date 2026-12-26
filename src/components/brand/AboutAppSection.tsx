import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Globe, Mail } from 'lucide-react';
import { BRAND } from '../../config/brand';
import { useStore } from '../../contexts/StoreContext';
import { getConfiguredSupportEmail, getInstalledAppVersion } from '../../utils/appVersion';
import { toSafeHref, toSafeMailto } from '../../utils/urlValidator';
import { MarufLogoMark } from './MarufLogoMark';

interface AboutAppSectionProps {
  variant: 'profile' | 'about';
  isAdmin?: boolean;
}

export function AboutAppSection({ variant, isAdmin = false }: AboutAppSectionProps) {
  const { settings } = useStore();
  const appVersion = useMemo(() => getInstalledAppVersion(), []);
  const supportEmail = useMemo(() => {
    const adminEmail = settings.supportEmail || '';
    const envEmail =
      typeof import.meta.env?.VITE_SUPPORT_EMAIL === 'string'
        ? import.meta.env.VITE_SUPPORT_EMAIL
        : '';
    return (
      getConfiguredSupportEmail(adminEmail) ||
      getConfiguredSupportEmail(envEmail) ||
      getConfiguredSupportEmail(BRAND.contactEmail)
    );
  }, [settings.supportEmail]);
  const officialWebsite = useMemo(
    () => toSafeHref(settings.officialWebsite),
    [settings.officialWebsite],
  );
  const aboutIntro = settings.aboutIntro?.trim() || '';
  const aboutMission = settings.aboutMission?.trim() || '';

  const currentYear = new Date().getFullYear();

  return (
    <section
      id={variant === 'about' ? 'about' : undefined}
      aria-label={variant === 'about' ? 'About MARUF APP STORE' : 'Basic information'}
      className="glass-panel rounded-[26px] p-5 sm:p-7 space-y-5 scroll-mt-24"
    >
      {/* Header: Official MARUF APP STORE identity (kept separate from developer branding) */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <MarufLogoMark size={40} className="shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold tracking-[0.04em] text-[#F7F7FA]">
              {BRAND.name}
            </h2>
            <p className="text-xs leading-relaxed text-[#A8A8B3]">
              {BRAND.appDescription}
            </p>
          </div>
        </div>

        <div className="shrink-0 self-start sm:text-right">
          <span className="block text-[10px] uppercase tracking-[0.12em] text-[#74747F] font-semibold">
            Version
          </span>
          <span
            data-testid="app-version"
            className="font-mono text-xs sm:text-sm font-semibold text-[#F4CF6A] tabular-nums"
          >
            v{appVersion}
          </span>
        </div>
      </div>

      {/* Dedicated Developer Information area with official MARUF TECHNOLOGY logo + subtle red glow */}
      <div className="rounded-2xl border border-red-500/20 bg-white/[0.025] p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="maruf-dev-logo-wrap w-16 h-16 sm:w-[72px] sm:h-[72px] p-1 shrink-0 flex items-center justify-center">
          <img
            src={BRAND.developerLogoUrl}
            alt={`${BRAND.developerName} official logo`}
            loading="eager"
            decoding="async"
            className="w-full h-full object-cover rounded-[12px]"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#A8A8B3]">
            Developed By
          </p>
          <p
            data-testid="developer-name"
            className="maruf-dev-name-glow font-display text-lg sm:text-xl font-bold tracking-[0.06em] break-words"
          >
            {BRAND.developerName}
          </p>
          <p className="text-xs text-[#A8A8B3] leading-relaxed">
            {aboutIntro || `Official creator and maintainer of ${BRAND.name}.`}
          </p>
        </div>
      </div>

      {aboutMission && (
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-1.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#F4CF6A]">
            Our Mission
          </p>
          <p className="text-xs sm:text-[13px] text-[#F7F7FA]/85 leading-relaxed whitespace-pre-line">
            {aboutMission}
          </p>
        </div>
      )}

      {(toSafeMailto(supportEmail) || toSafeHref(officialWebsite)) && (
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] divide-y divide-white/[0.06] text-xs">
          {toSafeMailto(supportEmail) && (
            <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#A8A8B3] font-medium">Official Contact</span>
              <a
                href={toSafeMailto(supportEmail)}
                className="inline-flex items-center gap-1.5 text-[#F4CF6A] hover:underline font-medium break-all"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{supportEmail}</span>
              </a>
            </div>
          )}
          {toSafeHref(officialWebsite) && (
            <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#A8A8B3] font-medium">Official Website</span>
              <a
                href={toSafeHref(officialWebsite)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#F4CF6A] hover:underline font-medium break-all"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{(officialWebsite || '').replace(/^https?:\/\//i, '')}</span>
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
              </a>
            </div>
          )}
        </div>
      )}

      {variant === 'profile' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 text-xs pt-1">
          <div className="space-y-2">
            <h3 className="font-sans font-semibold text-[#F7F7FA]">Directory</h3>
            <ul className="space-y-1.5 text-[#A8A8B3]">
              <li>
                <Link to="/" className="hover:text-[#F4CF6A] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/explore" className="hover:text-[#F4CF6A] transition-colors">
                  Explore Categories
                </Link>
              </li>
              <li>
                <Link to="/search?sort=rating" className="hover:text-[#F4CF6A] transition-colors">
                  Top Rated
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="font-sans font-semibold text-[#F7F7FA]">Platform</h3>
            <ul className="space-y-1.5 text-[#A8A8B3]">
              <li>
                <Link to="/developer" className="hover:text-[#F4CF6A] transition-colors">
                  Developer Console
                </Link>
              </li>
              {isAdmin && (
                <li>
                  <Link to="/admin" className="hover:text-[#F4CF6A] transition-colors">
                    Admin Console
                  </Link>
                </li>
              )}
              <li>
                <Link to="/policy#about" className="hover:text-[#F4CF6A] transition-colors">
                  About App
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2 col-span-2 sm:col-span-1">
            <h3 className="font-sans font-semibold text-[#F7F7FA]">Legal & Policies</h3>
            <ul className="space-y-1.5 text-[#A8A8B3]">
              <li>
                <Link to="/policy#privacy" className="hover:text-[#F4CF6A] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/policy#terms" className="hover:text-[#F4CF6A] transition-colors">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link to="/policy#dmca" className="hover:text-[#F4CF6A] transition-colors">
                  Copyright & Takedown
                </Link>
              </li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs pt-1">
          <Link to="/policy#privacy" className="text-[#F4CF6A] hover:underline font-medium">
            Privacy Policy
          </Link>
          <Link to="/policy#terms" className="text-[#F4CF6A] hover:underline font-medium">
            Terms & Conditions
          </Link>
          <Link to="/policy#external" className="text-[#A8A8B3] hover:text-[#F4CF6A] transition-colors">
            External Link Policy
          </Link>
          <Link to="/policy#dmca" className="text-[#A8A8B3] hover:text-[#F4CF6A] transition-colors">
            Copyright & Takedown
          </Link>
        </div>
      )}

      <div className="liquid-divider" />

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-[#74747F]">
        <p>© {currentYear} {BRAND.name}. All rights reserved.</p>
        <p>Independent Android discovery platform.</p>
      </div>
    </section>
  );
}
