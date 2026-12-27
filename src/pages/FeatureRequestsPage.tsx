import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MessageSquarePlus, ThumbsUp } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import { useToast } from '../contexts/ToastContext';
import { communityRepo } from '../services/communityRepository';
import type { FeatureRequestRecord, FeatureRequestStatus } from '../types/moderation';
import { formatDate } from '../utils/catalog';

const STATUS_LABELS: Record<FeatureRequestStatus, string> = {
  open: 'Open',
  planned: 'Planned',
  in_progress: 'In Progress',
  completed: 'Completed',
  declined: 'Declined',
};

const CATEGORY_LABELS: Record<FeatureRequestRecord['category'], string> = {
  feature: 'Platform Feature',
  app_request: 'App Request',
  security: 'Security & Trust',
  ui: 'Design & UI',
  other: 'Other',
};

export function FeatureRequestsPage() {
  const { user } = useAuth();
  const { featureFlags } = useStore();
  const { notify } = useToast();

  const [requests, setRequests] = useState<FeatureRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'all' | FeatureRequestStatus>('all');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [category, setCategory] = useState<FeatureRequestRecord['category']>('feature');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!featureFlags.communityRequests) {
      setLoading(false);
      return;
    }
    let mounted = true;
    void communityRepo
      .fetchFeatureRequests()
      .then((items) => {
        if (mounted) setRequests(items);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [featureFlags.communityRequests]);

  if (!featureFlags.communityRequests) {
    return (
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 pt-10 page-enter">
        <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
          <MessageSquarePlus className="w-8 h-8 text-[#F4CF6A] mx-auto" />
          <h1 className="font-display text-xl font-semibold text-[#F7F7FA]">
            Community Requests are currently disabled
          </h1>
          <Link to="/explore" className="gold-outline-button inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold">
            Explore Catalog <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('Sign in to submit a request.', 'error');
      return;
    }
    if (!user.emailVerified) {
      notify('Verify your email address before submitting requests.', 'error');
      return;
    }
    const cleanTitle = title.trim();
    const cleanDetails = details.trim();
    if (cleanTitle.length < 4 || cleanDetails.length < 10) {
      notify('Add a title (4+ chars) and details (10+ chars).', 'error');
      return;
    }
    setSubmitting(true);
    const now = new Date().toISOString();
    const record: FeatureRequestRecord = {
      id: `freq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle.slice(0, 120),
      details: cleanDetails.slice(0, 1200),
      category,
      authorId: user.uid,
      authorName: user.displayName.slice(0, 80),
      status: 'open',
      voterIds: [],
      voteCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await communityRepo.createFeatureRequest(record);
      setRequests((prev) => [record, ...prev]);
      setTitle('');
      setDetails('');
      notify('Request posted to the community board.', 'success');
    } catch {
      notify('Could not submit request. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (reqId: string) => {
    if (!user) {
      notify('Sign in to upvote requests.', 'error');
      return;
    }
    if (!user.emailVerified) {
      notify('Verify your email to upvote requests.', 'error');
      return;
    }
    try {
      const updated = await communityRepo.toggleFeatureRequestVote(reqId, user.uid);
      setRequests((prev) =>
        prev
          .map((item) =>
            item.id === reqId
              ? {
                  ...item,
                  voterIds: updated.voterIds,
                  voteCount: updated.voteCount,
                  updatedAt: updated.updatedAt,
                }
              : item,
          )
          .sort((a, b) => b.voteCount - a.voteCount),
      );
    } catch {
      notify('Unable to record vote right now.', 'error');
    }
  };

  const visible =
    filterStatus === 'all' ? requests : requests.filter((r) => r.status === filterStatus);

  return (
    <div className="max-w-[980px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6 page-enter">
      <div className="gold-rimmed-panel rounded-[24px] p-6 sm:p-8 flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl border border-[#F4CF6A]/40 bg-[#D9A438]/10 flex items-center justify-center shrink-0">
          <MessageSquarePlus className="w-5 h-5 text-[#F4CF6A]" />
        </div>
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F7FA]">
            Community Requests
          </h1>
          <p className="text-sm text-[#A8A8B3]">
            Suggest new apps or storefront improvements and upvote ideas that matter most. Verified email accounts can submit and vote.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#F7F7FA]">
          Submit a Request
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Short title (e.g. Dark PDF reader)"
            maxLength={120}
            className="sm:col-span-2 rounded-2xl bg-[#0D0D11] border border-white/12 px-4 py-2.5 text-sm text-[#F7F7FA] placeholder:text-[#74747F] focus:outline-none focus:border-[#F4CF6A]/60"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as FeatureRequestRecord['category'])}
            className="rounded-2xl bg-[#0D0D11] border border-white/12 px-4 py-2.5 text-sm text-[#F7F7FA] focus:outline-none focus:border-[#F4CF6A]/60"
          >
            {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Describe what you would like added or improved..."
          rows={3}
          maxLength={1200}
          className="w-full rounded-2xl bg-[#0D0D11] border border-white/12 px-4 py-2.5 text-sm text-[#F7F7FA] placeholder:text-[#74747F] focus:outline-none focus:border-[#F4CF6A]/60"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#74747F]">
            {user
              ? user.emailVerified
                ? `Posting as ${user.displayName}`
                : 'Verify your email in Profile to post or vote.'
              : 'Sign in required to submit or upvote requests.'}
          </p>
          <button
            type="submit"
            disabled={submitting || !user || !user.emailVerified}
            className="gold-button px-5 py-2.5 rounded-full text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Submitting...' : 'Post Request'}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap gap-2">
        {(['all', 'open', 'planned', 'in_progress', 'completed', 'declined'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilterStatus(st)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
              filterStatus === st
                ? 'border-[#F4CF6A]/60 bg-[#D9A438]/15 text-[#F4CF6A]'
                : 'border-white/10 bg-white/[0.03] text-[#A8A8B3] hover:text-[#F7F7FA]'
            }`}
          >
            {st === 'all' ? 'All' : STATUS_LABELS[st]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="glass-panel rounded-3xl p-8 text-center text-sm text-[#A8A8B3]">
          Loading community requests...
        </div>
      ) : visible.length === 0 ? (
        <div className="glass-panel rounded-3xl p-8 text-center text-sm text-[#A8A8B3]">
          No requests in this status yet. Be the first to share an idea!
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((req) => {
            const hasVoted = Boolean(user && req.voterIds?.includes(user.uid));
            return (
              <article
                key={req.id}
                className="glass-panel rounded-2xl p-4 sm:p-5 flex items-start gap-4"
              >
                <button
                  type="button"
                  onClick={() => void handleVote(req.id)}
                  className={`flex flex-col items-center justify-center min-w-[56px] py-2 px-2.5 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                    hasVoted
                      ? 'border-[#F4CF6A]/60 bg-[#D9A438]/15 text-[#F4CF6A]'
                      : 'border-white/12 bg-white/[0.03] text-[#A8A8B3] hover:border-[#F4CF6A]/40 hover:text-[#F7F7FA]'
                  }`}
                  aria-label={`Upvote ${req.title}`}
                >
                  <ThumbsUp className="w-4 h-4" />
                  <span className="text-xs font-semibold tabular-nums mt-1">{req.voteCount}</span>
                </button>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-semibold text-[#F7F7FA]">
                      {req.title}
                    </h3>
                    <span className="text-[11px] font-medium text-[#F4CF6A]">
                      {STATUS_LABELS[req.status]}
                    </span>
                    <span className="text-[11px] text-[#74747F]">
                      {CATEGORY_LABELS[req.category]}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#E4E4EA] leading-relaxed">{req.details}</p>
                  {req.adminNote && (
                    <p className="text-xs text-[#F4CF6A]/90 border-l-2 border-[#F4CF6A]/50 pl-3 py-0.5">
                      Admin note: {req.adminNote}
                    </p>
                  )}
                  <p className="text-[11px] text-[#74747F]">
                    Requested by {req.authorName} · {formatDate(req.createdAt)}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
