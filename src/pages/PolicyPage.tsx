import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { BRAND } from '../config/brand';
import { useStore } from '../contexts/StoreContext';
import { AboutAppSection } from '../components/brand/AboutAppSection';
import { toSafeHref, toSafeMailto } from '../utils/urlValidator';

export function PolicyPage() {
  const { settings } = useStore();
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const targetId = hash ? hash.slice(1) : pathname === '/privacy' ? 'privacy' : '';
    if (!targetId) return;
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [pathname, hash]);

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 pt-10 sm:pt-14 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#F5F5F7]">
          About & Platform Policies
        </h1>
        <p className="text-sm text-[#A1A1AA]">
          Official app information, developer details, terms, and transparency rules for {BRAND.name}.
        </p>
      </div>

      <AboutAppSection variant="about" />

      <section id="external" className="glass-panel rounded-3xl p-7 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-semibold text-[#F5F5F7]">External Download Link Policy</h2>
        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          {BRAND.name} operates exclusively as an app discovery directory and authorized external download link index. We do not host APK files on our servers and do not upload APK binaries to Firebase Storage.
        </p>
        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          Only HTTPS links pointing to official developer websites, verified GitHub Releases, or explicitly authorized distribution mirrors are approved. URL shorteners, raw IP endpoints, and credential-embedded links are rejected automatically. We never bypass external CAPTCHAs, advertisements, timers, or security protections.
        </p>
      </section>

      <section id="dmca" className="glass-panel rounded-3xl p-7 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-semibold text-[#F5F5F7]">Copyright & Takedown Notice</h2>
        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          If you are a copyright holder or authorized publisher and believe a listing references your work without authorization, use the Report action directly on the listing page with supporting evidence. Verified takedown requests suspend outbound redirection immediately and are logged in our immutable audit history.
        </p>
      </section>

      <section id="privacy" className="glass-panel rounded-3xl p-7 space-y-5 scroll-mt-24">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-[#F5F5F7]">Privacy Policy</h2>
          <p className="text-xs text-[#A1A1AA]">
            Last updated: December 24, 2026 · Effective for {BRAND.name}
          </p>
        </div>

        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          {BRAND.name} is designed to minimize data collection. You can browse published apps, search the catalog, and continue to authorized external download links without creating an account. This notice describes only the data this application actually processes and stores.
        </p>

        <div className="space-y-4 text-sm text-[#A1A1AA] leading-relaxed">
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">1. Information Collected</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong className="text-[#F5F5F7]">On this device (optional):</strong> Theme choice, discovery sort, preferred categories, search history, recently viewed apps, and privacy consent toggles are stored in your browser’s local storage. You can disable or clear search history and recently viewed apps anytime under Profile → Settings.
              </li>
              <li>
                <strong className="text-[#F5F5F7]">Public interaction logs:</strong> When you continue to an external download link, we record the app reference, version, host domain, timestamp, and your user ID if signed in (otherwise anonymous). Sponsored promotion impression and click events are logged only when optional analytics consent is enabled.
              </li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">2. Account & Developer Information</h3>
            <p>
              If you sign in with Google or email/password, Firebase Authentication provides your display name, email address, verification status, and user ID. We store your account profile, role, saved apps (wishlist), reviews you post, and saved privacy settings. Users who voluntarily register a Developer Profile provide a display name, short bio, description, country, contact info, developer type, and optional profile images or public links. Account email addresses are never displayed publicly on standard user profiles or app listings.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">3. How We Use Information</h3>
            <p>
              Data is used strictly to authenticate sessions, sync saved apps and privacy preferences across devices, publish reviews and developer listings, operate the optional paid app promotion workflow, prevent abuse or duplicate spam events, and enforce moderation decisions. We do not sell personal data or run third-party advertising trackers.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">4. Firebase Data Processing</h3>
            <p>
              This app connects exclusively to the isolated <span className="font-mono text-[#DFC27D]">marufappstore</span> Firebase project (Authentication and Cloud Firestore). It is not merged with any other app’s Firebase project. Firebase Storage is not enabled or used for hosting user files or APK binaries.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">5. External APK Download Links</h3>
            <p>
              {BRAND.name} does not host APK or AAB files. Download buttons redirect you to authorized third-party HTTPS websites operated by the respective app publisher or official repository. Once you leave {BRAND.name}, the destination website’s own privacy policy and terms apply.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">6. Third-Party Services</h3>
            <p>
              The platform relies on Google Firebase (Authentication and Cloud Firestore) for backend services, Google Sign-In when chosen by the user, and external HTTPS hosts referenced by app icons, screenshots, and download links. No external analytics SDKs (such as ad networks or session-replay trackers) are bundled.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">7. Data Retention</h3>
            <p>
              Account profiles, saved apps, developer profiles, and privacy preferences remain active until you update or delete them. Certain operational records—specifically immutable admin audit logs, completed payment verification records, and submitted abuse or takedown reports—may be retained where needed for security, fraud prevention, legal compliance, or accounting.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">8. Data Security</h3>
            <p>
              Access to every Firestore collection is restricted by role-based Security Rules. Private user profiles, wishlists, payment proofs, and data requests can only be read by their owner or authorized administrators. All external image and download links require HTTPS and are validated against blocked domains.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">9. Your Privacy Rights & Controls</h3>
            <p>
              From <strong className="text-[#F5F5F7]">Profile → Settings</strong>, you can control profile visibility, personalized recommendations, search history, recently viewed tracking, notification categories, optional analytics consent, and data-sharing opt-in (off by default). Signed-in users can also download a JSON copy of their account data and submit or complete an account deletion request directly.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">10. Policy Updates</h3>
            <p>
              We may revise this Privacy Policy as features change. Material updates will be reflected by the “Last updated” date shown above.
            </p>
          </div>

          {(toSafeMailto(settings.supportEmail) || toSafeHref(settings.officialWebsite)) && (
            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[#F5F5F7]">11. Privacy Contact</h3>
              <p>
                {toSafeMailto(settings.supportEmail) ? (
                  <>
                    Email:{' '}
                    <a
                      href={toSafeMailto(settings.supportEmail)}
                      className="text-[#F4CF6A] hover:underline"
                    >
                      {settings.supportEmail?.trim()}
                    </a>
                  </>
                ) : null}
                {toSafeMailto(settings.supportEmail) && toSafeHref(settings.officialWebsite) ? ' · ' : null}
                {toSafeHref(settings.officialWebsite) ? (
                  <>
                    Website:{' '}
                    <a
                      href={toSafeHref(settings.officialWebsite)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#F4CF6A] hover:underline"
                    >
                      {settings.officialWebsite?.trim()}
                    </a>
                  </>
                ) : null}
              </p>
            </div>
          )}
        </div>

        <p className="text-xs text-[#71717A] pt-2 border-t border-white/[0.08]">
          {BRAND.name} is an independent platform and is not affiliated with, endorsed by, or branded after Google Play.
        </p>
      </section>

      <section id="terms" className="glass-panel rounded-3xl p-7 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-semibold text-[#F5F5F7]">Terms & Conditions</h2>
        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          By browsing {BRAND.name} or submitting listings through the Developer Console, you agree to provide accurate application details and only link to authorized external HTTPS sources that you own or have permission to distribute.
        </p>
        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          Downloads take place directly on third-party publisher websites, and users remain responsible for verifying compatibility and permissions before installing any Android package. Listings that violate platform safety or copyright policies may be suspended or removed.
        </p>
      </section>
    </div>
  );
}
