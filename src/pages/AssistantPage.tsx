import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Send, ShieldCheck, Sparkles, Star } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { useAuth } from '../contexts/AuthContext';
import { answerCatalogQuery, type AssistantReply } from '../utils/premiumFeatures';
import { loadUserPreferences } from '../utils/userPreferences';
import { getCategoryMeta } from '../config/brand';
import { AppIconTile } from '../components/apps/AppIconTile';

interface ChatTurn {
  id: string;
  query: string;
  reply: AssistantReply;
}

const QUICK_PROMPTS = [
  'Top rated apps',
  'Verified games with SHA-256',
  'Recently updated releases',
  'Productivity tools',
] as const;

export function AssistantPage() {
  const { apps, featureFlags, isAppLiveNow } = useStore();
  const { user } = useAuth();
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);

  if (!featureFlags.aiAssistant) {
    return (
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 pt-10 page-enter">
        <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-[#F4CF6A] mx-auto" />
          <h1 className="font-display text-xl font-semibold text-[#F7F7FA]">
            App Assistant is currently disabled
          </h1>
          <p className="text-sm text-[#A8A8B3]">
            An administrator has temporarily paused this feature.
          </p>
          <Link to="/explore" className="gold-outline-button inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold">
            Explore Catalog <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  const runQuery = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    const prefs = loadUserPreferences();
    const allowPersonalized =
      user?.privacySettings?.personalizedRecommendations ?? prefs.personalizedRecommendations;
    const liveApps = apps.filter(isAppLiveNow);
    const reply = answerCatalogQuery(clean, liveApps, {
      personalized: allowPersonalized,
      preferredCategories: prefs.preferredCategories,
    });
    setTurns((prev) => [{ id: `turn-${Date.now()}`, query: clean, reply }, ...prev].slice(0, 12));
    setInput('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runQuery(input);
  };

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6 page-enter">
      <div className="gold-rimmed-panel rounded-[24px] p-6 sm:p-8 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl border border-[#F4CF6A]/40 bg-[#D9A438]/10 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-[#F4CF6A]" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F7FA]">
              MARUF App Assistant
            </h1>
            <p className="text-sm text-[#A8A8B3] leading-relaxed">
              Ask for Android apps or games by category, rating, publisher verification, or recent updates.
              Matches come directly from live MARUF APP STORE listings and run privately in your browser.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. verified games with SHA-256 or best photo editor..."
            maxLength={160}
            aria-label="Ask the app assistant"
            className="flex-1 rounded-2xl bg-[#0D0D11] border border-white/12 px-4 py-3 text-sm text-[#F7F7FA] placeholder:text-[#74747F] focus:outline-none focus:border-[#F4CF6A]/60"
          />
          <button
            type="submit"
            className="gold-button inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Match Apps</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => runQuery(prompt)}
              className="glass-subtle hover:border-[#F4CF6A]/40 px-3 py-1.5 rounded-full text-xs text-[#E4E4EA] hover:text-[#F4CF6A] transition-colors cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {turns.length === 0 ? (
        <div className="glass-panel rounded-3xl p-6 sm:p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#F7F7FA]">Ready to search live listings</p>
          <p className="text-xs text-[#A8A8B3]">
            Pick a quick prompt above or describe the app or game you are looking for by category, rating, or developer.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {turns.map((turn) => (
            <article key={turn.id} className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#F4CF6A]">“{turn.query}”</p>
                <span className="text-[11px] text-[#74747F]">Local catalog match</span>
              </div>
              <p className="text-sm text-[#E4E4EA] leading-relaxed">{turn.reply.summary}</p>

              {turn.reply.recommendations.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {turn.reply.recommendations.map((app) => {
                    const meta = getCategoryMeta(app.categorySlug);
                    return (
                      <Link
                        key={app.id}
                        to={`/apps/${app.slug}`}
                        className="group glass-subtle glass-panel-hover rounded-2xl p-3.5 flex items-center gap-3"
                      >
                        <AppIconTile
                          glyph={app.iconGlyph}
                          iconUrl={app.iconUrl}
                          name={app.name}
                          size="md"
                          goldAccent={app.featured}
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] truncate transition-colors">
                              {app.name}
                            </span>
                            {app.developerVerified && (
                              <ShieldCheck className="w-3.5 h-3.5 text-[#F4CF6A] shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-[#A8A8B3] truncate">
                            {meta.name} · v{app.currentVersion.versionName}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-[#A8A8B3] tabular-nums">
                            <span className="inline-flex items-center gap-1 text-[#F7F7FA]">
                              <Star className="w-3 h-3 text-[#F4CF6A] fill-[#F4CF6A]" />
                              {app.avgRating > 0 ? app.avgRating.toFixed(1) : 'New'}
                            </span>
                            {app.currentVersion.sha256 && (
                              <span className="text-[#F4CF6A]">SHA-256</span>
                            )}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#74747F] group-hover:text-[#F4CF6A] shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              )}

              <p className="text-[11px] text-[#74747F]">{turn.reply.privacyNote}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
