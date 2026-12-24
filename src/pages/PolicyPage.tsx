import { BRAND } from '../config/brand';
import { AboutAppSection } from '../components/brand/AboutAppSection';

export function PolicyPage() {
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

      <section id="privacy" className="glass-panel rounded-3xl p-7 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-semibold text-[#F5F5F7]">Privacy Policy</h2>
        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          Browsing the catalog and following external download links does not require signing in. Account emails are never shown publicly on developer profiles or app listings. Once connected to your isolated Firebase project, access controls are enforced directly by Firestore Security Rules.
        </p>
        <p className="text-xs text-[#71717A] pt-1">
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
