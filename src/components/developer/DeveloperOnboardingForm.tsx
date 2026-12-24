import { useEffect, useState, type FormEvent } from 'react';
import {
  Building2,
  CheckCircle2,
  Globe,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import type { DeveloperRecord, DeveloperSocialLinks, DeveloperType } from '../../types/user';
import type { DeveloperProfileInput } from '../../contexts/StoreContext';
import { SmartMediaImage } from '../apps/SmartMediaImage';

interface DeveloperOnboardingFormProps {
  mode: 'register' | 'edit';
  initialProfile?: DeveloperRecord | null;
  defaultEmail: string;
  defaultName: string;
  onSubmitProfile: (input: DeveloperProfileInput) => Promise<{ ok: boolean; error?: string }>;
  onSuccess?: () => void;
}

export function DeveloperOnboardingForm({
  mode,
  initialProfile,
  defaultEmail,
  defaultName,
  onSubmitProfile,
  onSuccess,
}: DeveloperOnboardingFormProps) {
  const [displayName, setDisplayName] = useState(
    initialProfile?.displayName || defaultName || '',
  );
  const [developerType, setDeveloperType] = useState<DeveloperType>(
    initialProfile?.developerType || 'individual',
  );
  const [email, setEmail] = useState(initialProfile?.email || defaultEmail || '');
  const [country, setCountry] = useState(initialProfile?.country || '');
  const [contactInfo, setContactInfo] = useState(initialProfile?.contactInfo || '');
  const [profilePictureUrl, setProfilePictureUrl] = useState(
    initialProfile?.profilePictureUrl || '',
  );
  const [bannerImageUrl, setBannerImageUrl] = useState(
    initialProfile?.bannerImageUrl || '',
  );
  const [shortBio, setShortBio] = useState(initialProfile?.shortBio || '');
  const [fullDescription, setFullDescription] = useState(
    initialProfile?.fullDescription || '',
  );
  const [websiteUrl, setWebsiteUrl] = useState(initialProfile?.websiteUrl || '');
  const [github, setGithub] = useState(initialProfile?.socialLinks?.github || '');
  const [twitter, setTwitter] = useState(initialProfile?.socialLinks?.twitter || '');
  const [youtube, setYoutube] = useState(initialProfile?.socialLinks?.youtube || '');
  const [instagram, setInstagram] = useState(initialProfile?.socialLinks?.instagram || '');
  const [linkedin, setLinkedin] = useState(initialProfile?.socialLinks?.linkedin || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialProfile) return;
    setDisplayName(initialProfile.displayName);
    setDeveloperType(initialProfile.developerType);
    setEmail(initialProfile.email);
    setCountry(initialProfile.country);
    setContactInfo(initialProfile.contactInfo);
    setProfilePictureUrl(initialProfile.profilePictureUrl || '');
    setBannerImageUrl(initialProfile.bannerImageUrl || '');
    setShortBio(initialProfile.shortBio);
    setFullDescription(initialProfile.fullDescription);
    setWebsiteUrl(initialProfile.websiteUrl || '');
    setGithub(initialProfile.socialLinks?.github || '');
    setTwitter(initialProfile.socialLinks?.twitter || '');
    setYoutube(initialProfile.socialLinks?.youtube || '');
    setInstagram(initialProfile.socialLinks?.instagram || '');
    setLinkedin(initialProfile.socialLinks?.linkedin || '');
  }, [initialProfile]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const socialLinks: DeveloperSocialLinks = {
        ...(github.trim() ? { github: github.trim() } : {}),
        ...(twitter.trim() ? { twitter: twitter.trim() } : {}),
        ...(youtube.trim() ? { youtube: youtube.trim() } : {}),
        ...(instagram.trim() ? { instagram: instagram.trim() } : {}),
        ...(linkedin.trim() ? { linkedin: linkedin.trim() } : {}),
      };

      const res = await onSubmitProfile({
        displayName,
        developerType,
        email,
        country,
        contactInfo,
        profilePictureUrl: profilePictureUrl.trim() || undefined,
        bannerImageUrl: bannerImageUrl.trim() || undefined,
        shortBio,
        fullDescription,
        websiteUrl: websiteUrl.trim() || undefined,
        socialLinks: Object.keys(socialLinks).length > 0 ? socialLinks : undefined,
      });

      if (!res.ok) {
        setError(res.error || 'Could not save developer profile.');
        return;
      }
      onSuccess?.();
    } finally {
      setSubmitting(false);
    }
  };

  const initials = (displayName.trim() || defaultName || 'D').slice(0, 2).toUpperCase();

  return (
    <div className="space-y-6">
      {/* Live Studio Cover + Avatar Preview */}
      <div className="glass-panel rounded-3xl overflow-hidden border border-white/[0.1]">
        <div className="relative h-32 sm:h-44 bg-gradient-to-br from-[#1B1914] via-[#111115] to-[#09090B]">
          {bannerImageUrl.trim() ? (
            <SmartMediaImage
              src={bannerImageUrl.trim()}
              alt="Developer banner preview"
              fallbackLabel={displayName || 'Developer Studio'}
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="w-full h-full bg-[radial-gradient(ellipse_at_top_right,rgba(244,207,106,0.22),transparent_60%)]"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B] via-black/35 to-transparent"
          />
        </div>

        <div className="px-5 sm:px-7 pb-6 -mt-10 relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-end gap-4 min-w-0">
            <div className="w-20 h-20 rounded-2xl p-[2px] bg-gradient-to-b from-[#FFF2BF] via-[#E0AD3E] to-[#8C5E0A] shadow-xl shrink-0">
              <div className="w-full h-full rounded-[14px] overflow-hidden bg-[#121216] flex items-center justify-center">
                {profilePictureUrl.trim() ? (
                  <SmartMediaImage
                    src={profilePictureUrl.trim()}
                    alt="Developer avatar preview"
                    fallbackLabel={initials}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-display text-xl font-bold text-[#F4CF6A]">{initials}</span>
                )}
              </div>
            </div>

            <div className="min-w-0 pb-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#F7F7FA] truncate">
                  {displayName.trim() || 'Your Developer Studio'}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D9A438]/18 border border-[#F4CF6A]/40 text-[10px] font-semibold text-[#F4CF6A] capitalize">
                  <ShieldCheck className="w-3 h-3" />
                  <span>{developerType}</span>
                </span>
              </div>
              <p className="text-xs text-[#A8A8B3] truncate mt-0.5">
                {shortBio.trim() || 'Short bio preview will appear here.'}
              </p>
            </div>
          </div>

          {country.trim() && (
            <span className="text-xs text-[#A8A8B3] inline-flex items-center gap-1.5 shrink-0">
              <MapPin className="w-3.5 h-3.5 text-[#F4CF6A]" />
              <span>{country.trim()}</span>
            </span>
          )}
        </div>
      </div>

      {/* Form Body */}
      <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-5 sm:p-8 space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-[#F7F7FA]">
            {mode === 'register'
              ? 'Complete Your Developer Profile'
              : 'Edit Developer Profile'}
          </h3>
          <p className="text-xs text-[#A8A8B3] mt-0.5">
            {mode === 'register'
              ? 'Any registered account can unlock Developer access immediately. Published apps still go through admin moderation.'
              : 'Keep your publisher identity, contact channels, and visual branding up to date.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="dev-prof-name" className="block text-xs font-medium text-[#A8A8B3]">
              Developer Display Name *
            </label>
            <input
              id="dev-prof-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Aurora Mobile Labs"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#A8A8B3]">
              Developer Type *
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { id: 'individual' as const, label: 'Individual', icon: UserIcon },
                  { id: 'organization' as const, label: 'Organization', icon: Building2 },
                ]
              ).map((opt) => {
                const Icon = opt.icon;
                const active = developerType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDeveloperType(opt.id)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-all ${
                      active
                        ? 'gold-rimmed-panel text-[#F4CF6A]'
                        : 'glass-subtle text-[#A8A8B3] hover:text-[#F7F7FA]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dev-prof-email" className="block text-xs font-medium text-[#A8A8B3]">
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-[#F4CF6A]" />
                <span>Developer Email Address *</span>
              </span>
            </label>
            <input
              id="dev-prof-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="developer@studio.com"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dev-prof-country" className="block text-xs font-medium text-[#A8A8B3]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#F4CF6A]" />
                <span>Country / Region *</span>
              </span>
            </label>
            <input
              id="dev-prof-country"
              type="text"
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="e.g. Bangladesh"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="dev-prof-contact" className="block text-xs font-medium text-[#A8A8B3]">
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-[#F4CF6A]" />
                <span>Contact Information (Support handle, phone, or Telegram) *</span>
              </span>
            </label>
            <input
              id="dev-prof-contact"
              type="text"
              required
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              placeholder="e.g. +8801XXXXXXXXX or support@studio.com"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dev-prof-avatar" className="block text-xs font-medium text-[#A8A8B3]">
              Profile Picture HTTPS URL (optional, PNG/JPG/WebP)
            </label>
            <input
              id="dev-prof-avatar"
              type="url"
              value={profilePictureUrl}
              onChange={(e) => setProfilePictureUrl(e.target.value)}
              placeholder="https://cdn.example.com/avatar.png"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dev-prof-banner" className="block text-xs font-medium text-[#A8A8B3]">
              Banner / Cover Image HTTPS URL (optional)
            </label>
            <input
              id="dev-prof-banner"
              type="url"
              value={bannerImageUrl}
              onChange={(e) => setBannerImageUrl(e.target.value)}
              placeholder="https://cdn.example.com/cover.jpg"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="dev-prof-website" className="block text-xs font-medium text-[#A8A8B3]">
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-[#F4CF6A]" />
                <span>Official Website URL (optional HTTPS)</span>
              </span>
            </label>
            <input
              id="dev-prof-website"
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://yourstudio.example"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <div className="flex items-center justify-between">
              <label htmlFor="dev-prof-bio" className="block text-xs font-medium text-[#A8A8B3]">
                Short Bio (5–200 characters) *
              </label>
              <span className="text-[11px] text-[#74747F] tabular-nums">{shortBio.length}/200</span>
            </div>
            <input
              id="dev-prof-bio"
              type="text"
              required
              maxLength={200}
              value={shortBio}
              onChange={(e) => setShortBio(e.target.value)}
              placeholder="Independent Android engineering team building privacy-first utilities."
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="dev-prof-desc" className="block text-xs font-medium text-[#A8A8B3]">
              Full Description (10–3,000 characters) *
            </label>
            <textarea
              id="dev-prof-desc"
              rows={4}
              required
              maxLength={3000}
              value={fullDescription}
              onChange={(e) => setFullDescription(e.target.value)}
              placeholder="Describe your team background, apps, release cadence, and official distribution practices..."
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none"
            />
          </div>
        </div>

        {/* Optional Social Media Links */}
        <div className="pt-2 space-y-3">
          <div className="liquid-divider" />
          <p className="text-xs font-semibold text-[#F4CF6A]">
            Optional Social Media Links (HTTPS)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="url"
              aria-label="GitHub URL"
              value={github}
              onChange={(e) => setGithub(e.target.value)}
              placeholder="GitHub https://github.com/..."
              className="glass-input rounded-xl px-3 py-2 text-xs font-mono"
            />
            <input
              type="url"
              aria-label="X / Twitter URL"
              value={twitter}
              onChange={(e) => setTwitter(e.target.value)}
              placeholder="X / Twitter https://x.com/..."
              className="glass-input rounded-xl px-3 py-2 text-xs font-mono"
            />
            <input
              type="url"
              aria-label="YouTube URL"
              value={youtube}
              onChange={(e) => setYoutube(e.target.value)}
              placeholder="YouTube https://youtube.com/..."
              className="glass-input rounded-xl px-3 py-2 text-xs font-mono"
            />
            <input
              type="url"
              aria-label="Instagram URL"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder="Instagram https://instagram.com/..."
              className="glass-input rounded-xl px-3 py-2 text-xs font-mono"
            />
            <input
              type="url"
              aria-label="LinkedIn URL"
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              placeholder="LinkedIn https://linkedin.com/..."
              className="glass-input rounded-xl px-3 py-2 text-xs font-mono"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs text-rose-400">
            {error}
          </p>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="gold-button px-6 py-3 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {submitting
                ? 'Saving...'
                : mode === 'register'
                  ? 'Activate Developer Account'
                  : 'Save Profile Changes'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
